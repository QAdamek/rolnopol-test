# Decision log

The decisions that shape this project, with the reasoning behind each and the price paid for it. New entries go at the bottom.

An entry marked **to confirm** records the intended direction. It becomes final once it has been checked against the running application.

## 1. One runner for UI, API and mocked tests

**Status:** accepted

Playwright Test drives everything: browser tests, API tests through its built-in `APIRequestContext`, and frontend tests on a mocked API through request interception. No separate HTTP client or assertion library is added.

One tool means one configuration, one fixture model and one report for all three kinds of test. API calls made during UI test setup share the same clients as the API tests.

Trade-off: the API tests depend on a browser-testing framework they do not strictly need. At this size the consistency is worth more than the lighter dependency.

## 2. The application under test runs in Docker, pinned to an exact image

**Status:** accepted

Rolnopol is started with Docker Compose from a pinned image. A reviewer needs Docker and Node, nothing else, and gets the same application version that the tests were written against. The CI pipeline starts it the same way.

The image reference carries both the version tag and the digest:

```
jaktestowac/rolnopol:1.126.0@sha256:e496a86a035e5c68d081cdec92f1518e197c2ab62853abbfdf1128d46c42747e
```

The tag tells a reader which version this is. The digest is what Docker actually resolves, so a tag that is pushed again later cannot change the application under the suite. Version 1.126.0 was the newest published image when the suite was written, and `latest` pointed to the same digest.

The image is published for `linux/amd64` only. Compose requests that platform explicitly, so on an Apple Silicon Mac Docker runs it under emulation instead of failing to find an arm64 variant. It starts more slowly there but behaves the same.

Trade-off: upgrading the application is a deliberate step, a one-line change followed by a test run. That is the point of pinning.

## 3. ESLint and Prettier

**Status:** accepted

ESLint with typescript-eslint and `eslint-plugin-playwright` covers static analysis; Prettier covers formatting. The rules that matter most for test code are the type-aware ones, above all the rule that rejects a promise nobody awaited, because a missing `await` in a test produces a false pass.

Biome was the alternative. It is faster, it is a single tool, and it now ships type-aware rules and a Playwright rule domain of its own. ESLint was preferred because its type-aware rules run on the TypeScript compiler itself and its Playwright plugin is the original and more complete rule set.

The setup is `@eslint/js` (ESLint's own recommended rules), `typescript-eslint` with its strict type-checked preset, `eslint-plugin-playwright`, and `eslint-config-prettier`, which switches off every rule that would argue with Prettier. The lint script also fails on warnings (`--max-warnings=0`), so warnings cannot pile up unnoticed.

Trade-off: two tools and a slower lint run. With a project of this size the difference is not noticeable.

## 4. Five tests: two UI, two API, one frontend test on a mocked API

**Status:** accepted

Business rules are checked through the API, where a test is fast and a failure points at one thing. The browser is reserved for paths a user actually walks. The mocked test covers frontend behaviour that is awkward to trigger with a real backend, such as an error response.

Trade-off: five tests cover a small part of the application. The aim is to show how the suite is built and how it would grow, not to reach coverage.

## 5. Every test creates its own data and leaves it in place

**Status:** accepted

A test registers the users it needs through the API and works only with them. Nothing relies on the demo accounts, on test order or on leftovers from another test. This is what makes full parallel execution safe: any test can run alone, in any order, on any number of workers.

The users are not deleted after the test. The first plan was to delete them on teardown, but Rolnopol 1.126.0 assigns a new user the highest existing ID plus one, so deleting the newest user frees its ID. The user's financial account is not deleted with it, and whoever registers next gets that account, with its balance and transaction history. In a parallel run, money left over from one test would appear in another test's supposedly fresh account. When no user is deleted, IDs only grow, and every new account really is new.

The data lives in a container that is thrown away. CI starts a fresh one for every run, and locally `npm run app:down` removes it together with everything the tests created. Global setup can also restore the base state before any worker starts, but only when an explicit variable asks for it. The endpoint that resets the database is never called while tests are running, because it would wipe the data of every test in flight.

Trade-off: a long-lived environment collects a few users per test run. Against a shared environment, or once the defect is fixed, deleting users again is a change in one fixture.

## 6. Rate limiting is handled explicitly

**Status:** accepted

Rolnopol limits most API endpoints to 100 requests per 30 seconds per IP. A parallel run exceeds that quickly. Lowering the number of workers would hide the problem and slow the suite down.

The application has a mechanism meant for automated checks. When the container is started with `SYNTHETIC_TOKEN` and a request carries the same value in the `X-Synthetic-Token` header, the general API limiters skip that request, and the response confirms it with `X-Synthetic-Verified: true`. A wrong token is not an error: the request is simply counted like any other, so a misconfiguration would only show up later as random 429 responses. That is why global setup checks for the confirmation header before any test runs. The check also covers the `syntheticMonitoringEnabled` feature flag, which has to be on for the token to count.

Registration and login keep their own limit of 1000 requests per 30 seconds even for verified traffic, far above what the suite sends.

The fixtures attach the token in two places. The `request` fixture sends it with every call a test makes through the API clients. In the browser, a route adds it only to requests for the application's own `/api/` path. Setting it as an extra HTTP header for the whole browser context would be simpler, but the header would then reach the CDN that serves the icon fonts as well; a custom header turns those font requests into CORS preflights, which the CDN rejects, and the pages log errors a test might later need to read. It would also hand the token to a third party.

A parallel run proved the approach before it was accepted: four workers, every probe repeated ten times, with plain traffic from the same address already throttled (110 out of 110 requests without the token answered 429). The API probes and the browser probes, an authenticated page included, saw no 429 response. A control probe without the token was throttled in every repetition.

Starting the container with `NODE_ENV=test` would also lift the limits, but it changes how the application starts: it restores the database at boot and ignores the feature-flag file. The suite would then test a mode that no user meets.

Trade-off: the tests do not exercise the rate limiter. A dedicated test would be the right place for that.

## 7. Two reports: Playwright HTML and Allure

**Status:** accepted

The Playwright HTML report with traces is the tool for debugging a failure. Allure is added for readers who do not open traces: it presents steps, tags and attachments as a readable account of the run. In CI, shards write blob reports that are merged into a single report.

How the Allure report is built and what it shows: decision 24.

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

The configuration module has defaults for the local Docker setup, so no `.env` file is needed to run the suite. Every value can be overridden, and the sources are applied in a fixed order, later ones winning:

1. `.env`, personal overrides for one machine; git-ignored. Docker Compose reads the same file, so `APP_PORT` and `SYNTHETIC_TOKEN` reach the container as well.
2. `.env.<TEST_ENV>`, a named environment, for example the address of another instance; committed, so it must not hold secrets. The project ships one, `.env.docker`, for the containerised run (decision 25).
3. The process environment.
4. The options of `npm test`, for a single run (decision 18).

`.env.example` describes every variable. The files are read with Node's own `util.parseEnv`, so no dotenv package is needed. `src/config` is the only module that reads any of these sources (decision 14); the test runner only passes the options on as environment variables.

All values are validated together before the first test starts. A mistake stops the run with one message that lists every invalid variable, its value and what was expected.

Trade-off: the defaults live in code. They describe a local demo application and contain no secrets.

## 11. Waiting for the backend: polling, never fixed pauses

**Status:** accepted

Rolnopol writes users and money to disk with a one-second debounce, and a request that writes does not answer until that write is done. On an idle container a write takes one to four seconds. Under parallel load, writes to money take much longer, because every one of them, for every user, waits in a single queue in the application: a transfer holds that queue for three to four seconds. With the API tests repeated five times, the slowest write to money took 12.9 seconds on four workers and 22 seconds on eight; the whole run took the same time on both, so extra workers do not speed up tests that move money. Other delays, such as the two-second pause before the registration page redirects, are just as uneven in a real deployment.

The suite never waits a fixed time. Where a result depends on the backend, the check is repeated until it holds, up to one ceiling: `MAX_BACKEND_POLL_TIME_MS`, 20 seconds by default. In the browser this is Playwright's web-first assertions, which retry on their own schedule and get the ceiling as their timeout. Checks outside the page use `expect.poll` every 100 ms with the same ceiling. The ceiling can be raised for a single run, for example on a slow CI runner, without touching the code.

The Playwright configuration derives its time limits from the same value: the assertion timeout, a single click and a single page load are each limited by the ceiling, and the test timeout is six times the ceiling, because one test waits for the backend several times while it arranges data, acts and checks the outcome. Raising the ceiling raises them all. The one exception is the mocked test's assertion timeout, because nothing in that test waits for the backend (decision 23). Without a limit of its own, a click on an element that never appears would only fail when the whole test ran out of time, two minutes later, with a less precise message.

The same ceiling caps every API request the suite makes, instead of Playwright's fixed 30 seconds. A write waiting in the queue is not stuck, and one setting should decide how long the backend may take; a request that runs out of time says so and names the setting.

Twenty seconds covers the slowest write measured on four workers, the load the suite's stability check uses (`--repeat-each=5 --workers=4`), with room to spare, and still reports a real failure within half a minute. It was ten seconds at first, sized on writes measured one at a time; a browser check that waits for a write to money would have failed under parallel load. More workers need a higher ceiling: `npm test -- --max-backend-poll-time 30000` for eight.

Polling an endpoint costs requests: a check every 100 ms for twenty seconds is up to 200 requests, twice the rate limiter's budget for 30 seconds. It is affordable only because the suite's requests skip the limiter (decision 6).

The API tests do not poll at all. Rolnopol answers a write only after it is stored, and reads come from memory, so a read that follows the response already sees the change. Repeated parallel runs confirmed it: every balance read right after a transfer was already up to date.

Trade-off: a behaviour that is really broken takes the full ceiling to fail instead of failing at once.

## 12. Node 26 for development, every maintained LTS line accepted

**Status:** accepted

The project is developed on Node 26, the current LTS line, and CI uses the same version; `.nvmrc` names it for nvm and for the pipeline. `engines` in `package.json` accepts Node 22.18 and newer, the range the dependencies themselves support (Allure Report 3 sets the lower bound, decision 24), so a reviewer on an older LTS line can still run the suite. npm warns about a mismatch but does not refuse to install.

The Node type definitions follow the oldest accepted line, 22, rather than the one in use, so the type checker rejects an API that Node 22 does not have.

Trade-off: only Node 26 is checked on every change. Node 22 and 24 should work, because nothing in the project needs more than they offer, but no pipeline proves it.

## 13. TypeScript 6.0 rather than 7.0

**Status:** accepted

TypeScript 7.0, the compiler rewritten in Go, was the newest release when the project started. The type-aware lint rules (decision 3) are run by typescript-eslint, whose current release, pre-releases included, accepts only TypeScript below 6.1. The project therefore uses TypeScript 6.0 for both type checking and linting.

Running 7.0 for type checking and 6.0 for the linter would make `tsc` faster, but two compilers could disagree about the same code, and this project type-checks in under a second anyway.

Switching to Biome would allow TypeScript 7.0, because Biome does not use the TypeScript compiler at all; it infers types itself. That was measured rather than assumed. On a file with seven calls missing `await`, Biome 2.6.10 missed `page.goto()` and `request.get()`, the two mistakes most common in Playwright tests: the types of `page` and `request` come from the generic fixture types of `@playwright/test`, which its inference does not resolve. ESLint, running on the compiler, reported all seven. Biome's floating-promise rules are also still in its unstable "nursery" group, and it has 13 Playwright rules where the ESLint plugin has about 70, including several that decision 14 relies on.

Trade-off: the project stays on the older compiler until typescript-eslint supports 7.x. Moving then is a version bump and a test run.

## 14. The linter enforces the architecture

**Status:** accepted

The layering and waiting rules in `CLAUDE.md` would erode if they lived only in a document, so the ESLint configuration turns each of them into an error with a message that says what to do instead:

- only `src/config` may read `process.env`;
- specs import `test` and `expect` from `src/fixtures` and receive API clients, page objects, mocks and settings through fixtures, never by importing them;
- no fixed pauses anywhere: `setTimeout`, `timers/promises` and `page.waitForTimeout` are rejected, and so are hard-coded Playwright timeouts, which must come from the config (decision 11);
- specs contain no raw selectors;
- a test may be skipped or marked fixme only from inside the test, with a condition and a reason;
- test titles start in lower case, and only the tags `@ui`, `@api`, `@mocked` and `@smoke` are allowed.

Trade-off: the rules depend on the folder layout, so moving a folder means updating the lint configuration. A real exception needs an inline disable comment with a reason, which makes it visible in review.

## 15. zod validates configuration and API responses

**Status:** accepted

Values that come from outside the code are checked where they enter: settings when the run starts, response bodies when the API answers. zod does both. A schema declares the shape once, the TypeScript type is inferred from it, and a mismatch is reported field by field, which is what the configuration's and the API clients' error messages are built from.

Hand-written checks would have to be kept in step with their types by hand. Lighter libraries such as Valibot would do the same job; zod was chosen because most TypeScript developers already read it, so a reviewer does not have to learn a schema library to follow the framework.

Trade-off: one more dependency, used on every API call. Its cost is negligible next to a network round trip.

## 16. Chromium by default, Firefox and WebKit on request

**Status:** accepted

The UI tests run in Chromium unless `BROWSERS` names more engines; `BROWSERS=chromium,firefox,webkit` adds the projects `ui-firefox` and `ui-webkit`. The tests check the application's behaviour, not the browser's, and a single engine keeps the default run short and the browser download small. A cross-browser check stays one variable away.

The mocked frontend test runs in Chromium only. It checks how the page reacts to API responses, which does not depend on the engine.

WebKit runs its UI tests one at a time, while the other projects keep running in parallel. On Linux, WebKit pages crash at random when two or more render at once: the test fails with "Target crashed" or "Target page, context or browser has been closed", in the middle of an animation or a request. No measurement caught a crash with one page at a time. The crashes come in waves. On Debian 13 with Playwright 1.65.2, six parallel pages crashed eleven times in eighteen within ten minutes, then not once in the next ninety. Headless WebKit draws through the machine's graphics driver, here NVIDIA's proprietary one, which is the likely cause but not a proven one. Machines without a GPU, such as CI runners, may never see the crash.

This does not contradict decision 6, which refuses to lower the number of workers for the rate limiter. The rate limit belongs to the application under test; the crash belongs to the browser, so running WebKit alone hides nothing the tests are meant to find.

Alternatives that were tried or rejected:

- Rendering at a device scale factor of 1 instead of the Desktop Safari profile's 2. Double density looked like the cause for an afternoon: four parallel runs of the expense test crashed three times in four at 2 and passed eight times in eight at 1. A later full run crashed at 1 as well.
- Rendering on the CPU (`WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`). It aims at the likely cause, but could not be confirmed while the crashes were away. It would also have to be built in `src/config`, because Playwright's `env` launch option replaces the browser's whole environment.
- Retrying WebKit tests. A retry would hide the crash, and with it any real defect that fails only now and then.

Firefox needs help on macOS 27. Playwright's build stops at start-up with "Could not find profile folder": although it is given a profile of its own, it still reads Firefox's data folder in the user's Library, and macOS refuses that folder to a terminal without Full Disk Access. The problem is reported as [microsoft/playwright#42768](https://github.com/microsoft/playwright/issues/42768) and said to be fixed in Firefox 158, yet Playwright 1.65.2 with Firefox 159 still failed on macOS 27.2.1. On macOS the suite therefore starts Firefox with `CFFIXED_USER_HOME` pointing at a new, empty temporary folder, which macOS's own libraries then use as the home folder; with it, the same Mac ran Firefox's tests. The setting is built in `src/config`, because Playwright's `env` launch option replaces the browser's whole environment and the rest has to be copied in. Granting the terminal Full Disk Access would also work, but every reader would have to do it by hand, and it opens far more than one folder. Each run on a Mac leaves a few small folders in the system's temporary directory, which macOS clears on its own.

Trade-off: on a developer's machine, a defect that only one engine shows is found only when someone asks for that engine; the pipeline asks for all three on every push (decision 26). A run that includes WebKit takes longer, because its tests run one after another.

## 17. Global setup checks the application before any test

**Status:** accepted

Before the first test, global setup confirms that the address answers like Rolnopol, that the version is the one the suite was written against, that the synthetic token is recognised, that the feature flags the tests depend on have the values they need, and that the Chaos Engine is off. Each failure stops the run with one message that says what is wrong and how to fix it. Without these checks, a wrong port or a forgotten Chaos Engine setting would surface as dozens of unrelated test failures.

A Playwright setup project was the alternative. It would appear in the report with a trace, and filters such as `--grep` do not skip it. But it is reported as a test: a broken environment would show up as one failed test with every other test skipped, and the report would count a test that checks nothing about the application's behaviour. Global setup keeps the precondition out of the results and stops the run before the first test, with the reason.

With `RESET_DATABASE=true`, global setup first restores Rolnopol's base data. The application answers that call before the restored state takes effect: the feature flags apply a moment later, and the Chaos Engine keeps its old mode for up to ten seconds because restoring the data does not clear its cache. Global setup therefore also resets the Chaos Engine directly and polls until the synthetic token is recognised again (decision 11).

A failed check prints only its message: what is wrong, what to do, and the technical detail that settles it, such as the status and body the health check returned. The error carries no stack trace and no cause on purpose. Playwright prints both, and in the first version a failed check came out as a code frame from the framework, a stack trace and the same failure told two more times through its causes, with the useful sentence at the top easy to miss. An unexpected error in global setup, a bug rather than a failed check, keeps its stack trace.

Trade-off: global setup has no trace in the report. Its messages have to carry everything a reader needs, which is why each one names the cause and the fix.

## 18. Options of `npm test` change the configuration for one run

**Status:** accepted

`npm test -- --port 3100`, `--base-url <address>` and `--max-backend-poll-time <ms>` point a single run at another instance or give a slow environment more time, without editing `.env`. An option outranks every other source: the option, then the process environment, then `.env.<TEST_ENV>`, then `.env`, then the default.

Playwright's command line rejects options it does not know, and a Playwright config cannot add any. So `npm test` and the `test:*` scripts start `scripts/run-playwright.mjs`, which takes out these three options, passes them to `src/config` as the matching environment variables and hands every other argument to `playwright test` unchanged. The configuration module validates them like any other value, and its error message names the option. The runner starts Playwright's own entry point with the current Node binary instead of a shell, so the same command works on Linux, macOS and Windows, where `APP_PORT=3100 npm test` does not. It forwards Ctrl+C and termination signals to Playwright and exits with Playwright's exit code.

Node's `util.parseArgs` was the first choice, but it cannot pass on options it does not know exactly as typed: it has to guess whether the word after `-g` is a value or a test filter. A short loop that recognises three names and copies everything else is simpler and exact. The script is plain JavaScript, and `npm run typecheck` checks its JSDoc types. It was written when the project still accepted Node 22.13, which does not run TypeScript without a flag. Node 22.18, the oldest version accepted since decision 24, does, so the script could now be TypeScript; rewriting it would change nothing a run or a reader can see.

The options change the suite, not the container. `npm run app:up` takes the port from `.env`, because which port is free depends on the machine, not on the run.

Trade-off: `npx playwright test` and editor integrations start Playwright directly. They still read `.env` and the environment, but not these options.

## 19. Expected refusals are results, not exceptions

**Status:** accepted

A client method either must succeed or may be refused. Setup calls, such as registering a farmer or paying in the opening balance, must succeed: they return the data and throw an `ApiError` with the method, URL, status and body when they do not. A call whose outcome is the behaviour under test, such as a transfer, returns an `ApiResult`: either the data, or the status and the reason the application gave for refusing. Either way the body is checked against the contract, so an unexpected shape fails at once instead of surfacing later as `undefined`.

Two custom matchers read these results: `expect(transfer).toSucceed()` and `expect(transfer).toBeRefusedWith({ status, error })`. Built-in matchers would report `expected true, received false`, or compare status codes alone. These name the call and show the status and the body, so the application's own reason is in the report, and TypeScript accepts them only on an `ApiResult`.

Trade-off: two matchers a newcomer has to learn, and a client method has to be written for one of the two cases. A call that is setup in one test and the behaviour under test in another needs both forms.

## 20. Test data without a data library

**Status:** accepted

The factories in `src/data` build what the tests need from Node's `randomUUID` and a short list of farmer names. The random part of the email keeps parallel workers and repeated runs apart; the names only make reports easier to read. A test overrides any field it cares about, and leaves the rest to the factory.

A library such as Faker would bring variety the tests do not use and one more dependency to keep up to date. Rolnopol's rule for display names (3 to 20 letters, digits, spaces, hyphens and underscores) would still need a generator of its own.

Trade-off: the data is not varied, so these tests will not stumble on input the application handles badly. Finding such input is the job of dedicated tests.

## 21. The browser borrows the API session instead of signing in

**Status:** accepted

A UI test goes through the login form only when signing in is the behaviour under test. Every other UI test registers its farmer through the API, then gives the browser the cookies the login form would have left behind: the session token, `rolnopolIsLogged`, the user's label and ID. The token is the one the farmer's API clients already hold.

Two reasons. Rolnopol keeps one session per user, so signing in through the form would revoke the token the test's API clients use, and every API call after it would answer 403. And the login form takes a few seconds that say nothing about the behaviour under test.

Trade-off: if the frontend changes what it keeps after signing in, the fixture has to follow. The registration test still signs in through the real form, so a broken login is caught there.

## 22. A known defect in the application is marked as an expected failure

**Status:** accepted

The registration test signs in through the real form, and in WebKit on Linux that sign-in never completes. Rolnopol's frontend writes its sign-in cookie with the attribute `secure=false`. Browsers read only the attribute's name, so the cookie is marked Secure, and a Secure cookie is kept only in a secure context. Chromium, Firefox and WebKit on macOS treat `http://localhost` as one. WebKit on Linux, the build the pipeline and the container use, does not: it drops the cookie, and the login page stays where it was. The API login behind the form succeeds.

In WebKit on Linux the test is marked with `test.fail` and a reason that names the defect. It still runs every step. The report counts it as passed because it failed as declared, and shows the reason next to it. When Rolnopol fixes the cookie, the test passes there, Playwright reports it as "expected to fail, but passed", and the run fails until someone removes the marker.

The marker first applied to WebKit on every system. A run on a Mac then reported "expected to fail, but passed": the macOS build of WebKit keeps the cookie. The marker therefore names the operating system as well as the engine. WebKit on Windows has not been tried; if it drops the cookie as well, the test fails there and the condition has to include Windows.

Each alternative loses something. Skipping the test in WebKit would hide the defect and never notice the fix. Leaving it red would make every WebKit run fail for a reason everyone already knows, and a new failure would go unnoticed next to it. Setting the cookie from the test, or serving the application over HTTPS, would make the test pass around the defect instead of reporting it.

Trade-off: in WebKit on Linux, any failure of this test counts as expected, not only this defect. Every other browser runs it in full, so only a regression that WebKit on Linux alone shows would be missed. The same defect breaks sign-in in every browser when the application is reached over plain http by a name other than `localhost`, for example from a container on a Docker network.

## 23. The mocked test replaces the API, not the frontend

**Status:** accepted

The mocked test runs Rolnopol's real frontend against an API the test controls. The page's HTML, scripts and styles still come from the running application, so the test exercises the code users get. Every request under `/api/` is answered in the browser through `page.route` and never reaches the application. This is how a test reaches a state the real backend does not produce on demand, such as a server error while the transaction history loads.

Three rules keep the mocked API honest:

- Every prepared answer is checked against the zod schemas in `src/api/schemas`: by the compiler, and again at runtime when the test prepares it, so a cast cannot slip a wrong shape through. The API clients validate the real application's responses against the same schemas, so a change in the contract breaks the API and UI tests first and forces the mocks to follow.
- A call the test prepared no answer for gets 501 and fails the test when it ends, with a list of such calls. Without this, a page that starts calling a new endpoint would either reach the real backend unnoticed or fail somewhere unrelated.
- Requests to other hosts are blocked. The CDN serves icon fonts and a PDF library, and the page works without both, so the test does not depend on the network.

The fixture answers what every page asks for: the version in the footer, and the feature flags as an empty set, which leaves every optional feature at the frontend's default, off. The test prepares the rest in the application's terms, such as `createFarmer({ balance })` and `failTransactionHistory(status, error)`. Endpoint paths stay inside `src/mocks`, like selectors stay inside page objects.

The mocked test's assertions wait at most five seconds, not the backend ceiling of decision 11. Every answer comes from the test, the whole test takes about a quarter of a second, and a longer wait would only delay a failure. Five seconds is Playwright's default and leaves room for a busy machine. Page loads keep the ceiling, because the page's files still come from the application.

The alternative was to serve a saved copy of the frontend. It would free the mocked test from the container, but the copy would fall behind with every release, and the test would check a frontend nobody runs.

Trade-off: the mocked test still needs the application running, for its files. The statistics and version schemas were written from responses recorded on 1.126.0. The suite never calls those endpoints for real, so only the compiler holds the mocks to them.

## 24. Allure Report 3, built from the latest run only

**Status:** accepted

The Allure report of decision 7 is built by Allure Report 3, the npm package `allure`, from the results that `allure-playwright` writes during the run. Allure 2 needs Java to build a report; Allure 3 needs only Node, which the suite requires anyway. It does need Node 22.18 or newer, so the accepted range moved up (decision 12). Both packages are development dependencies; together they add 166 packages and about 23 MB to `node_modules`.

`npm run report:allure` builds the report from `allure-results` in a temporary folder and opens it, so it always shows the last run and no report folder can go stale. The report server listens on 127.0.0.1 only, while Allure's default is every network interface.

`allure-playwright` adds its files to whatever `allure-results` already holds, so without help the report would mix every earlier run into the latest one. A global setup step, `src/allure-results.ts`, empties the folder before each run, as Playwright's HTML report starts afresh on its own.

What the report shows, and why:

- Tests are grouped by Playwright project, then by spec file. A test run in three browsers appears three times, once in each project.
- A test's steps are its `test.step` blocks and its assertions, named by their messages. The adapter's `detail` option, which adds every click, fill and request as a step of its own, is off: requests show up as a bare "GET" or "POST" without the address, and the scenario gets lost among them. The trace keeps that level of detail.
- The overview lists what can differ between two runs of the same commit: the application's version and address, the browsers, the backend ceiling, the named environment, Node and the operating system. The lockfile fixes everything else.
- A failed test carries the screenshot, the video, the trace and Playwright's error context. The trace button opens trace.playwright.dev, Playwright's hosted viewer, which reads the trace inside the browser but needs an internet connection. `npx playwright show-trace` and the HTML report open the same trace offline.

Trade-off: the Awesome view, Allure 3's default and the only view that opens traces, loads Google Analytics whenever someone opens the report. It sends a page view with the report's ID, the Allure version, the report title and the screen size, but no test results, and Allure 3.34 has no setting to turn it off. The Classic view honours `ALLURE_NO_ANALYTICS=true` but has no trace button, so it was not chosen. The report keeps no history between runs, so it shows no trends or flaky tests across runs.

## 25. The suite also runs in the official Playwright container

**Status:** accepted

`npm run test:docker` runs the suite in `mcr.microsoft.com/playwright`, the image Playwright publishes with its browsers and the system libraries they need. The machine needs Docker and nothing else: no browsers, no system packages, not even Node, because `docker compose run --rm tests` does the same without npm. Every machine gets the same operating system, browsers and fonts, which is the quickest way to tell whether a failure belongs to the code or to one developer's setup.

The runner is the `tests` service in `docker-compose.yml`, behind a profile, so `npm run app:up` still starts the application alone. `docker compose run` starts the application first when it is not running and waits for its health check. Arguments go on to `npm test`: `npm run test:docker -- --project=api` works like `npm run test:api`. The image is pinned by tag and digest, like the application's (decision 2). Its tag must name the `@playwright/test` version in `package.json`; when the two differ, Playwright stops before the first test and names the image it expected.

The container shares the application's network instead of joining a Docker network. The browser then reaches Rolnopol as `http://localhost:3000`. On a Docker network the address would be `http://rolnopol:3000`, plain http under a name other than `localhost`, where every browser drops Rolnopol's sign-in cookie (decision 22) and the registration test would fail in all of them. The address comes from `.env.docker`, which the service selects with `TEST_ENV=docker` (decision 10): inside the shared network the application listens on 3000, whatever `APP_PORT` publishes on the host.

The project folder is mounted into the container, so the run uses the code as it is on disk and leaves its reports where `npm run report` and `npm run report:allure` look for them. `node_modules` is a volume of the container's own: the host may have no install at all, or one made for another operating system. The container runs `npm ci` before every run, which takes about two seconds once the npm cache volume is filled.

The container starts as root, installs the packages, then runs the tests as the owner of the project folder. On Linux, files that root writes into the mounted folder stay root's, and the next run on the host could not replace them. The first version handed the files back after the run instead; a run stopped with Ctrl+C never got that far and left root's files behind.

Settings come from the project's `.env`, like a run on the host. From the host's environment the container takes only `BROWSERS` and `CI`, so that `BROWSERS=chromium,firefox,webkit npm run test:docker` works, and `SYNTHETIC_TOKEN`, which it receives exactly as the application's container does. Following Playwright's advice for Docker, the container shares the host's IPC namespace, because Chromium needs more shared memory than Docker's default 64 MB, and runs an init process that passes signals on and cleans up the browsers' processes.

Checked on Debian 13 with Docker Engine: the whole suite in all three engines, `--repeat-each=3 --workers=4`, passed 27 of 27 in 2.8 minutes; Ctrl+C stops a run within a second, with the interrupted tests reported and no root-owned files left; a failing run ends with exit code 1. Docker Desktop on macOS and on Windows with WSL 2 should behave the same, but had not been tried when this was written. A later check on macOS 27.2.1 on Apple Silicon, with Docker Desktop 4.103, passed; Windows remains untried.

Trade-off: the image is 2.6 GB, so the first run waits for the download. Upgrading Playwright now means changing two places, `package.json` and the image tag.

## 26. GitHub Actions

**Status:** accepted

The workflow in `.github/workflows/ci.yml` runs on every push to `main`, on every pull request and on demand. Its first job runs the static checks of `npm run verify` as separate steps, so the run page says at a glance whether the lint, the formatting or the types failed.

The workflow may only read the repository, and the checkout does not leave the token in the Git configuration, because no step needs to write anything back. A newer push to the same branch or pull request cancels the run in progress, whose result would be out of date anyway. Each job has a time limit sized for its work instead of GitHub's six hours, so a hung step fails within minutes.

Only GitHub's own actions are used, at their current major versions: readable, and updated by their maintainer within the major version. An action from anyone else would be pinned to a commit SHA, the only reference that cannot be moved. The jobs run on `ubuntu-24.04` rather than `ubuntu-latest`, which now points to 26.04 and moves on without notice. Node comes from `.nvmrc` (decision 12), which names only the major version, so the runner takes the 26.x release it already has instead of downloading the newest. setup-node keeps npm's download cache between runs.

The second job runs the tests, split into two shards that run at the same time on separate machines. Each shard starts its own Rolnopol with `npm run app:up`, installs the browsers with `npx playwright install --with-deps` and runs its share with `npm test -- --shard=N/2`. These are the commands a developer types, run on a clean machine, so every push also proves that Node and Docker are all the suite needs. Each shard tests its own application, so the shards share no data and no queue of money writes (decision 11). Two shards are plenty for nine tests; more is one number in the matrix.

The tests run on the runner itself, not in the container of decision 25, so that the pipeline checks the route most readers will take. Both are Ubuntu 24.04. The browsers are not cached: Playwright's documentation advises against it, because restoring them takes about as long as downloading them, and their system libraries have to be installed either way.

Those libraries come from Ubuntu's package mirror, and apt upgrades some packages the runner already has along with them, such as the compiler's runtime libraries. Installing the browsers normally takes one to two and a half minutes. Once the mirror served about 70 KB/s, and the step was still downloading after fifteen. The step therefore has a limit of its own, eight minutes, so a slow mirror fails the shard at that step instead of holding it until the job's limit. Running the failed jobs again, `gh run rerun <run-id> --failed`, is the remedy.

In CI the suite runs in all three engines. Decision 16 leaves Firefox and WebKit out by default to keep a developer's run short; the pipeline keeps nobody waiting, and it is the one place where every change meets every engine. The registration test is expected to fail in WebKit there, as on any Linux machine (decision 22). WebKit's tests still run one at a time (decision 16): these machines have no GPU, so the crash may never show up there, but the limit costs little and keeps the cross-browser check from failing at random.

As configured from the start, CI retries a failed test once and refuses a forgotten `test.only`. A shard writes a blob report instead of the HTML report, and the `github` reporter marks each failure on the run's summary page. When a step fails, the shard also uploads the application's log.

The third job builds the reports. It runs even when tests failed, since that is when the reports matter most. It merges the shards' blob reports into one Playwright HTML report, and collects their Allure results in one folder to build one Allure report: Allure keeps every result in a file of its own under a random name, and the one file both shards write, the description of the environment, is the same in both. Both reports are uploaded as artifacts of the run and kept as long as the repository keeps artifacts, 90 days by default; a shard's raw results are kept for a day.

The first run took three and a half minutes from push to reports. A shard took about two and a half: half a minute to start Rolnopol, a minute to install the browsers and their libraries, and 30 to 48 seconds for its tests. The static checks took 25 seconds and the reports another 25.

Not done: the Allure report keeps no history between runs (decision 24). Trends and flaky tests across runs need the previous report kept somewhere, such as GitHub Pages. The reports are not published as a website either, so reading one means downloading it from the run.

Trade-off: GitHub's macOS and Windows runners cannot run Rolnopol's Linux image, so the pipeline checks Linux only. The containerised run of decision 25 is not part of the pipeline; it is checked by hand.
