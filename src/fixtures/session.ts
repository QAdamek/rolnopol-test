import { config } from '../config';
import { test as connections } from './connections';
import type { Farmer } from './farmers';

export type SignInAs = (farmer: Farmer) => Promise<void>;

export const test = connections.extend<{ signInAs: SignInAs }>({
  // Signs the browser in without the login form: it gets the cookies the form leaves behind,
  // carrying the session the farmer's API clients already use. Signing in again would revoke
  // that session (one per user), and the API clients of the same test would stop working.
  signInAs: async ({ context }, use) => {
    await use(async (farmer) => {
      const cookies = {
        rolnopolToken: farmer.token,
        rolnopolIsLogged: 'true',
        rolnopolUserLabel: farmer.displayedName,
        rolnopolUserId: String(farmer.id),
      };
      await context.addCookies(
        Object.entries(cookies).map(([name, value]) => ({ name, value, url: config.baseUrl })),
      );
    });
  },
});
