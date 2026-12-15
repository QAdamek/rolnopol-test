# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this project is

A Playwright + TypeScript test automation framework for [Rolnopol](https://github.com/jaktestowac/rolnopol), a farm-management demo application built for practising test automation.

The repository is a recruitment assignment for a Senior Automation Tester role, built with AI assistance as the assignment requires. Reviewers will read it closely. They judge the architecture, the code quality and the reasoning behind each decision at least as much as the tests themselves.

The scope is deliberately small: a framework that could grow, and exactly five tests (two UI, two API, one frontend test on a mocked API). Depth over breadth. Do not add tests, layers or tools beyond the plan without asking.

## Working with Adam

- Talk to Adam in Polish. Everything written to the repository is in English: code, comments, test titles, commit messages and docs.
- Adam uses Playwright and TypeScript daily. Skip the basics, but explain the reasoning behind non-obvious choices: he has to defend every decision in a technical interview.
- When Adam needs to run something himself, give the exact command, ready to copy.
- Work one stage at a time, following `.private/PLAN.md`. At the end of a stage run the checks, summarise what changed and how to try it, then stop and wait for his go-ahead. Never start the next stage on your own.
- Commit as you go, in small logical steps (see "Commits"). Changes requested in review become follow-up commits.
- Record every decision a reviewer might question in `docs/DECISIONS.md`, in the same commit as the change it explains.
- When something is ambiguous, ask. Rolnopol contains intentional bugs: when a test exposes one, stop and report it instead of weakening the assertion until the test passes.

## Private working notes

`.private/` is git-ignored. It holds the assignment brief (`TASK.md`), the stage plan (`PLAN.md`) and reconnaissance notes about the application (`APP_NOTES.md`). Read all three at the start of every session, and keep `PLAN.md` and `APP_NOTES.md` up to date as you learn things.

Never commit anything from `.private/`, and never copy the brief into the repository.

## Writing for humans

The assignment explicitly requires that everything a reviewer reads is pleasant for a human to read. This applies to the README, docs, test titles, step names, assertion messages, error messages, comments and commit messages. Write as a thoughtful engineer would write for a colleague.

- A test title states the behaviour as a plain sentence: `a transfer moves money from the sender to the recipient`, not `TC-12 transfer POST 200`.
- `test.step` names read as a scenario a product owner could follow.
- Give an assertion a message whenever the default failure output would not explain the business meaning: `expect(balance, 'sender balance after the transfer').toBe(900)`.
- An error thrown by framework code says what happened, what was expected and where to look next. API failures include the method, URL, status and response body.
- Comments explain why, never what. No commented-out code, no banner comments, no TODO without context.
- Docs contain no filler: no marketing adjectives, no emoji headings, no sentence whose only job is to announce the next one. Short paragraphs, concrete statements, commands that work when pasted.

## Architecture

Target layout. Create a folder only when the first file for it exists.

```
playwright.config.ts     projects, reporters, timeouts; reads the typed config only
allurerc.mjs             Allure report settings: name, grouping, a server for this machine only
.github/workflows/ci.yml the pipeline: static checks, tests in shards, one merged report of each kind
docker-compose.yml       Rolnopol under test (pinned image) and an optional test runner
.env.docker              named environment of the containerised run: the application's address
scripts/
  run-playwright.mjs     behind npm test: turns the options of a run into environment variables
  test-in-docker.sh      entry point of the test container: installs packages, runs as the folder's owner
src/
  config/                environment loading and validation, the single source of truth
  api/                   typed API clients per domain, plus response schemas
  pages/                 page objects and shared UI components
  fixtures/              Playwright fixtures that wire clients, pages and data together
  data/                  test data factories
  mocks/                 route handlers and payload builders for mocked UI tests
  allure-results.ts      empties the previous run's Allure results before a run
  global-setup.ts        checks the application's version and state before any test runs
tests/
  api/
  ui/
  ui-mocked/
docs/
  DECISIONS.md           decision log
  DEFECTS.md             defects found in the application under test
```

Rules that keep the layers separate:

- **Specs** import `test` and `expect` from `src/fixtures` and nothing else from the framework except data factories. A spec never creates a page object or an API client itself, never reads `process.env`, and contains no selectors and no URLs.
- **Page objects** expose locators and user-level actions. They do not assert, generate data or call the API. A small `expectLoaded()` guard is the only accepted exception.
- **API clients** are thin, typed wrappers over Playwright's `APIRequestContext`. They return typed results and do not assert. Setup helpers that must succeed throw a descriptive error when they do not.
- **Fixtures** are the only place that owns lifecycle: they create the data, hand it to the test and dispose of what they opened afterwards.
- **Config** is the only module that reads `process.env`. It validates the values at startup and fails fast with a message that lists what is missing or malformed. The test runner script passes command-line options on as environment variables and never interprets them.
- **Mocks** are typed against the same schemas as the API layer, so a mocked payload cannot drift away from the real contract unnoticed.

## Code conventions

- TypeScript in `strict` mode. No `any`, no non-null assertions, no `@ts-ignore`.
- Locators, in order of preference: role, label and text locators; `getByTestId` where the application provides a `data-testid`; CSS as a last resort, and only inside a page object.
- Web-first assertions only. No `waitForTimeout`, no manual sleeps, no `networkidle`, no `force: true` without a comment that explains why it is needed.
- Anything that depends on the backend's timing is polled, never waited for: a web-first assertion, or `expect.poll` with a 100 ms interval outside the page. Both are capped by `MAX_BACKEND_POLL_TIME_MS` from the config (20 s by default), which also caps every API request. No fixed pauses anywhere, fixtures and helpers included.
- Every promise is awaited. The linter enforces this.
- No `test.only`. No `test.skip` or `test.fixme` without a reason in the annotation.
- Use what Playwright already provides before adding a dependency. Pin exact versions, commit the lockfile, and justify each new dependency in `docs/DECISIONS.md`.
- npm scripts must work on Linux and macOS, and should work on Windows. Avoid shell-specific syntax in `package.json`; put anything non-trivial into a Node script.

## Test design

- Each test owns its data. It creates a fresh user, and whatever else it needs, through the API. Users are not deleted on teardown, because the application hands a deleted user's ID and money to the next registration (`docs/DECISIONS.md`, decision 5). No test depends on another test, on execution order, or on a demo account being untouched.
- Tests run fully in parallel. Nothing in a test or a fixture may call the global database reset endpoint.
- UI tests arrange state through the API and use the browser only for the behaviour under test. A test goes through the login form only when logging in is the behaviour under test.
- One behaviour per test, with arrange, act and assert visible as `test.step` blocks.
- Tags: `@ui`, `@api`, `@mocked`, `@smoke`.
- A test is finished when it passes `--repeat-each=5 --workers=4` locally.

## Commits

- Conventional Commits: `feat:`, `test:`, `fix:`, `refactor:`, `docs:`, `chore:`, `ci:`. Imperative mood. Add a body when the subject does not explain the reason.
- One logical change per commit. The history should read as the story of how the framework was built.
- Work on `main`. Never push, force-push, amend or rebase without asking.

## Commands

Keep this list in sync with `package.json`. Until a script exists, it is only a planned name.

| Command                                                       | Purpose                                   |
| ------------------------------------------------------------- | ----------------------------------------- |
| `npm run app:up` / `npm run app:down`                         | start and stop Rolnopol in Docker         |
| `npm run app:logs`                                            | follow the application's log              |
| `npm test`                                                    | run the whole suite                       |
| `npm test -- --port <n>` / `--base-url <url>`                 | point one run at another instance         |
| `npm test -- --max-backend-poll-time <ms>`                    | give the backend longer, for one run      |
| `npm run test:api` / `test:ui` / `test:mocked`                | run one group                             |
| `npm run test:docker`                                         | run the suite in the Playwright container |
| `npm run lint` / `npm run format:check` / `npm run typecheck` | static checks                             |
| `npm run lint:fix` / `npm run format`                         | fix what can be fixed automatically       |
| `npm run verify`                                              | all static checks in one go               |
| `npm run report` / `npm run report:allure`                    | open the HTML or the Allure report        |

Before you call any change done, run `npm run verify` and the tests it affects.

## The application under test

Verified facts and open questions are in `.private/APP_NOTES.md`. The ones that shape the framework most:

- Rolnopol runs in Docker from a pinned, amd64-only image (`docs/DECISIONS.md`, decision 2) and keeps its data in JSON files inside the container. It listens on port 3000 inside the container; the host port is configurable (`APP_PORT`, default 3000), because 3000 is often taken on a developer machine.
- The address, the port and `MAX_BACKEND_POLL_TIME_MS` can be overridden for a single test run from the command line, not only through environment variables.
- The API rate limiter allows 100 requests per 30 seconds per IP, which a parallel run exceeds quickly. The framework must deal with this on purpose, not by lowering the worker count.
- Writes to users and money take one to four seconds; reads are instant and already see the last write. Every write to money, for every user, waits in one queue in the application, so under parallel load a single write can take over ten seconds. See decision 11 for how the suite waits.
- The server keeps one active token per user: a new login revokes the previous token. Within a test, the API client and the browser share one token, and nothing logs the same user in twice unless that is the behaviour under test.
- Deleting a user frees its ID, and the next registration inherits the deleted user's financial account. That is why tests never delete users (decision 5).
- `POST /api/debug/database/restore-base` resets every user's data at once. It belongs in global setup at most.
- Feature flags and the Chaos Engine can change the application's behaviour at runtime. Global setup should confirm the state the suite expects.

## Do not

- Copy code or tests from the Rolnopol repository. Reading its source to understand behaviour is fine.
- Modify the application under test.
- Put real credentials or secrets anywhere. Everything here is local demo data.
