import { z } from 'zod';

/**
 * Rolnopol wraps every successful response as { success: true, data, message?, meta? }.
 * Unknown keys are ignored rather than rejected: the application adds easter-egg metadata
 * at certain times of day and for certain amounts.
 */
export const successEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.unknown(),
  message: z.string().optional(),
});

export const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.string(),
});
