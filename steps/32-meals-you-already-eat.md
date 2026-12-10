# Step: meals you already eat

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: as well as new recipes, Claire wants quick picks from food she already eats. The Recipes tab gets a **⭐ Meals you already eat** card with two lists from Fuelin:

- **Saved meals** (her Saved Meals in Fuelin): each shows its foods and macros, with **📝 Log** and **Add to my week**. Adding puts its foods on the Shopping list, using Fuelin's weights (for example "30 g Granola").
- **Recent foods** (the foods she logged most recently): each with **📝 Log**.

**📝 Log** opens the same "Log this to Fuelin?" box from step 30, for the day chosen at the top of Recipes, so nothing is logged until she taps "Yes, log it", and Undo works too. Log only shows on today or earlier days. The card is closed until she taps it, and the app remembers.

It reads `get_saved_meals` and `get_recent_foods` (read-only) and logs with `log_food` only after "Yes, log it".

Step 31 must be done first.

## 1. Replace everything in `src/utils/fuelinItems.js` with exactly this code

```js
// Turns a recipe, a saved meal or a recent food into the items Fuelin's log_food tool takes. Pure maths, easy to test.

// The meals Claire can log into, in the order they're shown.
export const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

// Rounds to 1 decimal place, e.g. 12.345 becomes 12.3.
const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// One Fuelin item: what it is, how much, and the protein, fat, carbs and calories for that amount.
function item(name, quantity, measurement, m, factor) {
  return {
    name,
    quantity: round1(quantity),
    measurement,
    protein: round1(m.protein * factor),
    fat: round1(m.fat * factor),
    carb: round1(m.carb * factor),
    calories: Math.round((Number(m.calories) || 0) * factor),
  };
}

// A recipe from the Recipes tab, as one item: "2 servings of Chicken wrap".
export function recipeItems(recipe, servings) {
  const m = recipe.macrosPerServing;
  return [item(recipe.name, servings, 'serving',
    { protein: m.protein_g, fat: m.fat_g, carb: m.carbs_g, calories: m.calories }, servings)];
}

// A Fuelin saved meal. Its foods are for all of its servings, so they're scaled to the servings eaten.
// Each food is its own item (Fuelin takes up to 10); a meal with more foods is logged as one item.
export function savedMealItems(meal, servings) {
  const factor = servings / (meal.servings || 1);
  const foods = meal.foods || [];
  if (foods.length === 0 || foods.length > 10) return [item(meal.name, servings, 'serving', meal, factor)];
  return foods.map((f) => item(f.name, f.quantity * factor, f.measurement || 'serving', f, factor));
}

// A food from Fuelin's recent foods, times how many of it were eaten.
export function recentFoodItems(food, servings) {
  return [item(food.name, (food.quantity || 1) * servings, food.measurement || 'serving', food, servings)];
}

// Adds up the items, for the "Log this?" summary.
export function itemTotals(items) {
  const sum = (k) => Math.round(items.reduce((t, i) => t + i[k], 0));
  return { calories: sum('calories'), protein: sum('protein'), carb: sum('carb'), fat: sum('fat') };
}

// Fuelin only takes logs for today and recent days, so a day still to come can't be logged yet.
export const canLog = (day, today) => day <= today;

// One saved-meal food as a shopping-list ingredient. Uses Fuelin's weight when it has one ("150 g"),
// so the list says "150 g Chicken breast" rather than "1.5 100g Chicken breast".
function ingredientOf(f) {
  const also = /^([\d.]+)\s*([a-zA-Z]+)$/.exec(((f.alsoMeasured || [])[0] || '').trim());
  if (also) return { item: f.name, quantity: Number(also[1]), unit: also[2], aisle: 'Other' };
  return { item: f.name, quantity: Number(f.quantity) || 1, unit: f.measurement || 'serving', aisle: 'Other' };
}

// A Fuelin saved meal in the same shape as a recipe, so it can be added to the week and the Shopping list.
export function savedMealToRecipe(meal) {
  const servings = meal.servings || 1;
  const per = (k) => Math.round((Number(meal[k]) || 0) / servings);
  return {
    name: meal.name,
    meal: '',
    servings,
    minutes: 0,
    ingredients: (meal.foods || []).map(ingredientOf),
    steps: [],
    macrosPerServing: { calories: per('calories'), protein_g: per('protein'), carbs_g: per('carb'), fat_g: per('fat') },
    fromFuelin: true,
  };
}
```

## 2. Make a new file `src/services/quickPicks.js` with exactly this code

```js
// Reads the meals and foods Claire already eats from Fuelin (read-only), for the quick picks on Recipes.
import { callTool } from './fuelin';

// Calls one Fuelin tool and returns its answer as data.
async function read(tool, args) {
  const r = await callTool(tool, args);
  if (r.isError) throw new Error(r.text || 'Fuelin could not load ' + tool);
  return JSON.parse(r.text);
}

// Claire's saved meals in Fuelin: [{ id, name, protein, fat, carb, calories, servings?, foods: [...] }].
export async function getSavedMeals() {
  return (await read('get_saved_meals', {})).savedMeals || [];
}

// The foods Claire logged most recently, newest first: [{ name, protein, fat, carb, calories, quantity, measurement, ... }].
export async function getRecentFoods(limit = 15) {
  return (await read('get_recent_foods', { limit })).foods || [];
}
```

## 3. Make a new file `src/components/QuickPicks.js` with exactly this code

```js
// "Meals you already eat" on the Recipes tab: Claire's saved meals and recent foods from Fuelin, as quick picks.
// Any of them can be logged to the chosen day (after "Yes, log it"), and saved meals can be added to the week.
// It's closed until Claire opens it (the app remembers), so Recipes stays quick.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRecentFoods, getSavedMeals } from '../services/quickPicks';
import { addToPlan } from '../services/plan';
import { canLog, recentFoodItems, savedMealItems, savedMealToRecipe } from '../utils/fuelinItems';
import { dayLabel, todayISO } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills } from './ui';
import LogSheet from './LogSheet';

const OPEN_KEY = 'quick_picks_open';
const TABS = [{ key: 'saved', label: 'Saved meals' }, { key: 'recent', label: 'Recent foods' }];

// One saved meal or recent food: name, what's in it, macros, and its buttons.
function Pick({ pick, kind, day, onLog }) {
  const [added, setAdded] = useState(false);
  const what = kind === 'saved'
    ? (pick.foods || []).map((f) => f.name).join(', ')
    : (pick.bundledItems || []).join(', ') || [pick.brand, pick.amount].filter(Boolean).join(' · ');
  const perServing = kind === 'saved' ? savedMealToRecipe(pick).macrosPerServing : null;
  const m = perServing
    ? { calories: perServing.calories, protein: perServing.protein_g, carb: perServing.carbs_g, fat: perServing.fat_g }
    : { calories: Math.round(pick.calories || 0), protein: Math.round(pick.protein), carb: Math.round(pick.carb), fat: Math.round(pick.fat) };

  async function add() {
    const recipe = savedMealToRecipe(pick);
    await addToPlan(recipe, recipe.servings, day);
    setAdded(true);
  }

  return (
    <View style={styles.pick}>
      <Text style={styles.name}>{pick.name}</Text>
      {!!what && <Text style={styles.what} numberOfLines={2}>{what}</Text>}
      <MacroPills calories={m.calories} protein={m.protein} carbs={m.carb} fat={m.fat} />
      <View style={styles.buttons}>
        {canLog(day, todayISO()) && (
          <AppButton small variant="outline" title="📝  Log" onPress={() => onLog(pick, kind)} />
        )}
        {kind === 'saved' && (
          <AppButton
            small
            variant={added ? 'secondary' : 'outline'}
            title={added ? 'Added ✓' : 'Add to my week'}
            onPress={added ? undefined : add}
          />
        )}
      </View>
      {added && <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>}
    </View>
  );
}

// day: the day chosen on Recipes (YYYY-MM-DD). onLogged(): called after a log or undo, to refresh the day.
export default function QuickPicks({ day, onLogged }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('saved');
  const [lists, setLists] = useState({ saved: null, recent: null });
  const [error, setError] = useState('');
  const [logging, setLogging] = useState(null); // { pick, kind } while the "Log this?" box is open

  // Open it again if it was open last time.
  useEffect(() => {
    AsyncStorage.getItem(OPEN_KEY).then((v) => setOpen(v === 'yes'));
  }, []);

  // Reads both lists from Fuelin.
  const load = useCallback(() => {
    Promise.all([getSavedMeals(), getRecentFoods()])
      .then(([saved, recent]) => { setLists({ saved, recent }); setError(''); })
      .catch((e) => setError('Could not load your meals: ' + e.message));
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  function toggle() {
    const next = !open;
    setOpen(next);
    AsyncStorage.setItem(OPEN_KEY, next ? 'yes' : 'no');
  }

  const shown = lists[tab];

  return (
    <Card>
      <Pressable onPress={toggle} style={styles.header} accessibilityRole="button">
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>⭐  Meals you already eat</Text>
          <Text style={type.small}>From your Fuelin saved meals and recent foods</Text>
        </View>
        <Text style={styles.link}>{open ? 'Hide ▴' : 'Show ▾'}</Text>
      </Pressable>

      {open && (
        <>
          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.chip, t.key === tab && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: t.key === tab }}
              >
                <Text style={[styles.chipText, t.key === tab && styles.chipTextOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!shown && !error && <Text style={type.small}>Loading from Fuelin…</Text>}
          {shown && shown.length === 0 && (
            <Text style={type.small}>{tab === 'saved' ? 'No saved meals in Fuelin yet.' : 'Nothing logged recently.'}</Text>
          )}
          {shown && shown.map((p, n) => (
            <Pick key={tab + (p.id || p.name) + n} pick={p} kind={tab} day={day} onLog={(pick, kind) => setLogging({ pick, kind })} />
          ))}
        </>
      )}

      {logging && (
        <LogSheet
          name={logging.pick.name}
          day={day}
          makeItems={(s) => (logging.kind === 'saved' ? savedMealItems(logging.pick, s) : recentFoodItems(logging.pick, s))}
          onClose={() => setLogging(null)}
          onLogged={onLogged}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { color: colors.primary, fontWeight: '600' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  pick: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.md, gap: spacing.xs },
  name: { ...type.body, fontWeight: '700' },
  what: { ...type.small, marginBottom: spacing.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  addedNote: { ...type.small, color: colors.primaryDark },
  error: { color: colors.danger, marginTop: spacing.sm },
});
```

## 4. In `src/screens/RecipesScreen.js`

### 4a. Bring in the card

Find this:

```js
import LogSheet from '../components/LogSheet';
```

and replace it with:

```js
import LogSheet from '../components/LogSheet';
import QuickPicks from '../components/QuickPicks';
```

### 4b. Show it above the recipes

Find this:

```js
      {recipes.map((r, n) => (
```

and replace it with:

```js
      {!!selected && <QuickPicks day={date} onLogged={refreshWeek} />}

      {recipes.map((r, n) => (
```

## 5. Add the tests

### 5a. Replace everything in `src/utils/fuelinItems.test.js` with exactly this code

```js
// Unit tests for turning recipes, saved meals and recent foods into Fuelin items (src/utils/fuelinItems.js).
import { SLOTS, canLog, itemTotals, recentFoodItems, recipeItems, savedMealItems, savedMealToRecipe } from './fuelinItems';

const RECIPE = { name: 'Chicken wrap', macrosPerServing: { calories: 500, protein_g: 30, carbs_g: 50, fat_g: 15 } };

test('the meals are Breakfast, Lunch, Dinner and Snack', () => {
  expect(SLOTS).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Snack']);
});

test('a recipe is one item, scaled to the servings eaten', () => {
  expect(recipeItems(RECIPE, 2)).toEqual([
    { name: 'Chicken wrap', quantity: 2, measurement: 'serving', protein: 60, fat: 30, carb: 100, calories: 1000 },
  ]);
});

test('a saved meal logs each food, scaled by servings eaten over the meal\'s own servings', () => {
  const meal = {
    name: 'Curry', servings: 2, protein: 50, fat: 20, carb: 40, calories: 540,
    foods: [
      { name: 'Rice', quantity: 200, measurement: 'g', protein: 6, fat: 1, carb: 40, calories: 190 },
      { name: 'Chicken', quantity: 1.5, protein: 44, fat: 19, carb: 0, calories: 350 },
    ],
  };
  expect(savedMealItems(meal, 1)).toEqual([
    { name: 'Rice', quantity: 100, measurement: 'g', protein: 3, fat: 0.5, carb: 20, calories: 95 },
    { name: 'Chicken', quantity: 0.8, measurement: 'serving', protein: 22, fat: 9.5, carb: 0, calories: 175 },
  ]);
});

test('a saved meal with no foods, or more than 10, is logged as one item', () => {
  const meal = { name: 'Big salad', protein: 20, fat: 10, carb: 30, calories: 290, foods: [] };
  expect(savedMealItems(meal, 1)).toEqual([
    { name: 'Big salad', quantity: 1, measurement: 'serving', protein: 20, fat: 10, carb: 30, calories: 290 },
  ]);
  const eleven = { ...meal, foods: Array.from({ length: 11 }, (_, n) => ({ name: 'f' + n, quantity: 1, protein: 1, fat: 1, carb: 1 })) };
  expect(savedMealItems(eleven, 2)).toHaveLength(1);
  expect(savedMealItems(eleven, 2)[0].protein).toBe(40);
});

test('a recent food keeps its own measurement and is multiplied by servings', () => {
  const food = { name: 'Bagel', quantity: 1, measurement: 'serving', protein: 9, fat: 1, carb: 48, calories: 237 };
  expect(recentFoodItems(food, 2)).toEqual([
    { name: 'Bagel', quantity: 2, measurement: 'serving', protein: 18, fat: 2, carb: 96, calories: 474 },
  ]);
  expect(recentFoodItems({ name: 'Egg', protein: 6, fat: 5, carb: 0 }, 1)[0]).toMatchObject({ quantity: 1, measurement: 'serving', calories: 0 });
});

test('itemTotals adds up the items and rounds', () => {
  expect(itemTotals([
    { protein: 10.4, fat: 2.2, carb: 5, calories: 100 },
    { protein: 0.4, fat: 0.4, carb: 5.6, calories: 50 },
  ])).toEqual({ calories: 150, protein: 11, carb: 11, fat: 3 });
});

test('only today and earlier days can be logged', () => {
  expect(canLog('2026-12-09', '2026-12-10')).toBe(true);
  expect(canLog('2026-12-10', '2026-12-10')).toBe(true);
  expect(canLog('2026-12-11', '2026-12-10')).toBe(false);
});

test('savedMealToRecipe makes a recipe for the week, using Fuelin\'s weights for the Shopping list', () => {
  const meal = {
    name: 'Curry', servings: 2, protein: 50, fat: 21, carb: 40, calories: 540,
    foods: [
      { name: 'Chicken', quantity: 1.5, measurement: '100g', alsoMeasured: ['150 g'] },
      { name: 'Olive oil', quantity: 1, measurement: 'tsp (4.5g)' },
      { name: 'Salt' },
    ],
  };
  expect(savedMealToRecipe(meal)).toEqual({
    name: 'Curry', meal: '', servings: 2, minutes: 0, steps: [], fromFuelin: true,
    ingredients: [
      { item: 'Chicken', quantity: 150, unit: 'g', aisle: 'Other' },
      { item: 'Olive oil', quantity: 1, unit: 'tsp (4.5g)', aisle: 'Other' },
      { item: 'Salt', quantity: 1, unit: 'serving', aisle: 'Other' },
    ],
    macrosPerServing: { calories: 270, protein_g: 25, carbs_g: 20, fat_g: 11 },
  });
  expect(savedMealToRecipe({ name: 'Empty' })).toMatchObject({ servings: 1, ingredients: [], macrosPerServing: { calories: 0 } });
});
```

### 5b. Make a new file `tests/functional/quickPicksFixtures.js` with exactly this code

```js
// Fuelin saved meals and recent foods for the quick-picks tests, shaped like the real ones from 10 Dec 2026.
export const SAVED_MEALS = {
  savedMeals: [
    {
      id: 'm1', name: 'Breakfast', protein: 27, fat: 3, carb: 42, calories: 303,
      foods: [
        { name: 'Granola', protein: 3, fat: 3, carb: 15, calories: 99, quantity: 1, measurement: 'serving', alsoMeasured: ['30 g'] },
        { name: 'Fage 0% Greek Yogurt', protein: 24, fat: 0, carb: 27, calories: 204, quantity: 1, measurement: 'serving', alsoMeasured: ['230 g'] },
      ],
    },
  ],
};

export const RECENT_FOODS = {
  foods: [
    { name: 'Protein shake snack', protein: 36, fat: 3, carb: 6, calories: 195, measurement: 'serving', quantity: 1, bundledItems: ['creatine', 'phd diet whey vanilla'] },
    { name: 'M&S EVERYDAY bagel', protein: 9, fat: 1, carb: 48, calories: 237, measurement: 'serving', quantity: 1, amount: '1 bagel', brand: 'M&S' },
  ],
};
```

### 5c. Make a new file `src/services/quickPicks.test.js` with exactly this code

```js
// Unit tests for reading saved meals and recent foods from Fuelin (src/services/quickPicks.js).
import { callTool } from './fuelin';
import { getRecentFoods, getSavedMeals } from './quickPicks';
import { RECENT_FOODS, SAVED_MEALS } from '../../tests/functional/quickPicksFixtures';

jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

const ok = (d) => ({ isError: false, text: JSON.stringify(d) });

beforeEach(() => jest.clearAllMocks());

test('getSavedMeals reads get_saved_meals', async () => {
  callTool.mockResolvedValue(ok(SAVED_MEALS));
  expect(await getSavedMeals()).toEqual(SAVED_MEALS.savedMeals);
  expect(callTool).toHaveBeenCalledWith('get_saved_meals', {});
  callTool.mockResolvedValue(ok({}));
  expect(await getSavedMeals()).toEqual([]);
});

test('getRecentFoods reads the 15 newest foods unless told otherwise', async () => {
  callTool.mockResolvedValue(ok(RECENT_FOODS));
  expect(await getRecentFoods()).toEqual(RECENT_FOODS.foods);
  expect(callTool).toHaveBeenCalledWith('get_recent_foods', { limit: 15 });
  callTool.mockResolvedValue(ok({}));
  expect(await getRecentFoods(5)).toEqual([]);
  expect(callTool).toHaveBeenCalledWith('get_recent_foods', { limit: 5 });
});

test('throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(getSavedMeals()).rejects.toThrow('Not signed in');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(getRecentFoods()).rejects.toThrow('Fuelin could not load get_recent_foods');
});
```

### 5d. Make a new file `tests/functional/quickPicks.test.js` with exactly this code

```js
// Functional tests for "Meals you already eat" on the Recipes tab: saved meals and recent foods from Fuelin,
// logging one (only after "Yes, log it"), and adding a saved meal to the week. Fuelin is faked.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { loadPlan } from '../../src/services/plan';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, TOMORROW, fuelinOk } from './fixtures';
import { RECENT_FOODS, SAVED_MEALS } from './quickPicksFixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));

const calls = (name) => callTool.mock.calls.filter((c) => c[0] === name);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'get_saved_meals') return fuelinOk(SAVED_MEALS);
    if (name === 'get_recent_foods') return fuelinOk(RECENT_FOODS);
    return { isError: false, text: 'ok' };
  });
});

// Opens Recipes, waits for the week, and opens the quick picks.
async function openPicks() {
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  await screen.findByText('Granola, Fage 0% Greek Yogurt');
}

test('the quick picks start closed and read nothing from Fuelin until opened', async () => {
  await render(<RecipesScreen />);
  expect(await screen.findByText('⭐  Meals you already eat', {}, { timeout: 5000 })).toBeTruthy(); // first test: give the screen time to load
  expect(calls('get_saved_meals')).toHaveLength(0);
  expect(calls('get_recent_foods')).toHaveLength(0);
});

test('opening shows saved meals with their foods and macros, and Recent foods shows recent foods', async () => {
  await openPicks();
  expect(screen.getByText('Breakfast')).toBeTruthy();
  expect(screen.getByText('303 kcal')).toBeTruthy();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getByText('Protein shake snack')).toBeTruthy();
  expect(screen.getByText('creatine, phd diet whey vanilla')).toBeTruthy();
  expect(screen.getByText('M&S · 1 bagel')).toBeTruthy();
  expect(screen.queryByText('Add to my week')).toBeNull(); // recent foods can only be logged
  expect(await AsyncStorage.getItem('quick_picks_open')).toBe('yes');
});

test('logging a saved meal asks first, then logs each of its foods into the chosen meal', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('📝  Log'));
  expect(await screen.findByText('Log this to Fuelin?')).toBeTruthy();
  expect(calls('log_food')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Yes, log it'));
  expect(await screen.findByText('✓ Logged to Fuelin')).toBeTruthy();
  expect(calls('log_food')[0][1]).toEqual({
    slot: 'Lunch',
    day: TODAY,
    items: [
      { name: 'Granola', quantity: 1, measurement: 'serving', protein: 3, fat: 3, carb: 15, calories: 99 },
      { name: 'Fage 0% Greek Yogurt', quantity: 1, measurement: 'serving', protein: 24, fat: 0, carb: 27, calories: 204 },
    ],
  });
});

test('logging a recent food into Snack sends that food', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  await fireEvent.press(screen.getAllByText('📝  Log')[0]);
  await fireEvent.press(await screen.findByText('Snack'));
  await fireEvent.press(screen.getByText('Yes, log it'));
  await screen.findByText('✓ Logged to Fuelin');
  expect(calls('log_food')[0][1]).toEqual({
    slot: 'Snack',
    day: TODAY,
    items: [{ name: 'Protein shake snack', quantity: 1, measurement: 'serving', protein: 36, fat: 3, carb: 6, calories: 195 }],
  });
  await fireEvent.press(screen.getByText('Done'));
  expect(screen.queryByText('✓ Logged to Fuelin')).toBeNull();
});

test('a saved meal can be added to the week, with its weights on the Shopping list', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Add to my week'));
  expect(await screen.findByText('Added ✓')).toBeTruthy();
  const plan = await loadPlan();
  expect(plan).toHaveLength(1);
  expect(plan[0].day).toBe(TODAY);
  expect(plan[0].recipe.name).toBe('Breakfast');
  expect(plan[0].recipe.ingredients[0]).toEqual({ item: 'Granola', quantity: 30, unit: 'g', aisle: 'Other' });
});

test('on a day still to come, picks can be added to the week but not logged', async () => {
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('Recipes for'));
  await fireEvent.press(await screen.findByText(dayLabel(TOMORROW)));
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  await screen.findByText('Breakfast');
  expect(screen.queryByText('📝  Log')).toBeNull();
  expect(screen.getByText('Add to my week')).toBeTruthy();
});

test('empty lists and Fuelin errors are explained', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return fuelinOk({});
  });
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  expect(await screen.findByText('No saved meals in Fuelin yet.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getByText('Nothing logged recently.')).toBeTruthy();
});

test('a Fuelin error is shown, and Hide closes the picks', async () => {
  await AsyncStorage.setItem('quick_picks_open', 'yes');
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return { isError: true, text: 'Fuelin is down' };
  });
  await render(<RecipesScreen />);
  expect(await screen.findByText('Could not load your meals: Fuelin is down')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide ▴'));
  expect(screen.queryByText('Could not load your meals: Fuelin is down')).toBeNull();
});
```

## 6. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 7. Finish

Don't commit yet. Tell Claire, in simple words, what to try on the phone:

1. Open **Recipes** and tap **⭐ Meals you already eat**. Your Fuelin saved meals should show.
2. Tap **Recent foods** to see what you logged lately.
3. Tap **Add to my week** on a saved meal, then check its foods on the **Shopping** tab.
4. Tap **📝 Log** on something you've really eaten, choose the meal, and tap **Yes, log it** (or **Undo**).

When she says it works, commit with the message "Add saved and recent meals as quick picks on Recipes" and push.
