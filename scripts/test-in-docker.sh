#!/bin/sh
# Entry point of the tests service in docker-compose.yml, run inside the Playwright image.
# Every argument goes on to npm test: npm run test:docker -- --project=api
set -eu

# node_modules and the npm cache are volumes of the container, so root installs into them.
npm ci --no-audit --no-fund --no-update-notifier

# The tests run as the owner of the project folder, so the reports they write belong to whoever
# started the run, even when it is interrupted. That user has no home in the image, and Firefox
# needs one. exec lets signals reach the test runner directly.
exec setpriv --reuid="$(stat -c %u .)" --regid="$(stat -c %g .)" --clear-groups \
  env HOME=/tmp node scripts/run-playwright.mjs "$@"
