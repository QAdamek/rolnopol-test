const DEFAULT_APP_PORT = 3000;

function readAppPort(): number {
  const raw = process.env.APP_PORT;
  if (raw === undefined || raw === '') {
    return DEFAULT_APP_PORT;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(
      `APP_PORT must be a whole number between 1 and 65535, but it is "${raw}". ` +
        `Leave it unset to use port ${String(DEFAULT_APP_PORT)}.`,
    );
  }
  return port;
}

function readBaseUrl(appPort: number): string {
  const raw = process.env.BASE_URL;
  if (raw === undefined || raw === '') {
    return `http://localhost:${String(appPort)}`;
  }
  if (!URL.canParse(raw)) {
    throw new Error(
      `BASE_URL must be an absolute URL such as http://localhost:3000, but it is "${raw}".`,
    );
  }
  return raw;
}

export const config = Object.freeze({
  baseUrl: readBaseUrl(readAppPort()),
});
