import { ApiClient } from './api-client';
import {
  accountSchema,
  addedTransactionSchema,
  transactionsPageSchema,
  transferSchema,
  type Transaction,
} from './schemas/financial';

export interface PaymentCard {
  readonly cardNumber: string;
  readonly cvv: string;
}

/** Money paid in from a card. Rolnopol validates the card and does not store it. */
export interface Income extends PaymentCard {
  readonly amount: number;
  readonly description: string;
  readonly category?: string;
}

export interface Transfer {
  readonly toUserId: number;
  /** At most 999.99 and two decimal places. */
  readonly amount: number;
  readonly description: string;
}

/** One farmer's account: balance, history, payments in and transfers out. */
export class FinancialClient extends ApiClient {
  async getBalance(): Promise<number> {
    const { account } = await this.sendForData('GET', '/api/v1/financial/account', accountSchema);
    return account.balance;
  }

  /** The most recent transactions first, up to the application's page size of 50. */
  async getTransactions(): Promise<Transaction[]> {
    const page = await this.sendForData(
      'GET',
      '/api/v1/financial/transactions',
      transactionsPageSchema,
    );
    return page.transactions;
  }

  async addIncome(income: Income): Promise<Transaction> {
    const { transaction } = await this.sendForData(
      'POST',
      '/api/v1/financial/transactions',
      addedTransactionSchema,
      { data: { type: 'income', ...income } },
    );
    return transaction;
  }

  /** May be refused, for example for lack of funds, so the outcome is returned, not thrown. */
  transfer(transfer: Transfer) {
    return this.sendForResult('POST', '/api/v1/financial/transfer', transferSchema, {
      data: transfer,
    });
  }
}
