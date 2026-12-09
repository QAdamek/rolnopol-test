# Decision log

The decisions that shape this project, with the reasoning behind each and the price paid for it. New entries go at the bottom.

An entry marked **to confirm** records the intended direction. It becomes final once it has been checked against the running application.

## 1. One runner for UI, API and mocked tests

**Status:** accepted

Playwright Test drives everything: browser tests, API tests through its built-in `APIRequestContext`, and frontend tests on a mocked API through request interception. No separate HTTP client or assertion library is added.

One tool means one configuration, one fixture model and one report for all three kinds of test. API calls made during UI test setup share the same clients as the API tests.

Trade-off: the API tests depend on a browser-testing framework they do not strictly need. At this size the consistency is worth more than the lighter dependency.

## 2. The application under test runs in Docker, pinned to an exact image

**Status:** to confirm (tag or digest, and supported CPU architectures)

Rolnopol is started with Docker Compose from a pinned image. A reviewer needs Docker and Node, nothing else, and gets the same application version that the tests were written against. The CI pipeline starts it the same way.

If the registry offers no version tag to pin, the image is pinned by digest.

Trade-off: upgrading the application is a deliberate step, a one-line change followed by a test run. That is the point of pinning.

## 3. ESLint and Prettier

**Status:** accepted

ESLint with typescript-eslint and `eslint-plugin-playwright` covers static analysis; Prettier covers formatting. The rules that matter most for test code are the type-aware ones, above all the rule that rejects a promise nobody awaited, because a missing `await` in a test produces a false pass.

Biome was the alternative. It is faster, it is a single tool, and it now ships type-aware rules and a Playwright rule domain of its own. ESLint was preferred because its type-aware rules run on the TypeScript compiler itself and its Playwright plugin is the original and more complete rule set.

Trade-off: two tools and a slower lint run. With a project of this size the difference is not noticeable.

## 4. Five tests: two UI, two API, one frontend test on a mocked API

**Status:** accepted

Business rules are checked through the API, where a test is fast and a failure points at one thing. The browser is reserved for paths a user actually walks. The mocked test covers frontend behaviour that is awkward to trigger with a real backend, such as an error response.

Trade-off: five tests cover a small part of the application. The aim is to show how the suite is built and how it would grow, not to reach coverage.

## 5. Every test creates and removes its own data

**Status:** accepted

A test registers the users it needs through the API, works only with them and deletes them afterwards. Nothing relies on the demo accounts, on test order or on leftovers from another test. The application offers an endpoint that resets the whole database; it is never called while tests are running, because it would wipe the data of every test in flight.

This is what makes full parallel execution safe.

Trade-off: each test pays for a few extra API calls. In return any test can run alone, in any order, on any number of workers.

## 6. Rate limiting is handled explicitly

**Status:** to confirm (mechanism)

Rolnopol limits most API endpoints to 100 requests per 30 seconds per IP. A parallel run exceeds that quickly. Lowering the number of workers would hide the problem and slow the suite down.

The application has a mechanism meant for automated checks: requests carrying a configured synthetic-monitoring token skip the general limiter. The suite uses it, and the global setup verifies that the token is recognised before any test runs.

Trade-off: the tests do not exercise the rate limiter. A dedicated test would be the right place for that.

## 7. Two reports: Playwright HTML and Allure

**Status:** accepted

The Playwright HTML report with traces is the tool for debugging a failure. Allure is added for readers who do not open traces: it presents steps, tags and attachments as a readable account of the run. In CI, shards write blob reports that are merged into a single report.

Trade-off: a second reporter is one more dependency to keep current.

## 8. npm, exact versions, committed lockfile

**Status:** accepted

npm ships with Node, so a reviewer installs nothing extra. Versions are pinned exactly and the lockfile is committed; `npm ci` reproduces the same dependency tree everywhere. The containerised test runner uses the official Playwright image of the same version, and the two are kept in step.

Trade-off: dependency updates are manual. For a project with a handful of dependencies that is a few minutes of work.

## 9. No Git hooks

**Status:** accepted

Linting, formatting and type checks run through `npm run verify` and in CI. Hooks were left out so that cloning and running the project has no side effects on a reviewer's machine.

Trade-off: a contributor can commit code that fails the checks. CI catches it before it matters.

## 10. A fresh clone runs without configuration

**Status:** accepted

The configuration module has defaults for the local Docker setup, so no `.env` file is needed to run the suite. Environment files and variables only override. Values are validated when the run starts, and a mistake produces a message that names the variable and the problem.

Trade-off: the defaults live in code. They describe a local demo application and contain no secrets.
