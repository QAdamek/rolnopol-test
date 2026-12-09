import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const ENVIRONMENT_NAME = /^[a-z0-9][a-z0-9-]*$/;

export interface EnvironmentSources {
  /** Every variable after merging the sources. Empty values count as unset. */
  readonly values: Readonly<Record<string, string>>;
  /** The environment files that were read, in the order they were applied. */
  readonly files: readonly string[];
}

/**
 * Merges the configuration sources, later ones winning: `.env` (personal, git-ignored),
 * then `.env.<TEST_ENV>` (a named, committed environment), then the process environment.
 */
export function readEnvironmentSources(): EnvironmentSources {
  const files: string[] = [];
  const personal = readEnvFile('.env', files);
  const testEnv = process.env.TEST_ENV || personal.TEST_ENV;
  const named = testEnv ? readNamedEnvironment(testEnv, files) : {};

  return {
    values: { ...personal, ...named, ...withoutEmptyValues(process.env) },
    files,
  };
}

function readNamedEnvironment(name: string, files: string[]): Record<string, string> {
  if (!ENVIRONMENT_NAME.test(name)) {
    throw new Error(
      `TEST_ENV must be a plain name such as "docker" (lower-case letters, digits and hyphens), but it is "${name}".`,
    );
  }
  const fileName = `.env.${name}`;
  if (!existsSync(path.join(PROJECT_ROOT, fileName))) {
    throw new Error(
      `TEST_ENV is "${name}", but ${fileName} does not exist in ${PROJECT_ROOT}. ` +
        'Create the file, or unset TEST_ENV to test the local Docker setup.',
    );
  }
  return readEnvFile(fileName, files);
}

function readEnvFile(fileName: string, files: string[]): Record<string, string> {
  const filePath = path.join(PROJECT_ROOT, fileName);
  if (!existsSync(filePath)) {
    return {};
  }
  files.push(fileName);
  return withoutEmptyValues(parseEnv(readFileSync(filePath, 'utf8')));
}

function withoutEmptyValues(values: NodeJS.Dict<string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}
