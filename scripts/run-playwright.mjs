import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import process from 'node:process';

/**
 * Runs `playwright test` with three extra options that change the suite's configuration for one
 * run (docs/DECISIONS.md, decision 18). Playwright rejects options it does not know, so they are
 * taken out here and handed to src/config as environment variables, which also validates them.
 * Every other argument reaches Playwright unchanged.
 */
const FLAGS = new Map([
  ['--base-url', { variable: 'BASE_URL', example: 'http://localhost:3000' }],
  ['--port', { variable: 'APP_PORT', example: '3100' }],
  ['--max-backend-poll-time', { variable: 'MAX_BACKEND_POLL_TIME_MS', example: '20000' }],
]);

const HELP = `Options added by this project (docs/DECISIONS.md, decision 18):
  --base-url <url>              address of the application under test (sets BASE_URL)
  --port <number>               host port of the application; ignored when an address is set (sets APP_PORT)
  --max-backend-poll-time <ms>  longest wait for the backend, in milliseconds (sets MAX_BACKEND_POLL_TIME_MS)

`;

/**
 * @param {readonly string[]} args
 * @returns {{ environment: Record<string, string>, playwrightArgs: string[] }}
 */
function splitArguments(args) {
  /** @type {Record<string, string>} */
  const environment = {};
  /** @type {string[]} */
  const playwrightArgs = [];

  // Looping over the iterator itself lets a flag take the next argument as its value.
  const remaining = args[Symbol.iterator]();
  for (const arg of remaining) {
    if (arg === '--') {
      playwrightArgs.push(arg, ...remaining);
      break;
    }
    const separator = arg.indexOf('=');
    const name = separator === -1 ? arg : arg.slice(0, separator);
    const flag = FLAGS.get(name);
    if (flag === undefined) {
      playwrightArgs.push(arg);
      continue;
    }
    const value = separator === -1 ? remaining.next().value : arg.slice(separator + 1);
    if (value === undefined || value === '' || value.startsWith('--')) {
      fail(`${name} needs a value, for example ${name} ${flag.example}`);
    }
    environment[flag.variable] = value;
  }

  return { environment, playwrightArgs };
}

/**
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

const { environment, playwrightArgs } = splitArguments(process.argv.slice(2));

if (playwrightArgs.includes('--help') || playwrightArgs.includes('-h')) {
  process.stdout.write(HELP);
}

// Playwright's own entry point, started with the current Node binary: no shell, so the same
// command works on Linux, macOS and Windows.
const playwrightCli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const child = spawn(process.execPath, [playwrightCli, 'test', ...playwrightArgs], {
  stdio: 'inherit',
  env: { ...process.env, ...environment },
});

// In a terminal, Ctrl+C reaches Playwright directly as well; it ignores a repeated SIGINT within
// a second, so forwarding the signal cannot turn a graceful stop into a forced one.
for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM'])) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on('error', (error) => {
  fail(`Could not start Playwright: ${error.message}`);
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
