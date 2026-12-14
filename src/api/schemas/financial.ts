import { z } from 'zod';

/**
 * Only the fields the suite relies on. referenceId is left out on purpose: the sender's side of a
 * transfer holds the recipient's ID as a number, the recipient's side holds the sender's as a string.
 */
export const transactionSchema = z.object({
  id: z.number().int(),
  type: z.enum(['income', 'expense']),
  amount: z.number(),
  description: z.string(),
  category: z.string(),
  balanceAfter: z.number(),
});

export const accountSchema = z.object({
  account: z.object({
    userId: z.number().int(),
    balance: z.number(),
    currency: z.literal('ROL'),
  }),
});

export const transactionsPageSchema = z.object({
  transactions: z.array(transactionSchema),
  total: z.number().int(),
  hasMore: z.boolean(),
});

export const addedTransactionSchema = z.object({
  transaction: transactionSchema,
});

/** The totals on the financial page. The suite only mocks this endpoint, it never calls it. */
export const statisticsSchema = z.object({
  statistics: z.object({
    totalIncome: z.number(),
    totalExpenses: z.number(),
    transactionCount: z.number().int(),
  }),
});

export const transferSchema = z.object({
  amount: z.number(),
});

export type Transaction = z.output<typeof transactionSchema>;
