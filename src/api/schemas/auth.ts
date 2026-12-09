import { z } from 'zod';

export const userSchema = z.object({
  id: z.number().int().positive(),
  email: z.string(),
  displayedName: z.string(),
});

/** Registration and login answer with the same session. */
export const sessionSchema = z.object({
  user: userSchema,
  token: z.string().min(1),
});
