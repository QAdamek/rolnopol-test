import { expect, request } from '@playwright/test';
import { ApiError } from './api/api-error';
import { ApplicationClient } from './api/application-client';
import { syntheticTrafficHeaders } from './api/synthetic-traffic';
import { config } from './config';

/** Feature flags the suite depends on, with the value it needs and the reason. */
const REQUIRED_FEATURE_FLAGS = {
  syntheticMonitoringEnabled: {
    value: true,
    reason: "the suite's requests skip the rate limiter only while it is on",
  },
  twoFactorAuthEnabled: {
    value: false,
    reason: 'the sign-in flow under test has no second factor',
  },
} as const;

const RESTORE_HINT =
  'To restore the defaults, restart the application with `npm run app:down` and `npm run app:up`, or run with RESET_DATABASE=true.';

/**
 * A check found the application in a state the suite cannot run against. The message is the whole
 * report, so the error carries no stack trace and no cause: Playwright prints both, and a trace into
 * the framework, or the same failure told a second time, would only bury the message.
 */
class ApplicationNotReadyError extends Error {
  constructor(message: string) {
    super(message);
    this.stack = `${this.name}: ${message}`;
  }
}

/**
 * Confirms, before any test runs, that the application is the one the suite was written
 * for and is in the state the suite expects. Each failure says what to do about it.
 */
export default async function globalSetup(): Promise<void> {
  const context = await request.newContext({
    baseURL: config.baseUrl,
    extraHTTPHeaders: syntheticTrafficHeaders(config.syntheticToken),
  });

  try {
    const app = new ApplicationClient(context);

    if (config.resetDatabase) {
      await restoreBaseState(app);
    }
    await expectRolnopolIsUp(app);
    const version = await expectExpectedVersion(app);
    await expectSyntheticTokenIsRecognised(app);
    await expectRequiredFeatureFlags(app);
    await expectChaosEngineIsOff(app);

    console.log(`Testing Rolnopol ${version} at ${config.baseUrl}`);
  } finally {
    await context.dispose();
  }
}

async function restoreBaseState(app: ApplicationClient): Promise<void> {
  await app.restoreBaseState();
  // Restoring the data leaves the Chaos Engine's ten-second configuration cache in place;
  // its own reset makes the restored mode take effect at once.
  await app.resetChaosEngine();
  // The restored feature flags reach the rate limiter a moment after the response (decision 11).
  // If they never do, the check below explains what is wrong.
  await expect
    .poll(async () => (await app.probeSyntheticTraffic()).verified, {
      intervals: [100],
      timeout: config.maxBackendPollTimeMs,
    })
    .toBe(true)
    .catch(() => undefined);
}

async function expectRolnopolIsUp(app: ApplicationClient): Promise<void> {
  try {
    await app.getHealth();
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }
    if (error.isUnreachable) {
      throw new ApplicationNotReadyError(
        [
          `Rolnopol is not reachable at ${config.baseUrl}.`,
          '  - Start it with `npm run app:up`.',
          '  - Or point the suite at a running instance: APP_PORT or BASE_URL in .env, or `npm test -- --port <port>` or `--base-url <address>` for one run.',
          '',
          error.message,
        ].join('\n'),
      );
    }
    throw new ApplicationNotReadyError(
      [
        `Something answers at ${config.baseUrl}, but not like Rolnopol's health check. Another service may be using the port.`,
        '  - Set APP_PORT in .env to a free port and restart the application with `npm run app:down` and `npm run app:up`.',
        '  - Or point this run at Rolnopol with `npm test -- --port <port>` or `--base-url <address>`.',
        '',
        error.message,
      ].join('\n'),
    );
  }
}

async function expectExpectedVersion(app: ApplicationClient): Promise<string> {
  const { version } = await app.getAbout();
  if (version !== config.expectedAppVersion) {
    throw new ApplicationNotReadyError(
      `The suite was written against Rolnopol ${config.expectedAppVersion}, but ${config.baseUrl} runs ${version}. ` +
        'Start the pinned image with `npm run app:up`, or set EXPECTED_APP_VERSION to test another version on purpose.',
    );
  }
  return version;
}

async function expectSyntheticTokenIsRecognised(app: ApplicationClient): Promise<void> {
  const probe = await app.probeSyntheticTraffic();
  if (probe.verified) {
    return;
  }
  const consequence =
    'Without it, parallel runs hit the rate limit of 100 requests per 30 seconds (docs/DECISIONS.md, decision 6).';
  if (probe.traffic === undefined) {
    throw new ApplicationNotReadyError(
      'Rolnopol treated a request with the synthetic token as ordinary user traffic, which means the ' +
        `feature flag syntheticMonitoringEnabled is off. ${consequence} ${RESTORE_HINT}`,
    );
  }
  throw new ApplicationNotReadyError(
    'Rolnopol does not recognise the synthetic token the suite sends. The container must be started ' +
      'with the same SYNTHETIC_TOKEN as the suite; `npm run app:up` takes both from .env. ' +
      consequence,
  );
}

async function expectRequiredFeatureFlags(app: ApplicationClient): Promise<void> {
  const flags = await app.getFeatureFlags();
  const problems = Object.entries(REQUIRED_FEATURE_FLAGS)
    .filter(([name, required]) => flags[name] !== required.value)
    .map(
      ([name, required]) =>
        `  - ${name} is ${String(flags[name])}; the suite needs ${String(required.value)}, because ${required.reason}.`,
    );
  if (problems.length > 0) {
    throw new ApplicationNotReadyError(
      ['Feature flags are not in the state the suite needs:', ...problems, RESTORE_HINT].join('\n'),
    );
  }
}

async function expectChaosEngineIsOff(app: ApplicationClient): Promise<void> {
  const chaos = await app.getChaosEngine();
  if (chaos.mode !== 'off' || chaos.config.enabled) {
    throw new ApplicationNotReadyError(
      `The Chaos Engine is active (mode "${chaos.mode}"): it injects latency and errors into responses, ` +
        `so test results would say nothing about the application. Turn it off at ${config.baseUrl}/chaos-engine.html. ` +
        RESTORE_HINT,
    );
  }
}
