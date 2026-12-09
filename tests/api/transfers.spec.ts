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
