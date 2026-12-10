# Recipe App

A personal iPhone app (Expo / React Native) that plans meals around the macro targets in **Fuelin**.
It reads your Fuelin week, suggests recipes that fit a chosen day, builds a shopping list, and has a
chat "coach" that can read your Fuelin plan.

## What it does

| Tab | What you can do |
| --- | --- |
| **This week** | See what's still to eat until Sunday, the week so far (calories, protein, carbs, fat), and each day's target vs actual calories coloured green / amber / red. Refreshes from Fuelin when you open the tab, come back to the app, or pull down. |
| **My foods** | Foods to include and avoid (or import your avoid list from Fuelin), the dinner styles you fancy, and how spicy you like it. |
| **Recipes** | Pick a day, see what's still to eat that day, and get a breakfast, lunch, snack and a choice of 3 dinners that fit it. Add recipes to your week with the servings you want. |
| **Shopping** | Your week's meals by day, and one merged shopping list grouped by aisle, with tick boxes. |
| **Coach** | Chat with a nutrition coach (Claude) that reads your Fuelin plan. It can only read Fuelin, never change it. |

## How it fits together

- The **app** talks to Fuelin directly (sign-in and read-only data).
- Recipe ideas and the coach run in two **Firebase Cloud Functions** (`suggestRecipes`, `askCoach`), which call Claude. The Anthropic key lives only in Firebase, never in the app.
- Your food choices, week plan, shopping ticks and saved recipes are kept **on the phone**.

More detail: [architecture.md](architecture.md) and the diagrams in [architecture_diagram.md](architecture_diagram.md). Product requirements: [prd.md](prd.md). Tests: [testing.md](testing.md).

## Getting started

```bash
npm install                 # app packages
npm install --prefix functions   # Cloud Function packages (needed for the tests too)
npm run prepare             # turns on the git hooks that run the tests
npx expo start -c           # start the app, then scan the QR code with Expo Go
```

## Everyday commands

| Command | What it does |
| --- | --- |
| `npx expo start -c` | Start the app with a clean cache. Press `r` to reload the phone. |
| `npm test` | Run every test (unit, functional and Cloud Function). |
| `npm run test:unit` | Only the unit tests. |
| `npm run test:functional` | Only the screen-by-screen functional tests. |
| `npm run test:regression` | The full regression pack: lint, then every test with a coverage report. Run this before a release. |
| `npx expo lint` | Check the code style. |
| `firebase deploy --only functions:suggestRecipes` | Deploy the recipe function (likewise `functions:askCoach`). |

Tests run automatically before every commit and push (git hooks) and on GitHub for every push.

## Project layout

```
App.js                  tab bar and colours for the whole app
src/screens/            the five tabs
src/components/ui.js    shared buttons, cards, pills, labels and the − / + control
src/theme.js            colours, spacing and text sizes
src/services/           talking to Fuelin, Firebase and phone storage
src/utils/              pure maths (macros, calories, shopping list); easy to test
functions/index.js      the Cloud Functions: suggestRecipes and askCoach
tests/functional/       whole-screen tests that act like a user
steps/                  the step-by-step change instructions the app was built from
docs/oauth/index.html   the small web page that hands the Fuelin sign-in back to the app
```
