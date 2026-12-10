# Architecture

## Overview

Recipe App is an Expo (SDK 58) React Native app with two Firebase Cloud Functions behind it.
The app reads nutrition data from Fuelin (read-only), keeps the user's own planning data on the phone,
and asks Claude (via the Cloud Functions) for recipes and coaching.

More pictures (app layers, sign-in, recipes, coach, storage, tests): [architecture_diagram.md](architecture_diagram.md).

## High-level diagram

```mermaid
flowchart TD
  A[React Native app<br/>Expo SDK 58] -->|OAuth + MCP, read-only| B[Fuelin]
  A -->|anonymous sign-in| C[Firebase Auth]
  A -->|callable| D[suggestRecipes<br/>europe-west2]
  A -->|callable + Fuelin token| E[askCoach<br/>europe-west2]
  D --> F[Anthropic API<br/>structured output]
  E --> G[Anthropic API<br/>MCP connector]
  G -->|read-only tools| B
  A --> H[On the phone<br/>SecureStore + AsyncStorage]
```

## Frontend

### Entry and navigation

- [App.js](App.js): bottom tab navigator with five tabs (This week, My foods, Recipes, Shopping, Coach), the shared navigation theme, header style and emoji tab icons. Tab labels ignore the phone's text-size setting so they always fit.

### Look and feel

- [src/theme.js](src/theme.js): the one place for colours (including a colour per macro), spacing, corner radii and text styles.
- [src/components/ui.js](src/components/ui.js): shared pieces every screen uses: `AppButton`, `Card`, `Tag`, `MacroPills`, `Stepper`.

### Screens

| Screen | Responsibilities |
| --- | --- |
| [WeekScreen](src/screens/WeekScreen.js) | Fuelin sign-in / sign-out. Still to eat until Sunday, "Week so far" bars (calories + macros), a card per day with target vs actual calories coloured green / amber / red. Re-reads Fuelin when the tab is focused, when the app returns to the foreground, and on pull-to-refresh. |
| [FoodsScreen](src/screens/FoodsScreen.js) | Foods to include / avoid (chips), import avoid list from Fuelin, dinner styles (multi-select), spice level (single choice). |
| [RecipesScreen](src/screens/RecipesScreen.js) | Day picker, "Still to eat that day" card, asks `suggestRecipes` for one day (breakfast, lunch, snack + 3 dinners), recipe cards with servings stepper and "Add to my week". Recipes are saved per day on the phone. |
| [ShoppingScreen](src/screens/ShoppingScreen.js) | The week's meals (by day, with meal labels, removable), merged shopping list by aisle with persistent ticks, "Clear ticks", "Start a new week". |
| [CoachScreen](src/screens/CoachScreen.js) | Chat with the coach. Starter questions, chat bubbles, spinner while waiting. Errors are shown but never sent back to the coach. |

### Services (talking to the outside world)

| File | Responsibilities |
| --- | --- |
| [fuelinAuth.js](src/services/fuelinAuth.js) | Fuelin OAuth (PKCE) with dynamic client registration, an https bounce page, state check, token storage in SecureStore and automatic refresh. |
| [fuelin.js](src/services/fuelin.js) | Minimal MCP client (JSON-RPC over HTTPS, JSON or SSE replies, session id). Used for read-only tools only. |
| [macros.js](src/services/macros.js) | Reads Fuelin's `get_week_summary` and turns it into the week view model. |
| [preferences.js](src/services/preferences.js) | Food include / avoid lists, dinner styles and spice level on the phone; imports Fuelin's avoid and intolerance lists. Older saved data gets the new defaults. |
| [plan.js](src/services/plan.js) | The week plan on the phone: `{ recipe, servings, day }` entries, one per recipe per day. |
| [firebase.js](src/services/firebase.js) | Firebase app and Auth set-up (sign-in remembered on the phone). |
| [recipes.js](src/services/recipes.js) | Calls `suggestRecipes`, signing in anonymously first if needed. |
| [coach.js](src/services/coach.js) | Calls `askCoach` with the Fuelin token, chat and food lists. |

### Utilities (pure, no network or storage)

- [src/utils/macros.js](src/utils/macros.js): `kcal` (4/4/9), `todayISO`, `summariseWeek` (eaten, goals, still to eat from today), `dayLeft`, `dayLabel`, `dayCalories` (target vs actual and the green / amber / red status).
- [src/utils/shoppingList.js](src/utils/shoppingList.js): scales recipes by servings, merges the same item + unit, groups by aisle.

## Backend: Cloud Functions ([functions/index.js](functions/index.js))

Both are Firebase v2 callable functions in `europe-west2`, 300 s timeout, 512 MiB, using the `ANTHROPIC_API_KEY` secret. Both reject callers that aren't signed in to Firebase.

### suggestRecipes

Request (`request.data`):

| Field | Meaning |
| --- | --- |
| `stillToEat` | `{ protein, carb, fat }` grams still to eat |
| `day`, `carbLevel` | When `day` is set (e.g. "Monday 14 Dec"), plan that one day. Otherwise the older "N recipes for the rest of the week" mode. |
| `dinnerOptions` | How many dinners to choose between (clamped 1–4; the app sends 3) |
| `cuisines`, `spice` | Dinner styles and spice level (`none`, `mild`, `medium`, `hot`) |
| `include`, `exclude`, `dietaryPreference` | Food preferences |
| `daysAhead`, `count` | Used only in the older week mode |

Response: `{ recipes: Recipe[] }`, validated by a Zod schema through Claude structured output. A recipe has `name`, `meal`, `cuisine`, `servings`, `minutes`, `ingredients[]` (`item`, `quantity`, `unit`, `aisle`), `steps[]` and `macrosPerServing`.

### askCoach

Request: `{ fuelinToken, chat: [{ role, text }], include, exclude }`. Response: `{ reply }`.

- Claude reaches Fuelin itself through Anthropic's MCP connector, using the token sent with that one question. The token is never stored.
- Only read-only Fuelin tools are enabled (`FUELIN_READ_TOOLS`); every tool that changes Fuelin is switched off.
- Only the last 20 chat messages are sent. Long turns that pause are resumed (up to 4 rounds).

## Data on the phone

| Store | Key | Contents |
| --- | --- | --- |
| SecureStore | `fuelin_client` | Fuelin client id and the redirect it was registered for |
| SecureStore | `fuelin_tokens` | Fuelin access / refresh tokens |
| AsyncStorage | `food_prefs` | `{ include, exclude, cuisines, spice, dietaryPreference }` |
| AsyncStorage | `week_plan` | `[{ recipe, servings, day }]` |
| AsyncStorage | `recipes_by_day` | `{ 'YYYY-MM-DD': Recipe[] }` for the current Fuelin week |
| AsyncStorage | `shopping_ticks` | `{ itemKey: true }` |
| AsyncStorage | (Firebase) | Firebase anonymous sign-in |

## Sign-in flows

**Fuelin (OAuth with PKCE)**

1. The app registers itself with Fuelin once (no secret) and remembers the client id.
2. It opens Fuelin's login page. Fuelin only accepts https return addresses, so it returns to [docs/oauth/index.html](docs/oauth/index.html) (GitHub Pages), which forwards the answer into the app.
3. The app checks the `state` matches, exchanges the code for tokens and stores them. Expired tokens are refreshed automatically.

**Firebase**: before calling a function, the app signs in anonymously if it isn't already.

## Calories and colours

Fuelin gives macro goals but no calorie goal, so calories are worked out from macros (4 kcal/g protein and carbs, 9 kcal/g fat). For each day, `dayCalories` compares actual with target: within 10% is green, 10–25% amber, over 25% red, in either direction. Future days and days with nothing logged have no colour. Today is coloured against the full day's target and labelled "so far".

## Error handling

- Services throw errors with plain-English messages (for example "Fuelin sign-in expired. Sign in again.").
- Screens catch them and show them on screen. Nothing crashes the app.
- The coach never sends an error message back to Claude as part of the chat.

## Testing

Three Jest projects: **unit** (next to the code), **functional** (whole screens, in `tests/functional/`), **functions** (Cloud Functions in Node with Anthropic mocked). `npm run test:regression` runs lint plus all of them with coverage. Git hooks run the tests before every commit and push, and GitHub Actions runs the regression pack on every push. Details: [testing.md](testing.md).

## Build and deploy

- **App**: `npx expo start -c` and Expo Go. [metro.config.js](metro.config.js) loads `.cjs` files and switches off package exports for Firebase only, so Firebase Auth registers correctly on phones with React Native 0.88.
- **Functions**: Firebase project `recipe-app-a57cd`. Deploy one at a time with `firebase deploy --only functions:suggestRecipes` or `functions:askCoach`. The secret is set once with `firebase functions:secrets:set ANTHROPIC_API_KEY`.

## Key design decisions

- LLM access only on the server, so the API key never ships in the app.
- Fuelin is read-only, with one exception: the app logs food (`log_food`) and takes back its last log (`undo_last_log`) only after Claire taps "Yes, log it" or "Undo". No other write tool is used, and the coach has every write tool switched off.
- Planning data lives on the phone: simple, fast, private, no account needed.
- Maths lives in pure functions in `src/utils` so it's easy to test.

## Engineering handoff

### Local start-up

1. `npm install`
2. `npm install --prefix functions`
3. `npm run prepare` (turns on the git hooks)
4. `npm run test:regression`
5. `npx expo start -c`

### Troubleshooting

**"Component auth has not been registered yet" on the phone.** Check [metro.config.js](metro.config.js) still contains the Firebase `resolveRequest` rule and `cjs` in `sourceExts`, then `npx expo start -c` and rescan.

**Phone shows an old version.** Only one Expo server should run. Ctrl+C every Expo terminal, `npx kill-port 8081 8082`, `npx expo start -c`, fully close Expo Go and rescan.

**suggestRecipes or askCoach: 401 invalid x-api-key.** `firebase functions:secrets:set ANTHROPIC_API_KEY`, redeploy the function, then check `firebase functions:log --only suggestRecipes`.

**Recipes: unauthenticated.** Check [recipes.js](src/services/recipes.js) still signs in anonymously and [firebase.js](src/services/firebase.js) initialises Auth.

**Recipes don't follow the day, dinners or styles.** The function on Firebase is older than the app: `firebase deploy --only functions:suggestRecipes`.

**Coach says "Fuelin sign-in expired".** Sign out and in again on This week.

**Fuelin sign-in doesn't return to the app.** Check [docs/oauth/index.html](docs/oauth/index.html) is published, `REDIRECT_URI` in [fuelinAuth.js](src/services/fuelinAuth.js) matches the GitHub Pages URL, and the scheme in [app.json](app.json) is `reciperapp`.

**Tests fail.** Run `npm test` for the full output. Make sure `functions/node_modules` exists (`npm install --prefix functions`).
