import { z } from 'zod';

export const healthSchema = z.object({
  status: z.string(),
  version: z.string(),
});

export const aboutSchema = z.object({
  name: z.string(),
  version: z.string(),
});

/** The version in the page footer. Unlike the rest of the API, it is not wrapped in an envelope. */
export const versionSchema = z.object({
  version: z.string(),
});

export const featureFlagsSchema = z.object({
  flags: z.record(z.string(), z.boolean()),
});

export const chaosEngineSchema = z.object({
  mode: z.string(),
  config: z.object({ enabled: z.boolean() }),
});

export const restoredBaseStateSchema = z.object({
  restored: z.record(z.string(), z.number()),
});

export type FeatureFlags = z.output<typeof featureFlagsSchema>['flags'];
