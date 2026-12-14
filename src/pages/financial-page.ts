import { expect, type Locator, type Page } from '@playwright/test';

export type ExpenseCategory = 'general' | 'equipment' | 'livestock' | 'crops' | 'maintenance';

export interface Expense {
  readonly amount: number;
  readonly category: ExpenseCategory;
  readonly description: string;
}

const POLISH_AMOUNT = new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export class FinancialPage {
  readonly heading: Locator;
  readonly balance: Locator;
  readonly history: Locator;
  readonly newTransactionToggle: Locator;
  readonly expenseType: Locator;
  readonly amount: Locator;
  readonly category: Locator;
  readonly description: Locator;
  readonly addTransaction: Locator;

  constructor(private readonly page: Page) {
    const form = page.locator('#transaction-form');
    this.heading = page.getByRole('heading', { name: 'Financial Overview' });
    this.newTransactionToggle = page.getByRole('button', { name: /Add New Transaction/ });
    this.expenseType = form.getByText('Expense', { exact: true });
    this.addTransaction = form.getByRole('button', { name: 'Add Transaction' });

    // The page has no test IDs here and its labels are not tied to their fields, so the element
    // IDs are the only stable handle.
    this.balance = page.locator('#current-balance');
    this.history = page.locator('#transactions-container');
    this.amount = page.locator('#transaction-amount');
    this.category = page.locator('#transaction-category');
    this.description = page.locator('#transaction-description');
  }

  async open(): Promise<void> {
    await this.page.goto('/financial.html');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page, 'the financial page').toHaveURL(/\/financial\.html$/);
    await expect(this.heading, 'the financial page heading').toBeVisible();
  }

  async recordExpense(expense: Expense): Promise<void> {
    // The form starts collapsed in every new browser context, which has no saved preference.
    await this.newTransactionToggle.click();
    await this.expenseType.click();
    await this.amount.fill(POLISH_AMOUNT.format(expense.amount));
    await this.category.selectOption(expense.category);
    await this.description.fill(expense.description);
    await this.addTransaction.click();
  }

  /** The cells of the history row with this description, left to right as the table shows them. */
  historyEntry(description: string): Locator {
    return this.history.getByRole('row').filter({ hasText: description }).getByRole('cell');
  }

  /** Money as the page shows it, in Polish notation: "1234,50 ROL". */
  formatMoney(amount: number): string {
    return `${POLISH_AMOUNT.format(amount)} ROL`;
  }
}
