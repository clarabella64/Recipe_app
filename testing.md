# Testing Strategy and Test Inventory

This document explains how testing works in Recipe App and lists every current unit test.

## Goals

- Protect core data logic from regressions.
- Keep tests fast so they can run before every commit and push.
- Test pure business logic in isolation from UI rendering.
- Mock external dependencies (Fuelin API and phone storage) so tests are reliable.

## Test Stack

- Jest for test runner and assertions.
- jest-expo preset for Expo and React Native compatibility.
- AsyncStorage mock for storage-related service tests.

## Test Selection and Scope

Based on Jest configuration in this project:

- Test files: any file matching pattern ending in .test.js.
- Function backend folder is excluded from app unit tests.
- Coverage collection targets:
  - src/utils files
  - src/services/preferences.js
  - test files themselves are excluded from coverage metrics

## Execution Strategy

### Local developer flow

- Run tests manually with npm test.
- Optional coverage run with npm run test:coverage.

### Git hook enforcement

- Pre-commit hook runs tests in CI + silent mode.
- Pre-push hook runs tests again in CI + silent mode.
- If tests fail, commit or push is blocked.

This keeps broken code from reaching GitHub.

### GitHub Actions enforcement

- Workflow file runs tests on every push and pull request.
- Uses Ubuntu + Node 22.
- Installs dependencies and runs npm test with CI flag.

## Current Test Suites

Total: 3 suites, 15 tests.

### 1) Macro calculations

File: src/utils/macros.test.js

Purpose:
- Validate weekly macro aggregation logic.
- Validate still-to-eat calculations.
- Validate calorie formula and local date formatting.

Tests:
1. Adds up eaten totals and goal totals for the week.
2. Still-to-eat counts only today and future days.
3. Still-to-eat never goes below zero.
4. Handles empty Fuelin summary safely.
5. kcal uses 4/4/9 formula for protein/carbs/fat.
6. todayISO returns local date in YYYY-MM-DD format.

### 2) Shopping list merge logic

File: src/utils/shoppingList.test.js

Purpose:
- Ensure shopping list generation is accurate when scaling servings.
- Ensure ingredient normalization and grouping work correctly.

Tests:
1. Merges same ingredient across recipes and scales quantities by servings.
2. Treats Onion and spaced/lowercase onion as same ingredient.
3. Keeps same ingredient separate when units differ.
4. Places ingredients with no aisle under Other.
5. Returns empty object for empty plan.

### 3) Food preferences service

File: src/services/preferences.test.js

Purpose:
- Verify preference persistence behavior.
- Verify Fuelin dietary profile import behavior.

Mocking:
- AsyncStorage is mocked with React Native AsyncStorage test mock.
- Fuelin callTool is mocked.

Tests:
1. loadPrefs starts with empty include/exclude arrays.
2. savePrefs and loadPrefs round-trip data correctly.
3. importFuelinAvoids merges avoids and intolerances without duplicates.
4. importFuelinAvoids throws clear error when Fuelin returns an error.

## Test-to-Code Traceability

This section maps each suite to the production files and behavior it protects.

### macros.test.js protects

- src/utils/macros.js
- summariseWeek weekly totals (eaten and goals)
- summariseWeek forward-looking still-to-eat calculation
- floor-at-zero behavior for still-to-eat
- kcal macro-to-calorie conversion formula
- todayISO local date formatting used by weekly logic

### shoppingList.test.js protects

- src/utils/shoppingList.js
- ingredient scaling by planned servings
- merge key normalization by item + unit
- aisle grouping output shape
- fallback to Other aisle when missing
- empty-plan behavior

### preferences.test.js protects

- src/services/preferences.js
- AsyncStorage persistence contract for include/exclude lists
- integration contract with Fuelin get_dietary_profile tool call
- duplicate prevention when importing avoids/intolerances
- error propagation when Fuelin call returns failure

## Why this strategy works

- It focuses on high-value logic where correctness matters most.
- It avoids flaky network-dependent tests.
- It keeps feedback fast with lightweight unit tests.
- It enforces quality at commit, push, and CI levels.

## Suggested future additions

- Service tests for recipe/plan workflows.
- Validation tests for Firebase callable payload shaping.
- UI behavior tests for tab screens once feature set stabilizes.
