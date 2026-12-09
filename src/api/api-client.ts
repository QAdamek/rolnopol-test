import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { ApiError } from './api-error';
import { errorEnvelopeSchema, successEnvelopeSchema } from './schemas/envelope';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  readonly data?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** A response as the application sent it, before anyone decides whether it is good news. */
export interface RawResponse {
  readonly method: HttpMethod;
  readonly url: string;
  readonly status: number;
  readonly statusText: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/**
 * The outcome of a call whose refusal is a legitimate answer, typically the behaviour under test.
 * Either way the body has been checked against the contract, and the raw response stays at hand
 * for failure messages.
 */
export type ApiResult<Data> =
  | {
      readonly ok: true;
      readonly status: number;
      readonly data: Data;
      readonly message: string | undefined;
      readonly response: RawResponse;
    }
  | {
      readonly ok: false;
      readonly status: number;
      readonly error: string;
      readonly response: RawResponse;
    };

/**
 * Base for the domain clients: a thin, typed layer over Playwright's APIRequestContext.
 * It never asserts. Calls that must succeed throw an ApiError that names the request,
 * the status and the body, so a failed setup step explains itself.
 */
export abstract class ApiClient {
  /** @param token the user's session token; without one the calls are anonymous. */
  constructor(
    private readonly request: APIRequestContext,
    private readonly token?: string,
  ) {}

  protected async send(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<RawResponse> {
    const headers = {
      ...(this.token === undefined ? {} : { Authorization: `Bearer ${this.token}` }),
      ...options.headers,
    };
    let response: APIResponse;
    try {
      response = await this.request.fetch(path, { method, data: options.data, headers });
    } catch (cause) {
      throw new ApiError(describeFailure(cause), { method, url: path }, { cause });
    }

    return {
      method,
      url: response.url(),
      status: response.status(),
      statusText: response.statusText(),
      headers: response.headers(),
      body: await response.text(),
    };
  }

  /** For calls that must succeed: returns the envelope's data, checked against the schema. */
  protected async sendForData<Data extends z.ZodType>(
    method: HttpMethod,
    path: string,
    dataSchema: Data,
    options: RequestOptions = {},
  ): Promise<z.output<Data>> {
    const response = await this.send(method, path, options);
    if (!isSuccessful(response)) {
      throw new ApiError('expected a successful response.', response);
    }
    return readSuccess(response, dataSchema).data;
  }

  /** For calls that may be refused: returns the data or the application's reason for refusing. */
  protected async sendForResult<Data extends z.ZodType>(
    method: HttpMethod,
    path: string,
    dataSchema: Data,
    options: RequestOptions = {},
  ): Promise<ApiResult<z.output<Data>>> {
    const response = await this.send(method, path, options);
    if (isSuccessful(response)) {
      const { data, message } = readSuccess(response, dataSchema);
      return { ok: true, status: response.status, data, message, response };
    }

    const envelope = errorEnvelopeSchema.safeParse(readJson(response));
    if (!envelope.success) {
      throw new ApiError(
        `the error response is not an error envelope:\n${z.prettifyError(envelope.error)}`,
        response,
      );
    }
    return { ok: false, status: response.status, error: envelope.data.error, response };
  }
}

function isSuccessful(response: RawResponse): boolean {
  return response.status >= 200 && response.status < 300;
}

function readJson(response: RawResponse): unknown {
  try {
    return JSON.parse(response.body);
  } catch {
    throw new ApiError('expected a JSON body.', response);
  }
}

function readSuccess<Data extends z.ZodType>(
  response: RawResponse,
  dataSchema: Data,
): { data: z.output<Data>; message: string | undefined } {
  const envelope = successEnvelopeSchema.safeParse(readJson(response));
  if (!envelope.success) {
    throw new ApiError(
      `the body is not a success envelope:\n${z.prettifyError(envelope.error)}`,
      response,
    );
  }

  const data = dataSchema.safeParse(envelope.data.data);
  if (!data.success) {
    throw new ApiError(
      `the data in the body does not have the expected shape:\n${z.prettifyError(data.error)}`,
      response,
    );
  }
  return { data: data.data, message: envelope.data.message };
}

/** Why no response arrived: the request timed out, or the connection failed. */
function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return `the application could not be reached (${String(error)}).`;
  }
  // Playwright's message is "apiRequestContext.fetch: <reason>", followed by a call log.
  const reason = (error.message.split('\nCall log:')[0] ?? error.message)
    .replace(/^apiRequestContext\.\w+: /, '')
    .trim()
    .replace(/\.$/, '')
    .replaceAll('\n', '; ');

  if (error.name === 'TimeoutError') {
    return (
      `the application did not answer in time (${reason}). ` +
      'The limit is MAX_BACKEND_POLL_TIME_MS; under parallel load, writes to money wait in a queue ' +
      '(docs/DECISIONS.md, decision 11).'
    );
  }
  return `the application could not be reached (${reason}).`;
}
