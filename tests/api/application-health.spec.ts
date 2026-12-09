import { expect, test } from '../../src/fixtures';

test(
  'the application under test reports that it is healthy',
  { tag: '@smoke' },
  async ({ request }) => {
    const response = await request.get('/api/v1/healthcheck');

    expect(response.status(), `status of the health check at ${response.url()}`).toBe(200);
    const body: unknown = await response.json();
    expect(body, 'health check response').toMatchObject({
      success: true,
      data: { status: 'healthy' },
    });
  },
);
