import { z } from 'zod';
import { readEnvironmentSources } from './environment-sources';

const BROWSERS = ['chromium', 'firefox', 'webkit'] as const;

export type BrowserName = (typeof BROWSERS)[number];

/** What each variable must look like, in words, for the error message. Mirrors .env.example. */
const EXPECTATIONS = {
  APP_PORT: 'a whole number between 1 and 65535 (the host port of the Rolnopol container)',
  BASE_URL: 'an http or https URL such as http://localhost:3000',
  SYNTHETIC_TOKEN: 'a non-empty string equal to the token the container was started with',
  EXPECTED_APP_VERSION: 'a version number such as 1.126.0',
  MAX_BACKEND_POLL_TIME_MS: 'a whole number of milliseconds between 1000 and 300000',
  RESET_DATABASE: 'true or false',
  BROWSERS: 'a comma-separated list of chromium, firefox and webkit',
  CI: 'true or false',
} as const;

/** Options of `npm test` that set a variable for one run (scripts/run-playwright.mjs). */
const COMMAND_LINE_FLAGS: Partial<Record<keyof typeof EXPECTATIONS, string>> = {
  APP_PORT: '--port',
  BASE_URL: '--base-url',
  MAX_BACKEND_POLL_TIME_MS: '--max-backend-poll-time',
};

const environmentSchema = z.object({
  APP_PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  SYNTHETIC_TOKEN: z.string().min(1).default('local-synthetic-token'),
  EXPECTED_APP_VERSION: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/)
    .default('1.126.0'),
  MAX_BACKEND_POLL_TIME_MS: z.coerce.number().int().min(1000).max(300_000).default(20_000),
  RESET_DATABASE: z.stringbool().default(false),
  BROWSERS: z
    .string()
    .transform((list) => list.split(',').map((name) => name.trim().toLowerCase()))
    .pipe(z.array(z.enum(BROWSERS)).min(1))
    .default(['chromium']),
  CI: z.stringbool().default(false),
  TEST_ENV: z.string().optional(),
});

function loadConfig() {
  const sources = readEnvironmentSources();
  const result = environmentSchema.safeParse(sources.values);

  if (!result.success) {
    // One line per variable, even when a list has several invalid entries.
    const invalidNames = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
    const problems = invalidNames.map((name) => {
      const variable = name as keyof typeof EXPECTATIONS;
      const flag = COMMAND_LINE_FLAGS[variable];
      const label = flag === undefined ? name : `${name} (option ${flag})`;
      return `  - ${label} is "${sources.values[name] ?? ''}"; expected ${EXPECTATIONS[variable]}.`;
    });
    const readFrom = [...sources.files, 'the process environment', 'the options of npm test'].join(
      ', then ',
    );
    throw new Error(
      [
        'The test configuration is invalid:',
        ...problems,
        `Values were read from ${readFrom}. Every variable is described in .env.example.`,
      ].join('\n'),
    );
  }

  const env = result.data;
  return Object.freeze({
    appPort: env.APP_PORT,
    baseUrl: env.BASE_URL ?? `http://localhost:${String(env.APP_PORT)}`,
    syntheticToken: env.SYNTHETIC_TOKEN,
    expectedAppVersion: env.EXPECTED_APP_VERSION,
    maxBackendPollTimeMs: env.MAX_BACKEND_POLL_TIME_MS,
    resetDatabase: env.RESET_DATABASE,
    browsers: Object.freeze([...new Set(env.BROWSERS)]),
    isCI: env.CI,
    testEnv: env.TEST_ENV,
    envFiles: sources.files,
  });
}

export const config = loadConfig();

export type Config = typeof config;

export { browserLaunchOptions } from './browser-launch';
