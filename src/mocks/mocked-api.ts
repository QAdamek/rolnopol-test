import { featureFlagsSchema, versionSchema } from '../api/schemas/application';
import { userSchema } from '../api/schemas/auth';
import { accountSchema, statisticsSchema, transactionsPageSchema } from '../api/schemas/financial';
import { config } from '../config';
import { buildNewUser } from '../data/users';
import type { ApiStub } from './api-stub';

/** A farmer who exists only in the mocked API. */
export interface MockedFarmer {
  readonly id: number;
  readonly email: string;
  readonly displayedName: string;
  /** Never checked: no request reaches the application. */
  readonly token: string;
}

export interface MockedFarmerOptions {
  readonly balance?: number;
}

/**
 * Rolnopol's API as one test needs the page to see it. Each method prepares the answers for a
 * situation in the application's words; a later answer to the same call replaces an earlier one.
 */
export class MockedApi {
  constructor(private readonly stub: ApiStub) {
    // Every page asks for these, and no mocked test is about them. With no flags in the answer,
    // every optional feature keeps the frontend's default, which is off.
    stub.respond('GET /api/version', versionSchema, { version: config.expectedAppVersion });
    stub.succeed('GET /api/v1/feature-flags', featureFlagsSchema, { flags: {} });
  }

  /** A farmer with this balance and nothing on record yet, ready to be signed in. */
  createFarmer({ balance = 0 }: MockedFarmerOptions = {}): MockedFarmer {
    const { email, displayedName } = buildNewUser();
    const farmer = { id: 1001, email, displayedName, token: 'mocked-session-token' };

    this.stub.succeed('GET /api/v1/authorization', userSchema, {
      id: farmer.id,
      email,
      displayedName,
    });
    this.stub.succeed('GET /api/v1/financial/account', accountSchema, {
      account: { userId: farmer.id, balance, currency: 'ROL' },
    });
    this.stub.succeed('GET /api/v1/financial/stats', statisticsSchema, {
      statistics: { totalIncome: 0, totalExpenses: 0, transactionCount: 0 },
    });
    this.stub.succeed('GET /api/v1/financial/transactions', transactionsPageSchema, {
      transactions: [],
      total: 0,
      hasMore: false,
    });
    return farmer;
  }

  /** The transaction history fails, as it does when the application cannot read its records. */
  failTransactionHistory(status: number, error: string): void {
    this.stub.fail('GET /api/v1/financial/transactions', status, error);
  }
}
