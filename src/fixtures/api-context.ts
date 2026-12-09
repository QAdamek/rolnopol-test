import type { APIRequest, APIRequestContext } from '@playwright/test';
import { syntheticTrafficHeaders } from '../api/synthetic-traffic';
import { config } from '../config';

/**
 * A connection to the application's API. Every request carries the synthetic token, so a
 * parallel run does not trip the rate limiter (docs/DECISIONS.md, decision 6). A request may take
 * as long as the polling ceiling: under parallel load, writes to money wait in the application's
 * queue (decision 11).
 */
export function newApiContext(request: APIRequest): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: config.baseUrl,
    extraHTTPHeaders: syntheticTrafficHeaders(config.syntheticToken),
    timeout: config.maxBackendPollTimeMs,
  });
}
