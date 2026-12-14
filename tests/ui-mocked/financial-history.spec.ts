import { expect, test } from '../../src/fixtures';

test(
  'the financial page keeps the balance and explains the failure when the transaction history cannot be loaded',
  { tag: '@mocked' },
  async ({ mockedApi, signInAs, financialPage }) => {
    const balance = 1250.5;
    const serverError = 'Could not read the financial records';

    await test.step('Given a farmer with 1250.50 ROL whose transaction history the server fails to load', async () => {
      const farmer = mockedApi.createFarmer({ balance });
      mockedApi.failTransactionHistory(500, serverError);
      await signInAs(farmer);
    });

    await test.step('When they open the financial page', async () => {
      await financialPage.open();
      await financialPage.expectLoaded();
    });

    await test.step('Then the history says it could not be loaded and why', async () => {
      await expect(financialPage.history, 'transaction history').toHaveText(
        `Failed to load transactions: ${serverError}`,
      );
    });

    await test.step('And the balance is still shown', async () => {
      await expect(financialPage.balance, 'balance').toHaveText(financialPage.formatMoney(balance));
    });
  },
);
