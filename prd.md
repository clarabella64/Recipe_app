# Product Requirements Document (PRD)

## Product

Recipe App is a mobile-first Expo app that helps Claire plan weekly meals around Fuelin macro targets, request recipe suggestions, and generate a practical shopping list.

## Problem Statement

Claire needs a lightweight way to:
- See what macros remain for the week.
- Save preferred and avoided foods.
- Generate suitable recipes using remaining macro targets.
- Turn planned recipes into a merged shopping list.

## Goals

- Show weekly macro progress and remaining macro targets.
- Let user manage include/avoid food preferences on device.
- Generate recipe suggestions aligned to macros and preferences.
- Let user save recipes to a weekly plan.
- Build one grouped shopping list from the weekly plan.

## Non-Goals

- Multi-user accounts in app UI.
- Social sharing.
- Full pantry/inventory management.
- In-app payment or subscriptions.

## Primary User

- Claire (single-user, iPhone/Expo app use).

## User Stories

- As a user, I can sign in to Fuelin so the app can read my weekly data.
- As a user, I can view this week’s eaten macros and goals.
- As a user, I can see how much protein, carbs, and fat I still need from today to Sunday.
- As a user, I can maintain foods to include and avoid.
- As a user, I can import avoid/intolerance lists from Fuelin.
- As a user, I can request recipe suggestions tailored to my weekly macro gap and food preferences.
- As a user, I can add recipes with servings to a weekly plan.
- As a user, I can see a merged shopping list grouped by aisle and tick items off.
- As a user, I can clear ticks or start a new week by emptying the plan.

## Functional Requirements

### Weekly Macros Tab
- Display sign-in state and sign-in action.
- Fetch weekly summary from Fuelin using read-only tool calls.
- Show:
  - week totals eaten vs goal
  - still-to-eat totals for today onward
  - day-by-day macro summary
- Support refresh and sign-out.

### My Foods Tab
- Persist include/exclude lists locally on phone.
- Add/remove foods from each list.
- Import avoid + intolerance foods from Fuelin profile with no duplicates (case-insensitive duplicate handling).
- Keep imported dietaryPreference in saved preferences object.

### Recipes Tab
- Gather inputs from:
  - weekly still-to-eat macro values
  - days ahead count
  - include/exclude lists
  - dietary preference
- Call Firebase callable function suggestRecipes in region europe-west2.
- Display recipe cards with summary, ingredients, and steps.
- Support selecting servings and adding recipe to weekly plan.

### Shopping Tab
- Load weekly plan from local storage.
- Build merged shopping list:
  - scale ingredient quantities by selected servings
  - merge same item+unit across recipes
  - round to one decimal
  - group by aisle (fallback Other)
- Persist and reload ticked items.
- Allow removing recipes from plan.
- Allow clearing ticks and resetting plan for new week.

## External Integrations

- Fuelin MCP and OAuth endpoints for sign-in and read-only data tools.
- Firebase Auth (anonymous sign-in for callable function access).
- Firebase Cloud Functions for Claude-powered recipe generation.
- Anthropic API via server-side function secret.

## Security and Privacy Requirements

- Never ship Anthropic API key in mobile app.
- Use Firebase secret ANTHROPIC_API_KEY only on backend.
- Store only required local user state on device:
  - fuelin tokens/client id
  - food preferences
  - weekly plan
  - shopping ticks
- Use OAuth state validation during Fuelin sign-in.

## Performance Requirements

- Suggest recipes request may take up to ~1-2 minutes.
- App should show user status while waiting for remote calls.
- Core local interactions (preferences/plan/ticks) should feel instant.

## Reliability Requirements

- Handle Fuelin/Firebase errors with clear user-facing status text.
- Keep key flows resilient to empty API payloads.
- Ensure tests run before commit, before push, and in GitHub Actions.

## Technical Constraints

- Expo SDK 57, JavaScript project.
- React Navigation bottom tabs.
- Firebase function deployed in europe-west2.

## Current Success Criteria

- User can complete end-to-end flow in app:
  1. Sign in to Fuelin.
  2. View weekly macros and still-to-eat totals.
  3. Manage food include/avoid preferences.
  4. Generate recipes and add to plan.
  5. See merged shopping list and tick items.

## Future Enhancements (Out of Current Scope)

- Editable macro targets directly in app.
- Better recipe filtering/sorting.
- Meal calendar view.
- Unit conversion and region-aware ingredient units.
- Offline-first sync/backups.

## Release Checklist

### Product Readiness
- Core user flow works end-to-end: Fuelin sign-in, weekly macros, food preferences, recipes, shopping list.
- Error messages are understandable for Fuelin and recipe generation failures.
- Copy and labels are clear on all four tabs.

### Engineering Readiness
- Unit tests pass locally: npm test.
- Git hooks are enabled and passing (pre-commit and pre-push).
- GitHub Actions test workflow is green on main.
- Expo app starts cleanly after dependency/config changes: npx expo start --clear.

### Backend Readiness
- Firebase function suggestRecipes is deployed in europe-west2.
- ANTHROPIC_API_KEY secret is set in Firebase Secret Manager.
- Function logs show successful callable requests without auth/secret errors.

### Release Operations
- Merge/rebase latest main.
- Push final release commit.
- Smoke test on device via QR code build.
- Confirm no regressions in sign-in, suggest recipes, and shopping list flows.

## Definition of Done

A feature or change is done when all of the following are true:

- Product requirements for the change are implemented and validated in app.
- User-facing behavior is clear and error handling is present.
- Unit tests pass locally and in CI.
- Pre-commit and pre-push hooks pass.
- Documentation is updated if behavior, architecture, or setup changed.
- Backend changes (if any) are deployed and required secrets are configured.
- End-to-end smoke test on phone confirms no regression in core flows.
