import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { LaunchOptions } from '@playwright/test';
import type { BrowserName } from './index';

/**
 * What a browser needs at launch on this machine, beyond Playwright's defaults.
 *
 * On macOS 27, Playwright's Firefox stops at start-up with "Could not find profile folder": it
 * still reads Firefox's own data folder in the user's Library, which macOS refuses to a terminal
 * without Full Disk Access (microsoft/playwright#42768). Given a home folder of its own through
 * CFFIXED_USER_HOME, it starts (docs/DECISIONS.md, decision 16).
 */
export function browserLaunchOptions(browser: BrowserName): LaunchOptions {
  if (browser !== 'firefox' || process.platform !== 'darwin') {
    return {};
  }
  return {
    env: {
      // The option replaces the browser's whole environment, so the runner's own is copied in.
      ...process.env,
      CFFIXED_USER_HOME: mkdtempSync(path.join(os.tmpdir(), 'rolnopol-firefox-home-')),
    },
  };
}
