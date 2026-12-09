import { test as base, expect } from '@playwright/test';
import { syntheticTrafficHeaders } from '../api/synthetic-traffic';
import { config } from '../config';

const APPLICATION_API = `${new URL('/api/', config.baseUrl).href}**`;

export const test = base.extend({
  // Every API request a test makes carries the synthetic token, so a parallel run does not
  // trip the rate limiter (docs/DECISIONS.md, decision 6).
  request: async ({ playwright }, use) => {
    const request = await playwright.request.newContext({
      baseURL: config.baseUrl,
      extraHTTPHeaders: syntheticTrafficHeaders(config.syntheticToken),
    });
    await use(request);
    await request.dispose();
  },

  // The browser adds the token only to the application's own API calls. Added to every request,
  // it would also reach the CDN, where it breaks the CORS check for the icon fonts.
  context: async ({ context }, use) => {
    await context.route(APPLICATION_API, async (route) => {
      await route.continue({
        headers: {
          ...(await route.request().allHeaders()),
          ...syntheticTrafficHeaders(config.syntheticToken),
        },
      });
    });
    await use(context);
  },
});

export { expect };
