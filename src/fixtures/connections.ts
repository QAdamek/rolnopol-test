import { test as base } from '@playwright/test';
import { syntheticTrafficHeaders } from '../api/synthetic-traffic';
import { config } from '../config';
import { newApiContext } from './api-context';

const APPLICATION_API = `${new URL('/api/', config.baseUrl).href}**`;

/** Playwright's own request and browser context, made to carry the synthetic token (decision 6). */
export const test = base.extend({
  request: async ({ playwright }, use) => {
    const request = await newApiContext(playwright.request);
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
