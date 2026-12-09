const MAX_BODY_LENGTH = 2000;

export interface FailedCall {
  readonly method: string;
  readonly url: string;
  /** Undefined when the application could not be reached at all. */
  readonly status?: number;
  readonly statusText?: string;
  readonly body?: string;
}

/** An API call that did not do what the framework needed. The message names the call, the status and the body. */
export class ApiError extends Error {
  readonly call: FailedCall;

  constructor(problem: string, call: FailedCall, options?: ErrorOptions) {
    super(describe(problem, call), options);
    this.name = 'ApiError';
    this.call = call;
  }

  get isUnreachable(): boolean {
    return this.call.status === undefined;
  }
}

function describe(problem: string, call: FailedCall): string {
  return [`${call.method} ${call.url}: ${problem}`, ...describeResponse(call)].join('\n');
}

/** The status and body lines of a message about a call; empty when no response arrived. */
export function describeResponse(call: FailedCall): string[] {
  const lines: string[] = [];
  if (call.status !== undefined) {
    lines.push(`Status: ${String(call.status)} ${call.statusText ?? ''}`.trimEnd());
  }
  if (call.body !== undefined) {
    lines.push(`Response body: ${truncate(call.body)}`);
  }
  return lines;
}

function truncate(body: string): string {
  if (body.length <= MAX_BODY_LENGTH) {
    return body || '(empty)';
  }
  return `${body.slice(0, MAX_BODY_LENGTH)}… (${String(body.length)} characters in total)`;
}
