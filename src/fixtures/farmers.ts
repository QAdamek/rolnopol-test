import { test as base, type APIRequestContext } from '@playwright/test';
import { AuthClient, type NewUser } from '../api/auth-client';
import { FinancialClient } from '../api/financial-client';
import { TEST_CARD } from '../data/payment-cards';
import { buildNewUser } from '../data/users';
import { newApiContext } from './api-context';

/** A registered user of Rolnopol, signed in through the API. */
export interface Farmer extends NewUser {
  readonly id: number;
  /** The farmer's only valid session: signing in again would revoke it. */
  readonly token: string;
  readonly financial: FinancialClient;
}

export interface CreateFarmerOptions {
  /** Money on the account before the test starts, paid in from the test card. */
  readonly balance?: number;
  /** Registration details to use instead of generated ones. */
  readonly details?: Partial<NewUser>;
}

export interface Farmers {
  /** Registers a new farmer through the API. Each call is a new user with an account of their own. */
  create(options?: CreateFarmerOptions): Promise<Farmer>;
}

export const test = base.extend<{ farmers: Farmers }>({
  farmers: async ({ playwright }, use) => {
    const contexts: APIRequestContext[] = [];

    await use({
      create: ({ balance = 0, details } = {}) =>
        base.step(
          balance > 0 ? `Register a farmer with ${balance.toFixed(2)} ROL` : 'Register a farmer',
          async () => {
            // One connection per farmer: the session cookie set at registration then never
            // travels with another farmer's requests.
            const context = await newApiContext(playwright.request);
            contexts.push(context);

            const newUser = buildNewUser(details);
            const { user, token } = await new AuthClient(context).register(newUser);
            const financial = new FinancialClient(context, token);
            if (balance > 0) {
              await financial.addIncome({
                amount: balance,
                description: 'Opening balance for the test',
                ...TEST_CARD,
              });
            }
            return { ...newUser, id: user.id, token, financial };
          },
          { box: true },
        ),
    });

    // The users stay in the application (docs/DECISIONS.md, decision 5); only the connections close.
    await Promise.all(contexts.map((context) => context.dispose()));
  },
});
