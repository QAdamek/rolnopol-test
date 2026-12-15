# Rolnopol test suite

A test automation framework in Playwright and TypeScript for [Rolnopol](https://github.com/jaktestowac/rolnopol), a farm-management application built for practising test automation. It contains five tests: two through the browser, two against the API and one that runs the real frontend against a mocked API.

The suite is small on purpose. It shows how a framework for this application is built, and how it would grow, rather than covering the application. The reasoning behind every choice is in [docs/DECISIONS.md](docs/DECISIONS.md); this README links to it by number.

## The five tests

| Test                                                                                                        | Kind           | Business risk it covers                                           |
| ----------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------- |
| a transfer moves money from the sender to the recipient                                                     | API            | money disappears or appears during a transfer                     |
| a transfer larger than the sender's balance is rejected and no money moves                                  | API            | an overdraft goes through, or a refusal still moves money         |
| a visitor registers and signs in with the new account                                                       | UI             | a new customer cannot get in                                      |
| a recorded expense appears in the history and reduces the balance                                           | UI             | the financial page disagrees with the ledger                      |
| the financial page keeps the balance and explains the failure when the transaction history cannot be loaded | UI, mocked API | a backend error leaves the farmer with a blank or misleading page |

Each test is written as Given, When and Then steps, so a report reads as a scenario:

```ts
await test.step(`When the sender transfers ${amount.toFixed(2)} ROL to the recipient`, async () => {
  const transfer = await sender.financial.transfer({ toUserId: recipient.id, amount, description });
  expect(transfer, 'the transfer').toSucceed();
});
```

## Quick start

You need:

- Node.js 22.18 or later, 24 or 26. The project is developed on Node 26; with nvm, `nvm install` picks it up from `.nvmrc`.
- Docker with Compose v2, which runs the application.
- Port 3000 free, or see [another port](#another-address-port-or-time-limit) below.

```bash
git clone https://github.com/QAdamek/rolnopol-test.git
cd rolnopol-test
npm ci
npx playwright install chromium
npm run app:up
npm test
```

`npm run app:up` starts Rolnopol 1.126.0 in Docker and waits until it answers. The first run downloads the image. `npm test` then runs all five tests; on a laptop this takes about 20 seconds.

When you are done, `npm run app:down` removes the container together with every user the tests created.

On a Linux machine that has never run a browser, Chromium may need system libraries. `npx playwright install --with-deps chromium` installs them, and asks for `sudo`.

If Docker is all you have, `docker compose run --rm tests` runs the suite in Playwright's own container, without Node and without installing a browser ([see below](#in-a-container)).

## Running the tests

Everything after `--` goes to `playwright test`, so its usual options work.

| Command                                        | What it does                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| `npm test`                                     | all five tests                                                                |
| `npm run test:api` / `test:ui` / `test:mocked` | one kind of test                                                              |
| `npm test -- --grep @smoke`                    | the tests tagged `@smoke`; the tags are `@api`, `@ui`, `@mocked` and `@smoke` |
| `npm test -- tests/api`                        | one folder or one spec file                                                   |
| `npm test -- --project=ui --headed`            | the UI tests in a visible browser                                             |
| `npm test -- --ui`                             | Playwright's UI mode, to pick tests and step through them                     |
| `npm test -- --debug`                          | the Playwright Inspector, paused at the first action                          |
| `npm test -- --repeat-each=5 --workers=4`      | the stability check every test passed before it was committed                 |

The UI tests run in Chromium. To run them in Firefox and WebKit as well, install those browsers once and name them in `BROWSERS`:

```bash
npx playwright install firefox webkit
BROWSERS=chromium,firefox,webkit npm test
```

In WebKit the registration test is expected to fail, because of a defect in the application ([defect 4](#defects-found-in-the-application)). The terminal marks it with ✘, but the summary and both reports count it as passed and show the reason. WebKit's tests run one at a time ([decision 16][d16]).

### Before the first test

Global setup checks the application before any test runs: that the address answers like Rolnopol, that it is version 1.126.0, that the suite's token gets past the rate limiter, that the feature flags the tests depend on are set as they need, and that the Chaos Engine is off. When a check fails, the run stops with one message that says what is wrong and how to fix it ([decision 17][d17]).

## Configuration

A fresh clone needs no configuration: the defaults match `npm run app:up`. Every setting is described in [.env.example](.env.example).

| Variable                   | Default                       | Purpose                                                                  |
| -------------------------- | ----------------------------- | ------------------------------------------------------------------------ |
| `APP_PORT`                 | `3000`                        | host port of the Rolnopol container                                      |
| `BASE_URL`                 | `http://localhost:<APP_PORT>` | address of the application under test                                    |
| `MAX_BACKEND_POLL_TIME_MS` | `20000`                       | longest wait for the backend, in milliseconds                            |
| `BROWSERS`                 | `chromium`                    | engines for the UI tests: `chromium`, `firefox`, `webkit`                |
| `RESET_DATABASE`           | `false`                       | restore Rolnopol's base data once, before the first test                 |
| `SYNTHETIC_TOKEN`          | `local-synthetic-token`       | lets the suite's requests past the rate limiter; local demo value        |
| `EXPECTED_APP_VERSION`     | `1.126.0`                     | the only version global setup accepts                                    |
| `TEST_ENV`                 | not set                       | name of an environment file to apply, such as `docker` for `.env.docker` |

Values are read in this order, later ones winning: `.env` (yours, git-ignored), `.env.<TEST_ENV>` (committed), the process environment, and the options of `npm test`. All of them are validated before the first test, and a mistake stops the run with a list of every invalid value and what was expected ([decision 10][d10]).

### Another address, port or time limit

Three options of `npm test` change a setting for one run ([decision 18][d18]):

```bash
npm test -- --port 3100
npm test -- --base-url http://localhost:3200
npm test -- --max-backend-poll-time 30000
```

The same as environment variables:

```bash
APP_PORT=3100 npm test
BASE_URL=http://localhost:3200 npm test
MAX_BACKEND_POLL_TIME_MS=30000 npm test
```

These options move the suite, not the application. When port 3000 is taken on your machine, set the port in `.env`, and both the container and the suite use it:

```bash
cp .env.example .env
# set APP_PORT=3100 in .env, then:
npm run app:up
npm test
```

`MAX_BACKEND_POLL_TIME_MS` matters because Rolnopol answers a write only once it is on disk, and every write to money, for every user, waits in one queue. On four workers the slowest write measured took 13 seconds, on eight 22 seconds. The suite never pauses for a fixed time: it repeats a check until it holds or the ceiling runs out, and the test timeout is six times the ceiling. For more than four workers, raise it: `npm test -- --max-backend-poll-time 30000` ([decision 11][d11]).

## Reports

| Command                 | Opens                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run report`        | Playwright's HTML report of the last run, with the trace, screenshot and video of each failed test |
| `npm run report:allure` | the Allure report of the last run, served on 127.0.0.1                                             |

The Allure report groups the tests by project and spec file, shows each test's steps and assertions by their names, and lists the application's version, the address, the browsers and the machine the run used. Its default view loads Google Analytics when opened, and Allure has no setting to turn that off in this view ([decision 24][d24]).

## In a container

`npm run test:docker` runs the suite in `mcr.microsoft.com/playwright`, the image Playwright publishes with its browsers and their system libraries. It starts the application first if it is not running.

```bash
npm run test:docker
npm run test:docker -- --project=api
BROWSERS=chromium,firefox,webkit npm run test:docker
docker compose run --rm tests        # the same, on a machine without Node
```

The first run downloads a 2.6 GB image. The reports land in the project folder, where `npm run report` and `npm run report:allure` find them. The application keeps running afterwards; `npm run app:down` stops it ([decision 25][d25]). The container's packages stay in two Docker volumes, so later runs install them in seconds; `docker compose --profile tests down --volumes` removes them together with the application.

## Continuous integration

[GitHub Actions](https://github.com/QAdamek/rolnopol-test/actions) runs on every push to `main` and on every pull request ([decision 26][d26]):

1. **Static checks**: lint, formatting and types, as separate steps.
2. **Tests**, in two shards on separate machines. Each shard starts its own Rolnopol with `npm run app:up` and runs its half of the tests in Chromium, Firefox and WebKit. A failed test is retried once; a forgotten `test.only` fails the run.
3. **Reports**: the shards' results merged into one Playwright report and one Allure report, built even when tests fail.

A run takes three to four and a half minutes, most of it spent installing the browsers. The two reports are attached to the run as the artifacts `playwright-report` and `allure-report`. To read them, download them from the run's page, where GitHub asks you to sign in, and unzip each into its own folder under `ci-reports`. With the GitHub CLI, from the project folder:

```bash
gh run list --limit 3
gh run download <run-id> --name playwright-report --name allure-report --dir ci-reports
npx playwright show-report ci-reports/playwright-report
npx allure open ci-reports/allure-report
```

`ci-reports` is git-ignored. Delete it before downloading another run: the CLI does not overwrite files.

## Project structure

```
.github/workflows/ci.yml   the pipeline: static checks, tests in two shards, merged reports
docker-compose.yml         Rolnopol pinned by digest, and the optional test container
playwright.config.ts       projects, reporters and time limits, all taken from src/config
allurerc.mjs               Allure report settings
.env.example               every setting, its default and how to change it
.env.docker                the named environment of the containerised run
scripts/
  run-playwright.mjs       behind npm test: adds --port, --base-url and --max-backend-poll-time
  test-in-docker.sh        entry point of the test container
src/
  config/                  reads and validates every setting; the only code that reads process.env
  api/                     a typed client per domain, and the response schemas in api/schemas
  pages/                   page objects: locators and user actions, no assertions
  fixtures/                hand tests their farmers, pages, sessions and mocks, and clean up after them
  data/                    test data factories
  mocks/                   the mocked API, typed against the same schemas as the clients
  global-setup.ts          checks the application before the first test
  allure-results.ts        empties the previous run's Allure results
tests/
  api/                     transfers
  ui/                      registration, expenses
  ui-mocked/               the financial page when the history fails to load
docs/DECISIONS.md          the decision log
CLAUDE.md                  the instructions the AI assistant worked under
```

The layers depend on each other in one direction only. A spec imports `test` and `expect` from `src/fixtures`, and data factories from `src/data`, and nothing else from the framework: it never builds a page object or an API client, never reads a setting and contains no selectors or URLs. Page objects and API clients do not assert. Fixtures are the only place that creates and disposes of anything. ESLint turns the rules about imports, settings, selectors and fixed pauses into errors that say what to do instead ([decision 14][d14]).

## Technologies and decisions

| Tool                   | Role                                           | Why                                                                        |
| ---------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Playwright Test 1.65   | runs the UI, API and mocked tests              | one runner, one fixture model and one report for all three kinds ([1][d1]) |
| TypeScript 6.0, strict | the language                                   | 7.0 is not yet supported by the type-aware lint rules ([13][d13])          |
| zod                    | validates settings and API responses           | one schema gives the type and the field-by-field error ([15][d15])         |
| ESLint, Prettier       | static analysis, formatting                    | type-aware rules catch a missing `await` ([3][d3], [14][d14])              |
| Allure Report 3        | a report for readers who do not open traces    | needs Node only, no Java ([7][d7], [24][d24])                              |
| Docker Compose         | runs the application, and optionally the suite | a pinned image gives everyone the same application ([2][d2], [25][d25])    |
| GitHub Actions         | the pipeline                                   | every push meets every engine, with one merged report ([26][d26])          |
| npm, exact versions    | dependencies                                   | ships with Node; the lockfile reproduces the tree ([8][d8])                |

The decisions that shape the framework most:

- **Tests own their data.** Every test registers its own farmers through the API, with a unique email, so tests run fully in parallel in any order ([5][d5]).
- **The browser borrows the API session.** A UI test signs its farmer in by giving the browser the cookies the login form would leave, carrying the token the test's API clients already hold. Rolnopol keeps one session per user, so signing in again would revoke it. Only the registration test uses the form, because signing in is what it tests ([21][d21]).
- **The rate limiter is handled, not avoided.** Rolnopol allows 100 API requests per 30 seconds per address, which a parallel run exceeds within seconds. The suite sends the application's own token for automated traffic instead of lowering the number of workers, and global setup proves the token is recognised ([6][d6]).
- **No fixed pauses.** Everything that depends on the backend is polled up to one ceiling, from which every time limit is derived ([11][d11]).
- **Expected refusals are results.** A call whose outcome is the behaviour under test returns either the data or the application's reason for refusing, and two matchers read it: `toSucceed()` and `toBeRefusedWith({ status, error })`. A setup call that fails throws an error with the method, address, status and body ([19][d19]).
- **The mocked test replaces the API, not the frontend.** The page's own files come from the running application; every API call is answered by the test, checked against the same schemas as the real responses. A call the test did not prepare an answer for fails the test, and requests to other hosts are blocked ([23][d23]).

## Test data

Each test creates what it needs through the API: farmers with unique emails and, when the test needs money, an opening balance paid in from a test card. Names come from a short list of farmers so that reports are easy to read ([decision 20][d20]).

The tests do not delete their users afterwards, and that is deliberate. Rolnopol 1.126.0 gives a new user the highest existing ID plus one, so deleting the newest user frees its ID, and the user's financial account is not deleted with it. The next person to register gets the old account, with its balance and history. In a parallel run, one test's leftover money would turn up in another test's new account ([defect 1](#defects-found-in-the-application)). When nobody is deleted, IDs only grow and every account is new.

The data stays in check because the application runs in a container that is thrown away: CI starts a new one for every run, and `npm run app:down` removes it locally. `RESET_DATABASE=true npm test` restores Rolnopol's base data before the first test. Nothing resets the database while tests are running, because it would wipe the data of every test in flight ([decision 5][d5]).

## Defects found in the application

Found in Rolnopol 1.126.0 while building the suite, and reproduced against the running container unless the entry says otherwise. Rolnopol is made for practising testing and contains deliberate defects, so some of these are probably intended.

1. **Deleting a user hands their money to the next person who registers.** IDs are reused (the highest existing ID plus one), and the financial account is not deleted with the user. In one check, user 20 was deleted with 122 ROL. The next registration got ID 20 and an account holding 123 ROL, the 122 plus a transfer sent after the deletion, with four transactions it never made. This is why the tests leave their users in place ([Test data](#test-data)).
2. **Money can be transferred to a deleted user.** The transfer checks that the recipient's account exists, not the recipient, and the orphaned account still does. The money lands there, and later with whoever inherits the ID.
3. **A deleted user's token keeps working** on endpoints that do not load the user: right after deletion, `GET /api/v1/financial/account` still answered 200 while the profile answered 404. The token was revoked only when someone else registered with the same ID.
4. **Signing in through the form fails in Safari (WebKit) on plain http.** The frontend writes its sign-in cookie with `secure=false`. Browsers read only the attribute's name, so the cookie is marked Secure. Chromium and Firefox accept it on `http://localhost`, WebKit drops it, and the login page never moves on. On plain http under any other name, every browser drops it. The registration test is marked as an expected failure in WebKit, so the run notices when this is fixed ([decision 22][d22]).
5. **One server error shows two identical error notifications.** The frontend's API service reports every failed response, then for a 5xx throws an error inside its own `try`, whose `catch` reports it again. Found while building the mocked test, and documented here rather than asserted.
6. **`aria-expanded` never changes** on the collapsible "Add New Transaction" and "Transfer Funds" headers, so a screen reader announces "collapsed" while the form is open.
7. **`referenceId` has a different type on each side of a transfer**: the recipient's ID as a number in the sender's history, the sender's ID as a string in the recipient's. The response schemas leave the field out for that reason.
8. **Misleading validation messages on transfers.** A negative amount is refused with "Amount can have maximum 2 decimal places", and an amount of 0 with "Missing required fields: toUserId, amount, description". Both are refused, as they should be; only the reason is wrong.
9. **The `timestamp` of a 429 response is frozen** at the moment the server started.
10. **An unknown transfer recipient is answered with 400**, not 404. Arguably a design choice.
11. **The startup log prints the admin page as `http://localhost:3000/null/kraken.html`.**
12. **Frontend request timeouts are probably reported as network errors.** From reading the source, not reproduced: the API service aborts a request after 15 seconds, which raises a `TimeoutError`, but it checks for `AbortError`.

## Assumptions and limitations

- **One application version.** The suite is written against Rolnopol 1.126.0, and global setup refuses any other. A new version is a deliberate upgrade: change the image in `docker-compose.yml` and `EXPECTED_APP_VERSION`, then run the suite.
- **A disposable application that the suite controls.** The container must be started with the same `SYNTHETIC_TOKEN` the suite sends. Feature flags and the Chaos Engine can be changed by anyone who can reach the application, without signing in; global setup checks them once, at the start.
- **Users pile up** on a long-lived instance, a few per run (defect 1).
- **The rate limiter itself is not tested**, because the suite's token skips it. That needs a test of its own.
- **More workers do not make money tests faster.** Writes to money run one at a time inside the application, so beyond four workers raise the backend ceiling.
- **WebKit:** the registration test is an expected failure there (defect 4), and WebKit's tests run one at a time because WebKit pages on Linux crash at random when several render at once. The likely cause is the graphics driver, which is not proven ([decision 16][d16]).
- **The mocked test still needs the application running**, for the page's own files. The schemas of the two endpoints it mocks but never calls for real were written from recorded responses.
- **The data is not varied.** The factories build valid, readable data; probing the application with awkward input is the job of dedicated tests.
- **`npx playwright test` and editor plugins** start Playwright directly. They read `.env` and the environment, but not the three options of `npm test`.
- **The pipeline runs on Linux only**, because GitHub's macOS and Windows runners cannot run the application's Linux image. The containerised run is checked by hand.
- **Viewing a trace from the Allure report** opens trace.playwright.dev and needs an internet connection; `npm run report` opens the same trace offline.

## Platforms

Checked on Debian 13 (development, Docker Engine) and Ubuntu 24.04 (the CI runners).

**macOS.** Install Docker Desktop and Node, then follow the quick start. The Rolnopol image exists for `linux/amd64` only, so on Apple Silicon Docker runs it under emulation: it starts more slowly but behaves the same. Not yet checked on a Mac.

**Windows.** The route expected to work is Docker Desktop with the WSL 2 backend, with the project cloned inside a WSL 2 distribution such as Ubuntu and every command run there. That is Linux, so the quick start applies as written, including `npx playwright install --with-deps chromium`. From PowerShell, the npm scripts avoid shell syntax and should work as well; the examples that set a variable in front of a command become `$env:BROWSERS = 'chromium,firefox,webkit'` followed by the command, or the value goes into `.env`. Neither route has been tried.

## How AI was used

The assignment asked for AI assistance. The project was built with Claude Code, working from [CLAUDE.md](CLAUDE.md): the architecture, the conventions, and how to work with me. The work went in stages, each ending with the checks and a stop for my review. I chose the five tests and decided the questions the application raised along the way: leaving users in place, how the registration test treats WebKit, which defects to document rather than assert, which Allure view to use. The assistant explored the application with curl and by reading its source, wrote the code and the documents, and ran the checks. The decision log records measurements rather than assumptions, and where something could not be verified, it says so.

## What would come next

- More tests in the same pattern: a farmer changing their display name, a deleted account that can no longer sign in, the transaction history's paging on a mocked API.
- A test for each defect above that should be fixed, marked as an expected failure with the defect named, so the suite notices the fix ([decision 22][d22]).
- A test for the rate limiter, the one behaviour the suite's token hides.
- Response schemas checked against the application's OpenAPI document, `/schema/openapi.json`, instead of being written by hand.
- Reports published on GitHub Pages, with Allure's history kept between runs to show trends and flaky tests.
- With a larger suite: the `@smoke` tests on every pull request and the rest after merging, with more shards.
- Deleting users on teardown again once defect 1 is fixed: a change in one fixture.

[d1]: docs/DECISIONS.md#1-one-runner-for-ui-api-and-mocked-tests
[d2]: docs/DECISIONS.md#2-the-application-under-test-runs-in-docker-pinned-to-an-exact-image
[d3]: docs/DECISIONS.md#3-eslint-and-prettier
[d5]: docs/DECISIONS.md#5-every-test-creates-its-own-data-and-leaves-it-in-place
[d6]: docs/DECISIONS.md#6-rate-limiting-is-handled-explicitly
[d7]: docs/DECISIONS.md#7-two-reports-playwright-html-and-allure
[d8]: docs/DECISIONS.md#8-npm-exact-versions-committed-lockfile
[d10]: docs/DECISIONS.md#10-a-fresh-clone-runs-without-configuration
[d11]: docs/DECISIONS.md#11-waiting-for-the-backend-polling-never-fixed-pauses
[d13]: docs/DECISIONS.md#13-typescript-60-rather-than-70
[d14]: docs/DECISIONS.md#14-the-linter-enforces-the-architecture
[d15]: docs/DECISIONS.md#15-zod-validates-configuration-and-api-responses
[d16]: docs/DECISIONS.md#16-chromium-by-default-firefox-and-webkit-on-request
[d17]: docs/DECISIONS.md#17-global-setup-checks-the-application-before-any-test
[d18]: docs/DECISIONS.md#18-options-of-npm-test-change-the-configuration-for-one-run
[d19]: docs/DECISIONS.md#19-expected-refusals-are-results-not-exceptions
[d20]: docs/DECISIONS.md#20-test-data-without-a-data-library
[d21]: docs/DECISIONS.md#21-the-browser-borrows-the-api-session-instead-of-signing-in
[d22]: docs/DECISIONS.md#22-a-known-defect-in-the-application-is-marked-as-an-expected-failure
[d23]: docs/DECISIONS.md#23-the-mocked-test-replaces-the-api-not-the-frontend
[d24]: docs/DECISIONS.md#24-allure-report-3-built-from-the-latest-run-only
[d25]: docs/DECISIONS.md#25-the-suite-also-runs-in-the-official-playwright-container
[d26]: docs/DECISIONS.md#26-github-actions
