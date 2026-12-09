/**
 * Requests that carry the token the container was started with skip Rolnopol's API rate
 * limiter (docs/DECISIONS.md, decision 6). The application reports how it classified a
 * request in the response headers below.
 */
export const SYNTHETIC_TOKEN_HEADER = 'X-Synthetic-Token';
export const SYNTHETIC_TRAFFIC_HEADER = 'x-synthetic-traffic';
export const SYNTHETIC_VERIFIED_HEADER = 'x-synthetic-verified';

export function syntheticTrafficHeaders(token: string): Record<string, string> {
  return { [SYNTHETIC_TOKEN_HEADER]: token };
}
