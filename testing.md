# Testing

How Recipe App is tested, how to run the tests, and what each suite protects.

## At a glance

| Layer | Where | Runs in | Tests | What it proves |
| --- | --- | --- | --- | --- |
| **Unit** | `src/**/*.test.js`, next to the code | Expo test environment | 93 | Each piece of maths, each service and each shared UI piece does its job on its own. |
| **Cloud Functions** | `functions/index.test.js` | Plain Node | 36 | `suggestRecipes` and `askCoach` build the right request for Claude, handle every kind of answer, and keep Fuelin read-only. |
| **Functional** | `tests/functional/*.test.js` | Expo test environment | 58 | Each tab works end to end the way Claire uses it: tap, type, read what's on screen, and what's saved on the phone. |
| **Regression pack** | all of the above + lint + coverage | | 187 | Nothing that used to work has broken. |

Total: 19 suites, 187 tests, all passing. Line coverage is about 98%.

## How to run

| Command | Runs |
| --- | --- |
| `npm test` | Every test (all three projects). |
| `npm run test:unit` | Unit and Cloud Function tests. |
| `npm run test:functional` | Functional (screen) tests. |
| `npm run test:coverage` | Every test, plus a coverage report in `coverage/`. |
| `npm run test:regression` | **The regression pack**: `expo lint`, then every test with coverage. Fails if lint has errors, any test fails, or coverage drops below the minimums. |
| `npx jest path/to/file.test.js` | One file. Add `-t "part of a test name"` for one test. |

The Cloud Function tests need the function's packages: run `npm install --prefix functions` once.

## When tests run automatically

| When | What runs | Set up in |
| --- | --- | --- |
| Before every commit | `npm test` | [.githooks/pre-commit](.githooks/pre-commit) |
| Before every push | `npm run test:regression` | [.githooks/pre-push](.githooks/pre-push) |
| Every push and pull request on GitHub | `npm run test:regression`, coverage report kept as an artifact | [.github/workflows/tests.yml](.github/workflows/tests.yml) |

A failure stops the commit or push. The hooks are switched on by `npm run prepare`.

## The regression pack

The regression pack is the whole automated suite run as one gate: **lint + unit + Cloud Function + functional tests, with coverage minimums**. Run it with `npm run test:regression` before any release, after any upgrade (for example a new Expo SDK), and whenever a step touches more than one screen.

It includes three kinds of protection:

1. **Behaviour tests** (unit, functional, Cloud Function): every feature in [prd.md](prd.md) has at least one test.
2. **Named regression tests**: [tests/functional/regression.test.js](tests/functional/regression.test.js) has one test for each problem fixed in the past, named after the step that fixed it, so it can never quietly come back:

   | Test | Protects the fix from |
   | --- | --- |
   | step 16: one serving says "serving", not "1 servings" | Step 16 |
   | step 16: Update my week replaces rather than adds twice | Step 16 |
   | step 18: recipes added before days existed still show and can be removed | Step 18 |
   | step 23: food choices saved before dinner styles existed load with defaults | Step 23 |
   | step 24: recipes saved before styles existed show without a style label | Step 24 |
   | step 25: carb level on its own line with a capital on This week | Step 25 |
   | step 27: today coloured against the whole day's target, "so far" | Step 27 |
   | step 28: Choose a day list shows a Today label and the carb level on its own line | Step 28 |
   | fix: when Fuelin fails to load, Refresh and Sign out are still there | This week could get stuck after an expired Fuelin sign-in |

3. **Coverage minimums** in [jest.config.js](jest.config.js): statements 90%, branches 85%, functions 85%, lines 90%. New code without tests pulls coverage down and fails the pack.

**Rule:** every bug fix adds a test to `regression.test.js` (or the matching unit file) that fails without the fix.

## How the tests are built

- **Test runner:** Jest 30 with the `jest-expo` preset, set up as three projects in [jest.config.js](jest.config.js).
- **Screens:** React Native Testing Library 14 (`await render(...)`, `await fireEvent.press(...)`, `findBy...` for things that appear later).
- **Phone storage:** AsyncStorage's in-memory stand-in, switched on for every app test in [jest.setup.js](jest.setup.js) and cleared between tests.
- **What's faked:** only the edges of the app, never the logic.
  - Functional tests fake Fuelin calls, Fuelin sign-in, the recipe function and the coach. Everything else is real: maths, plan, preferences, UI pieces and storage.
  - Unit tests of a service fake what that service talks to: `fetch`, SecureStore, the Expo auth modules, Firebase.
  - Cloud Function tests fake the Anthropic client and call each function with `.run({ data, auth })`, so nothing is deployed and nothing is charged.
- **Dates:** test data is built from today's date ([tests/functional/fixtures.js](tests/functional/fixtures.js)), so "today", past and future days always line up whenever the tests run.
- **No network, no real timers:** tests are fast (about 5 seconds for everything) and not flaky.

## What each suite covers

### Unit: maths ([src/utils](src/utils))

| File | Tests | Covers |
| --- | --- | --- |
| `macros.test.js` | 16 | `summariseWeek` totals and still-to-eat (today onwards, never below 0, empty or odd Fuelin data); `kcal` 4/4/9; `todayISO`; `dayLeft`; `dayLabel` (incl. month and year ends); `dayCalories` green / amber / red boundaries (10%, exactly 25%, just over), over and under, past / today / future, no target, nothing logged. |
| `shoppingList.test.js` | 9 | Scaling by servings, merging the same item + unit (ignoring case and spaces), different units kept apart, aisle grouping and Other, rounding, stable tick keys, input left unchanged. |

### Unit: services ([src/services](src/services))

| File | Tests | Covers |
| --- | --- | --- |
| `fuelinAuth.test.js` | 14 | Token read, fresh and stale (refresh keeps the old refresh token); sign-out; full sign-in with PKCE and state check; app registration reused or redone; registration failure; browser closed; Fuelin errors; state mismatch. |
| `fuelin.test.js` | 10 | MCP handshake once; session id reused; JSON and event-stream replies; text joining; JSON-RPC and HTTP errors; 401 "sign-in expired" and reconnect; not signed in. |
| `plan.test.js` | 7 | Empty plan; add; same recipe + day replaced; same recipe on two days kept; legacy items with no day. |
| `recipes.test.js` | 7 | Region and timeout; anonymous sign-in only when needed; week mode (5 recipes) vs day mode (3 + dinners); returns the recipes. |
| `preferences.test.js` | 5 | Defaults; save and load; old saved data gets the new defaults; Fuelin import without duplicates; Fuelin error. |
| `coach.test.js` | 5 | Region and timeout; anonymous sign-in; Fuelin token required; payload; reply. |
| `macros.test.js` | 3 | Reads `get_week_summary` and summarises it; errors with and without Fuelin's message. |
| `firebase.test.js` | 3 | Right Firebase project; sign-in remembered on phones; browser sign-in on web. |

### Unit: shared UI ([src/components/ui.test.js](src/components/ui.test.js), 14 tests)

`AppButton` (press, disabled, busy spinner, accessibility role, unknown variant), `Card`, `Tag`, `MacroPills` (with, without and 0 kcal), `Stepper` (+ / −, default and custom minimum).

### Cloud Functions ([functions/index.test.js](functions/index.test.js), 36 tests)

- **suggestRecipes:** refuses callers who aren't signed in; uses the secret and model; week mode vs one-day mode prompts; exact recipe counts; dinner count kept between 1 and 4; carb level; spice wording for every level and the default; dinner styles or "any style"; foods to use and avoid; refusals and badly shaped answers give a friendly "try again".
- **askCoach:** sign-in, Fuelin token and question required; reply joining; Fuelin connected with the token for that question only; **safety: only read-only Fuelin tools enabled, all 7 write tools checked to be off**; instructions include today and food choices; last 20 messages only; pause and continue, giving up after 4 pauses; refusal; expired Fuelin sign-in; empty-reply fallback.

### Functional: whole screens ([tests/functional](tests/functional))

| File | Tests | User journeys |
| --- | --- | --- |
| `week.test.js` | 10 | Connect card and sign-in; still to eat; Calories bar; day cards (name, Today, carb level); past days coloured and "Nothing logged"; today "so far"; future targets; "Updated from Fuelin at"; Refresh; Sign out; error shown. |
| `foods.test.js` | 11 | Empty start; add include and avoid chips; duplicates ignored; Add disabled until typing; remove by tapping; saved across reopen; Fuelin import and its error; dinner styles on / off; spice level; old saved choices. |
| `recipes.test.js` | 13 | Sign-in prompt; starts on today; day dropdown with Today and carb levels; request contents (day, carb level, what's left, styles, spice, 3 dinners); meal order with "choose one of 3"; labels and pills; show / hide recipe; servings wording; Add to my week; Update my week; each day keeps its recipes; saved across reopen; error. |
| `shopping.test.js` | 7 | Empty state; meals by day; merged and scaled list by aisle; ticks, counter and saved ticks; Clear ticks; remove one day's copy; Start a new week. |
| `coach.test.js` | 6 | Welcome card; starter questions; typed question with the chat so far; send off until typing; error handling (shown, question restored, never sent to the coach); new chat. |
| `app.test.js` | 2 | All five tabs in order, each opening its own screen (real navigation). |
| `regression.test.js` | 9 | See [The regression pack](#the-regression-pack). |

## What is not automated (check on the phone)

These need a real phone, real accounts or a human eye, so they stay as manual checks in each step file:

- Signing in to the real Fuelin, and real Claude answers (quality and timing).
- How things look: colours, spacing, and text fitting at Claire's large text size.
- Switching to the Fuelin app and back (the app-returns-to-foreground refresh is wired up, but only the phone shows it really happens).
- Deployed Cloud Functions matching the app version.

## Known issues found while writing the tests

1. **Fixed: This week could get stuck after a failed load** ([src/screens/WeekScreen.js](src/screens/WeekScreen.js)). Refresh and Sign out used to show only once the week had loaded, so an expired Fuelin sign-in couldn't be fixed in the app. They now show whenever signed in, and signing out clears the old error. Protected by the "fix:" test in `regression.test.js`.
2. **Open: suggestRecipes and null lists** ([functions/index.js](functions/index.js)). If a caller sent `include`, `exclude` or `cuisines` as `null` instead of leaving them out, the function would fail with a generic error. The app always sends lists, so this can't happen today.

## Adding tests

- **New maths or logic:** put it in `src/utils` as a pure function, and add unit tests in the matching `.test.js` next to it.
- **New or changed service:** unit-test it with its outside world faked (see `fuelin.test.js` for `fetch`, `recipes.test.js` for Firebase).
- **New or changed screen behaviour:** add a functional test in `tests/functional/` that does what Claire would do, and checks what she'd see and what's saved.
- **Cloud Function change:** add to `functions/index.test.js`, checking the request sent to Claude and how each kind of answer is handled.
- **Bug fix:** add a named test to `tests/functional/regression.test.js` (or the unit file) that fails without the fix.
- Name every test after the behaviour, in plain English, and run `npm run test:regression` before committing.
