import type { APIRequest, APIRequestContext } from '@playwright/test';
import { syntheticTrafficHeaders } from '../api/synthetic-traffic';
import { config } from '../config';

/**
 * A connection to the application's API. Every request carries the synthetic token, so a
 * parallel run does not trip the rate limiter (docs/DECISIONS.md, decision 6).
 */
export function newApiContext(request: APIRequest): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: config.baseUrl,
    extraHTTPHeaders: syntheticTrafficHeaders(config.syntheticToken),
  });
}
