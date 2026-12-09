import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { ApiError } from './api-error';
import { successEnvelopeSchema } from './schemas/envelope';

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
 * Base for the domain clients: a thin, typed layer over Playwright's APIRequestContext.
 * It never asserts. Calls that must succeed throw an ApiError that names the request,
 * the status and the body, so a failed setup step explains itself.
 */
export abstract class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

  protected async send(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<RawResponse> {
    let response: APIResponse;
    try {
      response = await this.request.fetch(path, {
        method,
        data: options.data,
        headers: options.headers ? { ...options.headers } : undefined,
      });
    } catch (cause) {
      throw new ApiError(
        `the application could not be reached (${connectionFailure(cause)}).`,
        { method, url: path },
        { cause },
      );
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

    if (response.status < 200 || response.status >= 300) {
      throw new ApiError('expected a successful response.', response);
    }

    let json: unknown;
    try {
      json = JSON.parse(response.body);
    } catch {
      throw new ApiError('expected a JSON body.', response);
    }

    const envelope = successEnvelopeSchema.safeParse(json);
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
    return data.data;
  }
}

/** Playwright reports a failed connection as "apiRequestContext.fetch: <reason>", then a call log. */
function connectionFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const reason = error.message.split('\nCall log:')[0] ?? error.message;
  return reason
    .replace(/^apiRequestContext\.\w+: /, '')
    .trim()
    .replaceAll('\n', '; ');
}
