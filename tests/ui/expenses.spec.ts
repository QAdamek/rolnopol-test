import { expect, test } from '../../src/fixtures';

test(
  'a recorded expense appears in the history and reduces the balance',
  { tag: '@ui' },
  async ({ farmers, signInAs, financialPage }) => {
    const expense = {
      amount: 120.5,
      category: 'crops',
      description: 'Seed potatoes for the spring sowing',
    } as const;

    const startingBalance =
      await test.step('Given a farmer with 500.00 ROL on the financial page', async () => {
        const farmer = await farmers.create({ balance: 500 });
        await signInAs(farmer);
        await financialPage.open();
        await financialPage.expectLoaded();

        const balance = await farmer.financial.getBalance();
        await expect(financialPage.balance, 'balance before the expense').toHaveText(
          financialPage.formatMoney(balance),
        );
        return balance;
      });

    await test.step('When they record an expense of 120.50 ROL for seed potatoes', async () => {
      await financialPage.recordExpense(expense);
    });

    await test.step('Then the expense appears in the transaction history', async () => {
      await expect(financialPage.historyEntry(expense.description), 'history row').toHaveText(
        [
          /\d{4}/,
          'EXPENSE',
          expense.category,
          expense.description,
          financialPage.formatMoney(-expense.amount),
          financialPage.formatMoney(startingBalance - expense.amount),
        ],
        { useInnerText: true },
      );
    });

    await test.step('And the balance is 120.50 ROL lower', async () => {
      await expect(financialPage.balance, 'balance after the expense').toHaveText(
        financialPage.formatMoney(startingBalance - expense.amount),
      );
    });
  },
);
