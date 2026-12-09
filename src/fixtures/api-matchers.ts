import { expect as base } from '@playwright/test';
import type { ApiResult } from '../api/api-client';
import { describeResponse } from '../api/api-error';

interface Refusal {
  readonly status: number;
  readonly error: string;
}

/**
 * Assertions on calls whose outcome is the behaviour under test. When one fails, the message
 * names the call and shows the status and body, so the application's own reason is in the report.
 */
export const expect = base.extend({
  toSucceed(result: ApiResult<unknown>) {
    const pass = result.ok;
    const message = () =>
      [
        pass
          ? `Expected ${callOf(result)} to be refused, but it succeeded.`
          : `Expected ${callOf(result)} to succeed, but the application refused it.`,
        ...describeResponse(result.response),
      ].join('\n');
    return { pass, message, name: 'toSucceed' };
  },

  toBeRefusedWith(result: ApiResult<unknown>, expected: Refusal) {
    const pass = !result.ok && result.status === expected.status && result.error === expected.error;
    const refusal = `${String(expected.status)} "${expected.error}"`;
    const message = () =>
      [
        pass
          ? `Expected ${callOf(result)} not to be refused with ${refusal}, but it was.`
          : `Expected ${callOf(result)} to be refused with ${refusal}, but ${result.ok ? 'it succeeded' : 'it was refused for another reason'}.`,
        ...describeResponse(result.response),
      ].join('\n');
    return { pass, message, name: 'toBeRefusedWith' };
  },
});

function callOf(result: ApiResult<unknown>): string {
  return `${result.response.method} ${result.response.url}`;
}
