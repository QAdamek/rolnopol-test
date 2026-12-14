import { rm } from 'node:fs/promises';

/** Where allure-playwright writes the results of a run, and where `npm run report:allure` reads them. */
export const ALLURE_RESULTS_DIR = 'allure-results';

/**
 * Removes the previous run's Allure results. allure-playwright adds its files to whatever the
 * directory already holds, so without this the Allure report would mix every earlier run into the
 * latest one. Playwright's HTML report starts afresh on its own.
 */
export default async function clearAllureResults(): Promise<void> {
  await rm(ALLURE_RESULTS_DIR, { recursive: true, force: true });
}
