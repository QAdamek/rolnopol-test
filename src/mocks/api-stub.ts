import type { Page, Route } from '@playwright/test';
import { z } from 'zod';
import type { HttpMethod } from '../api/api-client';
import type { errorEnvelopeSchema, successEnvelopeSchema } from '../api/schemas/envelope';
import { config } from '../config';

/** An API call as the frontend makes it: the method and the path, without the query string. */
export type Endpoint = `${HttpMethod} /api/${string}`;

interface Answer {
  readonly status: number;
  readonly body: unknown;
}

const APPLICATION_API = `${new URL('/api/', config.baseUrl).href}**`;

/**
 * Answers the page's calls to Rolnopol's API with what the test prepared. The page's own files
 * still come from the running application, but no API call reaches it. A call without a prepared
 * answer gets 501 and is remembered, so the test can name it instead of quietly depending on it.
 *
 * Every answer is checked against the schema the API clients use, so a mocked payload cannot
 * drift away from the contract the real application is tested against.
 */
export class ApiStub {
  private readonly answers = new Map<string, Answer>();
  private readonly unanswered = new Set<string>();

  private constructor() {}

  static async install(page: Page): Promise<ApiStub> {
    const stub = new ApiStub();
    await page.route(APPLICATION_API, (route) => stub.answer(route));
    return stub;
  }

  /** The calls the page made that the test had not prepared an answer for. */
  get unansweredCalls(): readonly string[] {
    return [...this.unanswered];
  }

  /** Answers with Rolnopol's success envelope around the data. Replaces an earlier answer. */
  succeed<Data extends z.ZodType>(endpoint: Endpoint, schema: Data, data: z.input<Data>): void {
    const body = {
      success: true,
      data: conform(endpoint, schema, data),
    } satisfies z.input<typeof successEnvelopeSchema>;
    this.answers.set(endpoint, { status: 200, body });
  }

  /** Answers with Rolnopol's error envelope, as the application refuses or fails. */
  fail(endpoint: Endpoint, status: number, error: string): void {
    const body = { success: false, error } satisfies z.input<typeof errorEnvelopeSchema>;
    this.answers.set(endpoint, { status, body });
  }

  /** Answers with a bare body, for the few endpoints that do not use the envelope. */
  respond<Body extends z.ZodType>(endpoint: Endpoint, schema: Body, body: z.input<Body>): void {
    this.answers.set(endpoint, { status: 200, body: conform(endpoint, schema, body) });
  }

  private async answer(route: Route): Promise<void> {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname}`;
    const prepared = this.answers.get(call);

    if (prepared === undefined) {
      this.unanswered.add(call);
      await route.fulfill({
        status: 501,
        json: { success: false, error: `The test prepared no answer for ${call}` },
      });
      return;
    }
    await route.fulfill({ status: prepared.status, json: prepared.body });
  }
}

function conform(endpoint: Endpoint, schema: z.ZodType, payload: unknown): unknown {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new Error(
      `The mocked answer to ${endpoint} does not match the API contract in src/api/schemas:\n` +
        z.prettifyError(result.error),
    );
  }
  return payload;
}
