import { test as base } from '@playwright/test';
import { config } from '../config';
import { ApiStub } from '../mocks/api-stub';
import { MockedApi } from '../mocks/mocked-api';

const APPLICATION_ORIGIN = new URL(config.baseUrl).origin;

export const test = base.extend<{ mockedApi: MockedApi }>({
  // A test that asks for this fixture talks to a mocked API: the page still loads its files
  // from the application, but every API call is answered by the test (docs/DECISIONS.md, decision 23).
  mockedApi: async ({ page }, use) => {
    // The CDN serves icon fonts and a PDF library. Blocking it keeps the test off the network,
    // as if an ad blocker were on; the page works without both.
    await page.route(
      (url) => url.origin !== APPLICATION_ORIGIN,
      (route) => route.abort('blockedbyclient'),
    );
    const stub = await ApiStub.install(page);

    await use(new MockedApi(stub));

    const unanswered = stub.unansweredCalls;
    if (unanswered.length > 0) {
      throw new Error(
        [
          'The page called the API without an answer prepared by the test:',
          ...unanswered.map((call) => `  ${call}`),
          'Each call got 501 and never reached the application. Prepare the answer in ' +
            'src/mocks/mocked-api.ts; a new call here usually means the frontend started using ' +
            'another endpoint.',
        ].join('\n'),
      );
    }
  },
});
