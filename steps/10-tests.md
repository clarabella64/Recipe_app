# Step: unit tests that run before every commit and on GitHub

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. This mirrors Claire's Championes app (~/Desktop/family-honour-app), which you may read but must never change.

## 1. Install the test tools

```
npm install --save-dev jest@^29.7.0 jest-expo@~57.0.5
```

## 2. Add these scripts to the "scripts" section of `package.json` (keep the existing ones)

```json
"test": "jest",
"test:coverage": "jest --coverage",
"prepare": "git config core.hooksPath .githooks || true"
```

## 3. Create `jest.config.js` in the project root with exactly this code

```js
// Jest configuration for Recipe App (same approach as Championes).
module.exports = {
  preset: 'jest-expo',
  // These packages ship untranspiled code, so let Babel process them.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|react-navigation|@react-navigation/.*|firebase|@firebase/.*))',
  ],
  testMatch: ['**/*.test.js'],
  // The Firebase function has its own packages; app tests don't look in there.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/functions/'],
  collectCoverageFrom: ['src/utils/**/*.js', 'src/services/preferences.js', '!**/*.test.js'],
};
```

## 4. Create `src/utils/macros.test.js` with exactly this code

```js
import { summariseWeek, kcal, todayISO } from './macros';

const day = (date, protein, carb, fat, proteinGoal, carbGoal, fatGoal) =>
  ({ date, protein, carb, fat, proteinGoal, carbGoal, fatGoal });

const week = {
  days: [
    day('2026-11-23', 47, 50, 53, 145, 140, 55),
    day('2026-11-27', 26, 57, 7, 155, 140, 60),
    day('2026-11-28', 0, 0, 0, 155, 140, 60),
  ],
};

test('adds up what was eaten and the goal for the whole week', () => {
  const r = summariseWeek(week, '2026-11-27');
  expect(r.eaten).toEqual({ protein: 73, carb: 107, fat: 60 });
  expect(r.goal).toEqual({ protein: 455, carb: 420, fat: 175 });
});

test('"still to eat" only counts today and the days after', () => {
  const r = summariseWeek(week, '2026-11-27');
  expect(r.daysAhead).toBe(2);
  expect(r.stillToEat).toEqual({ protein: 284, carb: 223, fat: 113 });
});

test('"still to eat" never goes below zero', () => {
  const r = summariseWeek({ days: [day('2026-11-27', 300, 300, 300, 100, 100, 100)] }, '2026-11-27');
  expect(r.stillToEat).toEqual({ protein: 0, carb: 0, fat: 0 });
});

test('copes with an empty answer from Fuelin', () => {
  const r = summariseWeek({}, '2026-11-27');
  expect(r.days).toEqual([]);
  expect(r.daysAhead).toBe(0);
  expect(r.stillToEat).toEqual({ protein: 0, carb: 0, fat: 0 });
});

test('kcal uses 4 per gram of protein and carbs, 9 per gram of fat', () => {
  expect(kcal({ protein: 10, carb: 10, fat: 10 })).toBe(170);
});

test("todayISO gives the phone's local date as YYYY-MM-DD", () => {
  expect(todayISO(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
});
```

## 5. Create `src/utils/shoppingList.test.js` with exactly this code

```js
import { buildShoppingList } from './shoppingList';

const onion = (quantity) => ({ item: 'Onion', quantity, unit: 'pcs', aisle: 'Fruit & veg' });

test('merges the same ingredient across recipes and scales to the servings chosen', () => {
  const plan = [
    { recipe: { servings: 2, ingredients: [onion(1)] }, servings: 4 },
    { recipe: { servings: 1, ingredients: [onion(0.5), { item: 'Milk', quantity: 200, unit: 'ml', aisle: 'Dairy' }] }, servings: 1 },
  ];
  const list = buildShoppingList(plan);
  expect(list['Fruit & veg']).toHaveLength(1);
  expect(list['Fruit & veg'][0].quantity).toBe(2.5);
  expect(list.Dairy[0].quantity).toBe(200);
});

test('treats "Onion" and " onion " as the same item', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [onion(1), { ...onion(1), item: ' onion ' }] }, servings: 1 }];
  expect(buildShoppingList(plan)['Fruit & veg'][0].quantity).toBe(2);
});

test('keeps different units apart', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [
    { item: 'Rice', quantity: 100, unit: 'g', aisle: 'Dried goods' },
    { item: 'Rice', quantity: 1, unit: 'cup', aisle: 'Dried goods' },
  ] }, servings: 1 }];
  expect(buildShoppingList(plan)['Dried goods']).toHaveLength(2);
});

test('puts items with no aisle under Other', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [{ item: 'Salt', quantity: 1, unit: 'pinch' }] }, servings: 1 }];
  expect(buildShoppingList(plan).Other[0].item).toBe('Salt');
});

test('an empty plan gives an empty list', () => {
  expect(buildShoppingList([])).toEqual({});
});
```

## 6. Create `src/services/preferences.test.js` with exactly this code

```js
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

import { callTool } from './fuelin';
import { importFuelinAvoids, loadPrefs, savePrefs } from './preferences';

test('starts with empty lists', async () => {
  expect(await loadPrefs()).toEqual({ include: [], exclude: [] });
});

test('saves and loads the food lists', async () => {
  await savePrefs({ include: ['chicken'], exclude: ['mushrooms'] });
  expect(await loadPrefs()).toEqual({ include: ['chicken'], exclude: ['mushrooms'] });
});

test('adds Fuelin avoids and intolerances without duplicates', async () => {
  callTool.mockResolvedValue({
    isError: false,
    text: JSON.stringify({ dietaryPreference: 'omnivore', avoids: ['Fish', 'Tofu'], intolerances: ['Lactose'] }),
  });
  const r = await importFuelinAvoids({ include: [], exclude: ['fish'] });
  expect(callTool).toHaveBeenCalledWith('get_dietary_profile', {});
  expect(r.exclude).toEqual(['fish', 'Tofu', 'Lactose']);
  expect(r.dietaryPreference).toBe('omnivore');
});

test('shows a clear error if Fuelin fails', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(importFuelinAvoids({ include: [], exclude: [] })).rejects.toThrow('Not signed in');
});
```

## 7. Create `.githooks/pre-commit` with exactly this content

```sh
#!/bin/sh
# Runs the tests before every commit. If any test fails, the commit is stopped,
# so broken code never reaches GitHub.
echo "Running tests before commit..."
npm test -- --ci --silent || {
  echo ""
  echo "Tests failed - commit stopped. Fix the failing tests, then commit again."
  exit 1
}
```

## 8. Create `.githooks/pre-push` with exactly this content

```sh
#!/bin/sh
# Safety net: runs the tests again before anything is pushed to GitHub.
echo "Running tests before push..."
npm test -- --ci --silent || {
  echo ""
  echo "Tests failed - push stopped. Fix the failing tests, then push again."
  exit 1
}
```

## 9. Make the hooks runnable and switch them on

```
chmod +x .githooks/pre-commit .githooks/pre-push
npm run prepare
```

## 10. Create `.github/workflows/tests.yml` with exactly this content

```yaml
name: Tests

# Runs the tests automatically on every push and pull request.
# Turn on branch protection for main and require the "test" check,
# so nothing merges unless the tests are green.
on:
  push:
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm install --no-audit --no-fund
      - name: Unit tests
        run: npm test -- --ci
```

## 11. Run the tests

```
npm test
```

All 15 tests in 3 suites should pass. If any fail, show Claire the output and stop.

## 12. Save to GitHub

Commit all changes with the message "Add unit tests, git hooks and GitHub Actions" and push to main. The pre-commit and pre-push hooks will run the tests automatically.

## 13. Finish

Tell Claire it's done and how many tests passed.
