# Product Requirements Document (PRD)

## Product

Recipe App is a personal, mobile-first Expo app that helps Claire, an endurance athlete, eat to her Fuelin macro targets: see where she is this week, get recipes that fit a chosen day, turn them into a shopping list, and ask a nutrition coach about her plan.

## Problem statement

Fuelin sets daily macro targets but doesn't plan meals or shopping. Claire needs one place to:

- See what's left to eat this week and how each day went.
- Keep her food likes, dislikes, dinner styles and spice level.
- Get recipes sized to a specific day's targets.
- Turn chosen recipes into one shopping list.
- Ask questions about her plan in plain English.

## Goals

- Show weekly and daily macro and calorie progress against Fuelin targets, kept up to date.
- Suggest recipes for one chosen day that respect her foods, styles and spice level.
- Offer a choice of dinners each day.
- Build one merged, aisle-grouped shopping list from the week's plan.
- Provide a read-only nutrition coach.

## Non-goals

- Multiple users or accounts in the app.
- Writing anything back to Fuelin (logging food, changing settings).
- Pantry or inventory management, social sharing, payments.

## Primary user

Claire: a single user on iPhone (Expo Go), using a large text size.

## User stories

- I can sign in to Fuelin so the app can read my data, and sign out.
- I can see what I still need to eat from today to Sunday, and the week so far.
- I can see each day's target vs actual calories, coloured green, amber or red, and today updates as I log food.
- I can keep foods to include and avoid, and import my avoid list from Fuelin.
- I can choose the dinner styles I fancy and how spicy I like food.
- I can pick a day and get a breakfast, lunch, snack and 3 dinners to choose from that fit it.
- I can add recipes to my week with the servings I want, and change servings later.
- I can see my week's meals by day and one merged shopping list, and tick items off.
- I can ask a coach about my plan and get short, phone-friendly answers.

## Functional requirements

### This week

- Sign in / sign out of Fuelin. If signed out, show a friendly card with a sign-in button.
- Read the week from Fuelin (read-only) and show:
  - still to eat from today to Sunday (kcal and macros);
  - week so far as bars: calories, protein, carbs, fat (eaten / goal);
  - a card per day: name, "Today" label, carb level on its own line, calories and macro mini-bars.
- Day calories (worked out from macros, 4/4/9): green within 10% of target, amber 10–25%, red over 25%, under or over. No colour for future days or days with nothing logged. Today is coloured against the full day's target and says "so far".
- Re-read Fuelin when the tab opens, when the app comes back to the foreground, and on pull-down; show when it last updated.

### My foods

- Add and remove foods to include and to avoid; duplicates (ignoring case) are ignored.
- Import Fuelin avoids and intolerances with no duplicates, and keep Fuelin's dietary preference.
- Dinner styles: pick any number from a fixed list (none means any style).
- Spice level: one of No heat, Mild (default), Medium, Hot.
- Everything is saved on the phone. Data saved by older versions loads with the new defaults.

### Recipes

- Day picker listing the Fuelin week's days with carb levels; starts on today (or the first day if today isn't in the week).
- "Still to eat that day" card.
- "Suggest recipes for this day" re-reads Fuelin, then asks `suggestRecipes` for one breakfast, lunch, snack and 3 dinners, using that day's remaining macros, carb level, foods, dinner styles and spice level.
- Show recipes in meal order with "Dinner: choose one of 3" above the dinners. Each card shows meal, style, time, servings, macros per serving, and expandable ingredients and method.
- Servings stepper ("1 serving" / "2 servings"). "Add to my week" saves the recipe for that day; changing servings afterwards offers "Update my week" (replaces, never duplicates).
- Each day's suggestions are saved on the phone, so switching days doesn't lose them. Only the current week is kept.

### Shopping

- Meals card: each planned recipe with its day, meal label and servings, sorted by day; remove one day's copy.
- Shopping list: scale by servings, merge the same item + unit across recipes, round to 0.1, group by aisle (fallback Other).
- Tick items (saved on the phone), "x of y ticked" counter, "Clear ticks", "Start a new week" (empties plan and ticks).

### Coach

- Starter questions and free-text questions.
- Sends the chat, Fuelin sign-in and food lists to `askCoach`. Reads Fuelin with read-only tools only.
- On error, show it, put the question back in the box, and don't send the error to the coach.
- "Start a new chat" clears the conversation.

## External integrations

- Fuelin OAuth and MCP (read-only tools).
- Firebase Auth (anonymous) and Cloud Functions (`suggestRecipes`, `askCoach`, europe-west2).
- Anthropic API (Claude), server-side only.

## Security and privacy

- The Anthropic API key exists only as a Firebase secret, never in the app.
- Fuelin tokens are stored in SecureStore. The coach uses the token for one question and never stores it.
- Fuelin write tools are never enabled.
- OAuth uses PKCE and a state check.
- Only the data the app needs is stored, and only on the phone.

## Performance

- Recipe suggestions (6 recipes) and coach answers can take 1–2 minutes; always show progress.
- Local actions (foods, plan, ticks) feel instant.

## Reliability

- Fuelin and Firebase errors show clear messages on screen; nothing crashes.
- Empty or partial Fuelin data is handled safely.
- The regression pack runs before every commit and push and on GitHub.

## Technical constraints

- Expo SDK 58, React Native 0.88, React 19, JavaScript.
- React Navigation bottom tabs (not Expo Router).
- Runs in Expo Go (no custom native code).

## Release checklist

### Product

- Core flow works on the phone: sign in, This week, My foods, Recipes for a day, add to week, Shopping, Coach.
- Text fits on Claire's phone at her large text size.

### Engineering

- `npm run test:regression` passes (lint, unit, functional, Cloud Function tests).
- GitHub Actions is green on main.
- Docs updated: README, architecture, PRD, testing.

### Backend

- `suggestRecipes` and `askCoach` are deployed in europe-west2 and match the app version.
- `ANTHROPIC_API_KEY` is set. Function logs show no auth or secret errors.

## Definition of done

A change is done when:

- It does what the step or requirement says, and is checked on the phone.
- New or changed code has clear comments and unit tests; user-visible behaviour has a functional test.
- A bug fix comes with a regression test that fails without the fix.
- `npm run test:regression` passes locally and in CI.
- Docs are updated if behaviour, data, architecture or setup changed.
- Backend changes are deployed.
