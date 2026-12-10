# Step: log a recipe to Fuelin

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire wants to log a recipe to Fuelin from the Recipes tab with one tap, so This week's calorie colours update on their own. This is the first time the app changes anything in Fuelin, so it is careful:

- Each recipe card gets a **📝 Log to Fuelin** button, only on today or an earlier day (Fuelin only takes logs for recent days).
- Tapping it opens a **"Log this to Fuelin?"** box: the meal (Breakfast, Lunch, Dinner or Snack, starting on the recipe's own meal), how many servings she ate, and what it adds. **Nothing is sent until she taps "Yes, log it".**
- After logging she sees **✓ Logged to Fuelin** with an **Undo** button, which takes that log back out.
- If Fuelin says no (for example it calls a meal by another name), its message is shown and nothing changes.

Only two Fuelin tools that change data are used, `log_food` and `undo_last_log`, and only from the new file `src/services/fuelinLog.js`. The Coach stays read-only.

Step 29 must be finished first.

## 1. Tidy up after step 29

If the file `src/screens/CheckScreen.js` still exists, delete it, and in `App.js` remove the line `import CheckScreen from './src/screens/CheckScreen';` and the line that adds the `Check` tab. If it's already gone, skip this part.

## 2. Make a new file `src/utils/fuelinItems.js` with exactly this code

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
```

## 3. Make a new file `src/services/fuelinLog.js` with exactly this code

```js
// The only two Fuelin tools the app uses that change Fuelin. They run only after Claire taps "Yes, log it" or "Undo".
import { callTool } from './fuelin';

// Logs food into one meal on one day, e.g. logFood({ slot: 'Lunch', day: '2026-12-10', items }).
export async function logFood({ slot, day, items }) {
  const r = await callTool('log_food', { slot, day, items });
  if (r.isError) throw new Error(r.text || 'Fuelin could not log this');
  return r.text;
}

// Takes back the last food this app logged, and nothing else.
export async function undoLastLog() {
  const r = await callTool('undo_last_log', {});
  if (r.isError) throw new Error(r.text || 'Fuelin could not undo the log');
  return r.text;
}
```

## 4. Make a new file `src/components/LogSheet.js` with exactly this code

```js
// The "Log this to Fuelin?" box. Nothing is sent to Fuelin until Claire taps "Yes, log it",
// and the last log can be taken back with Undo.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { logFood, undoLastLog } from '../services/fuelinLog';
import { SLOTS, itemTotals } from '../utils/fuelinItems';
import { dayLabel } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, MacroPills, Stepper } from './ui';

// Show it with {open && <LogSheet ... />} so it starts fresh each time it opens.
// name: what's being logged. day: YYYY-MM-DD. slot: the meal to start on (Lunch if not given).
// makeItems(servings): the Fuelin items for that many servings. onLogged(): called after a log or an undo.
export default function LogSheet({ name, day, slot: startSlot, makeItems, onClose, onLogged }) {
  const [slot, setSlot] = useState(SLOTS.includes(startSlot) ? startSlot : 'Lunch');
  const [servings, setServings] = useState(1);
  const [phase, setPhase] = useState('ask'); // ask, busy, logged, undoing, undone
  const [error, setError] = useState('');

  const items = makeItems(servings);
  const t = itemTotals(items);

  async function log() {
    try {
      setPhase('busy');
      setError('');
      await logFood({ slot, day, items });
      setPhase('logged');
      if (onLogged) onLogged();
    } catch (e) {
      setError('Fuelin said: ' + e.message);
      setPhase('ask');
    }
  }

  async function undo() {
    try {
      setPhase('undoing');
      setError('');
      await undoLastLog();
      setPhase('undone');
      if (onLogged) onLogged();
    } catch (e) {
      setError('Fuelin said: ' + e.message);
      setPhase('logged');
    }
  }

  const asking = phase === 'ask' || phase === 'busy';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {asking && (
            <>
              <Text style={type.heading}>Log this to Fuelin?</Text>
              <Text style={styles.name}>{name}</Text>
              <Text style={type.small}>{dayLabel(day)}</Text>

              <Text style={styles.label}>Meal</Text>
              <View style={styles.chips}>
                {SLOTS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setSlot(s)}
                    style={[styles.chip, s === slot && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: s === slot }}
                  >
                    <Text style={[styles.chipText, s === slot && styles.chipTextOn]}>{s}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>How much you ate</Text>
              <View style={styles.row}>
                <Stepper value={servings} onChange={setServings} />
                <Text style={type.small}>{servings === 1 ? 'serving' : 'servings'}</Text>
              </View>

              <Text style={styles.label}>This adds</Text>
              <MacroPills calories={t.calories} protein={t.protein} carbs={t.carb} fat={t.fat} />

              {!!error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.buttons}>
                <AppButton title={phase === 'busy' ? 'Logging…' : 'Yes, log it'} busy={phase === 'busy'} onPress={log} />
                <AppButton variant="outline" title="Cancel" disabled={phase === 'busy'} onPress={onClose} />
              </View>
            </>
          )}

          {(phase === 'logged' || phase === 'undoing') && (
            <>
              <Text style={type.heading}>✓ Logged to Fuelin</Text>
              <Text style={styles.done}>{name} is in your {slot} on {dayLabel(day)}. This week will update when you open it.</Text>
              {!!error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.buttons}>
                <AppButton title="Done" disabled={phase === 'undoing'} onPress={onClose} />
                <AppButton variant="danger" title={phase === 'undoing' ? 'Undoing…' : 'Undo'} busy={phase === 'undoing'} onPress={undo} />
              </View>
            </>
          )}

          {phase === 'undone' && (
            <>
              <Text style={type.heading}>Taken back out</Text>
              <Text style={styles.done}>{name} has been removed from Fuelin.</Text>
              <View style={styles.buttons}>
                <AppButton title="Done" onPress={onClose} />
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  name: { ...type.body, fontWeight: '700', marginTop: spacing.sm },
  label: { ...type.small, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  done: { ...type.body, marginTop: spacing.sm, lineHeight: 22 },
  error: { color: colors.danger, marginTop: spacing.md },
  buttons: { gap: spacing.sm, marginTop: spacing.lg },
});
```

## 5. In `src/screens/RecipesScreen.js`

### 5a. Bring in the new pieces

Find this:

```js
import { AppButton, Card, MacroPills, Stepper, Tag } from '../components/ui';
```

and replace it with:

```js
import { AppButton, Card, MacroPills, Stepper, Tag } from '../components/ui';
import LogSheet from '../components/LogSheet';
import { canLog, recipeItems } from '../utils/fuelinItems';
```

### 5b. The recipe card remembers when the box is open

Find this:

```js
// to that day in the plan, or updates the servings if it was already added.
function RecipeCard({ recipe, day }) {
  const [open, setOpen] = useState(false);
```

and replace it with:

```js
// to that day in the plan, or updates the servings if it was already added.
// On today or an earlier day, "Log to Fuelin" opens the "Log this?" box. onLogged() runs after a log or undo.
function RecipeCard({ recipe, day, onLogged }) {
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
```

### 5c. The Log to Fuelin button and the box

Find this:

```js
      {upToDate && (
        <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>
      )}
    </Card>
```

and replace it with:

```js
      {upToDate && (
        <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>
      )}
      {canLog(day, todayISO()) && (
        <AppButton small variant="outline" style={styles.logButton} title="📝  Log to Fuelin" onPress={() => setLogging(true)} />
      )}
      {logging && (
        <LogSheet
          name={recipe.name}
          day={day}
          slot={recipe.meal}
          makeItems={(n) => recipeItems(recipe, n)}
          onClose={() => setLogging(false)}
          onLogged={onLogged}
        />
      )}
    </Card>
```

### 5d. Read Fuelin again after a log

Find this:

```js
  const isError = status.startsWith('Error');
```

and replace it with:

```js
  // After a log or undo, read Fuelin again so "Still to eat that day" is up to date.
  function refreshWeek() {
    getWeeklyMacros().then(setWeek).catch(() => {});
  }

  const isError = status.startsWith('Error');
```

### 5e. Pass it to each card

Find this:

```js
          <RecipeCard recipe={r} day={date} />
```

and replace it with:

```js
          <RecipeCard recipe={r} day={date} onLogged={refreshWeek} />
```

### 5f. Space above the button

Find this:

```js
  addedNote: { ...type.small, color: colors.primaryDark, marginTop: spacing.sm },
});
```

and replace it with:

```js
  addedNote: { ...type.small, color: colors.primaryDark, marginTop: spacing.sm },
  logButton: { marginTop: spacing.sm },
});
```

## 6. Update the safety rule

### 6a. In `AGENTS.md`

Find this:

```md
- Fuelin is read-only: never call or enable Fuelin tools that change data.
```

and replace it with:

```md
- Fuelin is read-only, with one exception: the app may call `log_food` and `undo_last_log` (in `src/services/fuelinLog.js`) only after Claire taps "Yes, log it" or "Undo" in the "Log this to Fuelin?" box. Never call or enable any other Fuelin tool that changes data, and the coach stays read-only.
```

### 6b. In `architecture.md`

Find this:

```md
- Fuelin is read-only everywhere: the app only calls read tools, and the coach has write tools switched off.
```

and replace it with:

```md
- Fuelin is read-only, with one exception: the app logs food (`log_food`) and takes back its last log (`undo_last_log`) only after Claire taps "Yes, log it" or "Undo". No other write tool is used, and the coach has every write tool switched off.
```

## 7. Add the tests

### 7a. Make a new file `src/utils/fuelinItems.test.js` with exactly this code

```js
// Unit tests for turning recipes, saved meals and recent foods into Fuelin items (src/utils/fuelinItems.js).
import { SLOTS, canLog, itemTotals, recentFoodItems, recipeItems, savedMealItems } from './fuelinItems';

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
```

### 7b. Make a new file `src/services/fuelinLog.test.js` with exactly this code

```js
// Unit tests for logging food to Fuelin and undoing it (src/services/fuelinLog.js).
import { callTool } from './fuelin';
import { logFood, undoLastLog } from './fuelinLog';

jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

const ITEMS = [{ name: 'Wrap', quantity: 1, measurement: 'serving', protein: 30, fat: 15, carb: 50, calories: 500 }];

beforeEach(() => jest.clearAllMocks());

test('logFood sends the meal, day and items to log_food', async () => {
  callTool.mockResolvedValue({ isError: false, text: 'Logged' });
  await expect(logFood({ slot: 'Lunch', day: '2026-12-10', items: ITEMS })).resolves.toBe('Logged');
  expect(callTool).toHaveBeenCalledWith('log_food', { slot: 'Lunch', day: '2026-12-10', items: ITEMS });
});

test('logFood throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'No slot called Snack' });
  await expect(logFood({ slot: 'Snack', day: '2026-12-10', items: ITEMS })).rejects.toThrow('No slot called Snack');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(logFood({ slot: 'Snack', day: '2026-12-10', items: ITEMS })).rejects.toThrow('Fuelin could not log this');
});

test('undoLastLog calls undo_last_log with no inputs', async () => {
  callTool.mockResolvedValue({ isError: false, text: 'Removed' });
  await expect(undoLastLog()).resolves.toBe('Removed');
  expect(callTool).toHaveBeenCalledWith('undo_last_log', {});
});

test('undoLastLog throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Nothing to undo' });
  await expect(undoLastLog()).rejects.toThrow('Nothing to undo');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(undoLastLog()).rejects.toThrow('Fuelin could not undo the log');
});
```

### 7c. Make a new file `tests/functional/logging.test.js` with exactly this code

```js
// Functional tests for logging a recipe to Fuelin from the Recipes tab: the "Log this?" box, Undo,
// and that nothing is ever logged without a tap on "Yes, log it". Fuelin and the recipe function are faked.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { getRecipes } from '../../src/services/recipes';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, TOMORROW, fuelinOk, recipe } from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));

// Every Fuelin call the screen makes, by tool name.
const calls = (name) => callTool.mock.calls.filter((c) => c[0] === name);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return { isError: false, text: 'ok' };
  });
  getRecipes.mockResolvedValue([recipe('Chicken wrap', 'Lunch')]);
});

// Opens Recipes on a day and asks for recipes.
async function openWithRecipes(day = TODAY) {
  await AsyncStorage.setItem('recipes_by_day', JSON.stringify({ [day]: [recipe('Chicken wrap', 'Lunch')] }));
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`, {}, { timeout: 5000 });
  if (day !== TODAY) {
    await fireEvent.press(screen.getByText('Recipes for'));
    await fireEvent.press(await screen.findByText(dayLabel(day)));
  }
  await screen.findByText('Chicken wrap');
}

test('tapping Log to Fuelin only asks first: nothing is logged until "Yes, log it"', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  expect(await screen.findByText('Log this to Fuelin?')).toBeTruthy();
  expect(calls('log_food')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Cancel'));
  expect(calls('log_food')).toHaveLength(0);
});

test('the box starts on the recipe\'s meal and 1 serving, and logs what is chosen', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await screen.findByText('Log this to Fuelin?');
  expect(screen.getByRole('button', { name: 'Lunch', selected: true })).toBeTruthy();
  expect(screen.getAllByText('500 kcal')).toHaveLength(2); // on the card and in the box
  // Change to Dinner and 2 servings.
  await fireEvent.press(screen.getByText('Dinner'));
  const more = screen.getAllByLabelText('More');
  await fireEvent.press(more[more.length - 1]);
  expect(screen.getAllByText('1000 kcal').length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByText('Yes, log it'));
  expect(await screen.findByText('✓ Logged to Fuelin')).toBeTruthy();
  expect(calls('log_food')).toEqual([['log_food', {
    slot: 'Dinner',
    day: TODAY,
    items: [{ name: 'Chicken wrap', quantity: 2, measurement: 'serving', protein: 60, fat: 30, carb: 100, calories: 1000 }],
  }]]);
  // The week is read again so "Still to eat that day" updates.
  expect(calls('get_week_summary').length).toBeGreaterThan(1);
});

test('Undo takes the log back out of Fuelin', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  await fireEvent.press(await screen.findByText('Undo'));
  expect(await screen.findByText('Taken back out')).toBeTruthy();
  expect(calls('undo_last_log')).toEqual([['undo_last_log', {}]]);
  await fireEvent.press(screen.getByText('Done'));
});

test('if Fuelin refuses, its message is shown and the box stays open', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'log_food') return { isError: true, text: 'Unknown slot' };
    return { isError: false, text: 'ok' };
  });
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  expect(await screen.findByText('Fuelin said: Unknown slot')).toBeTruthy();
  expect(screen.getByText('Log this to Fuelin?')).toBeTruthy();
});

test('if Undo fails, its message is shown and the log stays', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'undo_last_log') return { isError: true, text: 'Nothing to undo' };
    return { isError: false, text: 'ok' };
  });
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  await fireEvent.press(await screen.findByText('Undo'));
  expect(await screen.findByText('Fuelin said: Nothing to undo')).toBeTruthy();
  expect(screen.getByText('✓ Logged to Fuelin')).toBeTruthy();
});

test('a day still to come has no Log to Fuelin button', async () => {
  await openWithRecipes(TOMORROW);
  expect(screen.queryByText('📝  Log to Fuelin')).toBeNull();
});
```

## 8. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 9. Finish

Don't commit yet. Tell Claire, in simple words, what to try on the phone:

1. Open **Recipes**, pick today, and open a recipe card. Tap **📝 Log to Fuelin**.
2. Check the meal and servings, then tap **Yes, log it**. (Try it on something you really ate, or tap **Undo** straight after.)
3. Open the Fuelin app: it should be in that meal. Open **This week**: today's calories should have gone up.
4. If Fuelin shows a message like "unknown slot", copy it into the Claude thread. Fuelin may call a meal by a different name (for example "Snack 1"), and Claude will fix the meal names.

When she says it works, commit with the message "Log a recipe to Fuelin, with a confirm box and Undo" and push.
