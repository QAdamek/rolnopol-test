import { expect, test } from '../../src/fixtures';

test(
  'a transfer moves money from the sender to the recipient',
  { tag: ['@api', '@smoke'] },
  async ({ farmers }) => {
    const amount = 120.5;
    const description = 'Seed potatoes for the spring sowing';

    const { sender, recipient, before } =
      await test.step('Given a sender with 500.00 ROL and a recipient', async () => {
        const [sender, recipient] = await Promise.all([
          farmers.create({ balance: 500 }),
          farmers.create(),
        ]);
        // Balances are compared with where they started rather than with fixed numbers.
        const before = {
          sender: await sender.financial.getBalance(),
          recipient: await recipient.financial.getBalance(),
        };
        return { sender, recipient, before };
      });

    await test.step(`When the sender transfers ${amount.toFixed(2)} ROL to the recipient`, async () => {
      const transfer = await sender.financial.transfer({
        toUserId: recipient.id,
        amount,
        description,
      });
      expect(transfer, 'the transfer').toSucceed();
    });

    await test.step(`Then the sender has ${amount.toFixed(2)} ROL less and the recipient that much more`, async () => {
      expect(await sender.financial.getBalance(), "sender's balance").toBeCloseTo(
        before.sender - amount,
        2,
      );
      expect(await recipient.financial.getBalance(), "recipient's balance").toBeCloseTo(
        before.recipient + amount,
        2,
      );
    });

    await test.step('And both of them see the transfer in their history', async () => {
      expect(await sender.financial.getTransactions(), "sender's history").toContainEqual(
        expect.objectContaining({
          type: 'expense',
          category: 'transfer',
          amount,
          description: expect.stringContaining(description),
        }),
      );
      expect(await recipient.financial.getTransactions(), "recipient's history").toContainEqual(
        expect.objectContaining({
          type: 'income',
          category: 'transfer',
          amount,
          description: expect.stringContaining(description),
        }),
      );
    });
  },
);

test(
  "a transfer larger than the sender's balance is rejected and no money moves",
  { tag: '@api' },
  async ({ farmers }) => {
    // One grosz over the balance, and far below the 999.99 limit for a single transfer, so the
    // only rule that can refuse it is the one about funds.
    const amount = 100.01;

    const { sender, recipient, before } =
      await test.step('Given a sender with 100.00 ROL and a recipient', async () => {
        const [sender, recipient] = await Promise.all([
          farmers.create({ balance: 100 }),
          farmers.create(),
        ]);
        const before = {
          sender: await sender.financial.getBalance(),
          recipient: await recipient.financial.getBalance(),
        };
        return { sender, recipient, before };
      });

    await test.step(`When the sender tries to transfer ${amount.toFixed(2)} ROL`, async () => {
      const transfer = await sender.financial.transfer({
        toUserId: recipient.id,
        amount,
        description: 'Advance for the harvest crew',
      });
      expect(transfer, 'the transfer').toBeRefusedWith({
        status: 400,
        error: 'Insufficient funds for transfer',
      });
    });

    await test.step('Then neither balance changes', async () => {
      expect(await sender.financial.getBalance(), "sender's balance").toBe(before.sender);
      expect(await recipient.financial.getBalance(), "recipient's balance").toBe(before.recipient);
    });

    await test.step('And neither history records a transfer', async () => {
      const anyTransfer = expect.objectContaining({ category: 'transfer' });
      expect(await sender.financial.getTransactions(), "sender's history").not.toContainEqual(
        anyTransfer,
      );
      expect(await recipient.financial.getTransactions(), "recipient's history").not.toContainEqual(
        anyTransfer,
      );
    });
  },
);
