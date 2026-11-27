# Architecture

## Overview

Recipe App is an Expo React Native client with a Firebase Cloud Function backend for recipe generation. The app uses Fuelin for weekly nutrition context and profile preferences, and local device storage for user-managed planning data.

## High-Level Diagram

```mermaid
flowchart TD
  A[React Native App\nExpo SDK 57] --> B[Fuelin OAuth + MCP]
  A --> C[Firebase Auth\nAnonymous]
  A --> D[Firebase Callable Function\nsuggestRecipes europe-west2]
  D --> E[Anthropic API]
  A --> F[Local Storage\nSecureStore + AsyncStorage]
```

## Frontend Structure

### Entry and Navigation
- [App.js](App.js): bottom tab navigator with four screens.
- Tabs:
  - This week
  - My foods
  - Recipes
  - Shopping

### Screens
- [src/screens/WeekScreen.js](src/screens/WeekScreen.js)
  - Signs in/out of Fuelin.
  - Reads weekly macro summary and renders totals/day breakdown.
- [src/screens/FoodsScreen.js](src/screens/FoodsScreen.js)
  - CRUD for include/exclude food preferences.
  - Imports avoid/intolerance profile from Fuelin.
- [src/screens/RecipesScreen.js](src/screens/RecipesScreen.js)
  - Requests recipe suggestions via Firebase callable function.
  - Saves selected recipes + servings into weekly plan.
- [src/screens/ShoppingScreen.js](src/screens/ShoppingScreen.js)
  - Loads weekly plan.
  - Builds merged shopping list by aisle.
  - Persists checklist ticks.

### Services
- [src/services/fuelinAuth.js](src/services/fuelinAuth.js)
  - Fuelin OAuth with https redirect bounce page.
  - Stores tokens/client registration in SecureStore.
- [src/services/fuelin.js](src/services/fuelin.js)
  - MCP JSON-RPC client wrapper.
  - Session handling and read-only tool invocation.
- [src/services/macros.js](src/services/macros.js)
  - Fetches weekly summary and maps to view model.
- [src/services/preferences.js](src/services/preferences.js)
  - AsyncStorage persistence for include/exclude lists.
  - Imports Fuelin dietary profile avoids/intolerances.
- [src/services/firebase.js](src/services/firebase.js)
  - Firebase app and auth initialization.
- [src/services/recipes.js](src/services/recipes.js)
  - Callable function client in europe-west2.
- [src/services/plan.js](src/services/plan.js)
  - AsyncStorage persistence for weekly recipe plan.

### Utilities
- [src/utils/macros.js](src/utils/macros.js)
  - Pure macro calculations and weekly summarization.
- [src/utils/shoppingList.js](src/utils/shoppingList.js)
  - Scales/merges ingredients and groups by aisle.

## Backend Architecture

### Cloud Function
- [functions/index.js](functions/index.js)
- Callable function: suggestRecipes
- Region: europe-west2
- Runtime profile:
  - timeoutSeconds: 300
  - memory: 512MiB
- Auth requirement:
  - request.auth must exist
- Secret usage:
  - ANTHROPIC_API_KEY via Firebase Secret Manager

### Function Request Contract
Input shape:
- stillToEat: { protein, carb, fat }
- daysAhead: number
- include: string[]
- exclude: string[]
- dietaryPreference: string
- count: number

Output shape:
- { recipes: Recipe[] }

Recipe shape includes:
- name, meal, servings, minutes
- ingredients[] with aisle
- steps[]
- macrosPerServing

### Validation
- Zod schemas enforce output structure inside function before returning.

## Data and State

### On-Device Storage
- SecureStore keys:
  - fuelin_client
  - fuelin_tokens
- AsyncStorage keys:
  - food_prefs
  - week_plan
  - shopping_ticks

### In-Memory UI State
- Weekly summary and status labels.
- Foods include/exclude lists.
- Suggested recipes and expansion state.
- Plan list and shopping tick marks.

## Authentication Flows

### Fuelin OAuth
1. App creates return URL.
2. Uses https redirect page hosted via GitHub Pages.
3. Redirect page forwards code/state back to app deep link.
4. App validates state and exchanges code for tokens.
5. Token refresh occurs when needed.

### Firebase Auth
1. Recipes request checks auth.currentUser.
2. If missing, app signs in anonymously.
3. Callable function executes with authenticated context.

## Error Handling Strategy

- Service-level throw on network/auth failures.
- Screen-level try/catch updates status text for users.
- Explicit messaging for expired Fuelin sign-in and function failures.

## Testing Architecture

- Jest + jest-expo test runner.
- Focused unit tests for pure logic and service behavior.
- Git hooks:
  - pre-commit runs tests
  - pre-push runs tests
- GitHub Actions workflow runs tests on push and pull_request.

## Build and Deployment

### Mobile App
- Expo app started via npm scripts.
- Metro config includes Firebase compatibility fix:
  - .cjs support
  - package exports disabled

### Functions
- Firebase project: recipe-app-a57cd
- Deploy command:
  - firebase deploy --only functions

## Key Design Decisions

- Keep LLM access server-side only for security.
- Use read-only Fuelin calls for week/profile data.
- Keep planning and shopping state local-first for simplicity and speed.
- Use pure utility modules for core calculations to maximize testability.

## Engineering Handoff

### Local Startup

Run from project root:

1. npm install
2. cd functions && npm install && cd ..
3. npm run prepare
4. npm test
5. npx expo start --clear

Optional function deployment from project root:

1. firebase deploy --only functions

### Daily Working Checklist

1. Pull latest main.
2. Run npm install if package files changed.
3. Run npm test before committing.
4. Confirm pre-commit and pre-push hooks run successfully.
5. If app dependencies changed, restart Expo with clear cache.

### Troubleshooting Guide

#### Firebase Auth error on phone

Symptom:
- Component auth has not been registered yet

Checks:
1. Confirm [metro.config.js](metro.config.js) exists and has:
  - resolver sourceExts includes cjs
  - unstable_enablePackageExports set to false
2. Stop Expo and run npx expo start --clear.
3. Re-scan QR code.

#### suggestRecipes returns 401 invalid x-api-key

Symptom:
- Function logs show AuthenticationError 401 invalid x-api-key

Checks:
1. Reset secret in Firebase:
  - firebase functions:secrets:set ANTHROPIC_API_KEY
2. Redeploy function:
  - firebase deploy --only functions
3. Re-test from app and inspect logs:
  - firebase functions:log --only suggestRecipes

#### Recipes call fails with unauthenticated

Symptom:
- Callable function rejects request with unauthenticated

Checks:
1. Confirm [src/services/recipes.js](src/services/recipes.js) still signs in anonymously when auth.currentUser is missing.
2. Confirm Firebase app and auth init in [src/services/firebase.js](src/services/firebase.js).
3. Restart Expo and retry.

#### Fuelin sign-in does not return to app

Symptom:
- Browser flow completes but app does not receive sign-in callback

Checks:
1. Confirm redirect page exists at [docs/oauth/index.html](docs/oauth/index.html).
2. Confirm REDIRECT_URI in [src/services/fuelinAuth.js](src/services/fuelinAuth.js) matches the published GitHub Pages URL.
3. Confirm app scheme in [app.json](app.json) is reciperapp.
4. Restart Expo and sign in again.

#### Tests fail locally or in hooks

Checks:
1. Run npm test for full output.
2. Verify test-only mocks still match implementation in [src/services/preferences.js](src/services/preferences.js).
3. Ensure new utility logic is covered in src/utils/*.test.js.
4. Re-run npm test -- --ci --silent to mirror hooks.
