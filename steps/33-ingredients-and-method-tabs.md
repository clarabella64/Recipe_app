# Step: Ingredients and Method tabs on recipes

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: on the Recipes tab Claire can't see a saved meal's full ingredient list, and on suggested recipes the ingredients and method are one long list. Now every recipe opens with **Show recipe ▾** into two tabs:

- **Ingredients**: the full list with amounts (for example "• 30 g Granola"), with a line saying how many servings it's for.
- **Method**: the numbered steps.

This works on the suggested recipes and on **Meals you already eat**. Fuelin's saved meals have foods but no steps, so their Method tab says "No method is saved in Fuelin for this one. It's a list of foods you put together." Recent foods made of several things (like "Protein shake snack") list what's in them. While a saved meal is open, the short grey summary line hides.

Steps 30, 31 and 32 must be done first.

## 1. Make a new file `src/components/RecipeDetails.js` with exactly this code

```js
// The inside of an opened recipe: two tabs, Ingredients (the full list with amounts) and Method (numbered steps).
// Used by the suggested recipes and by "Meals you already eat" on the Recipes tab.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme';

// Shows a number without long decimals: 1.5 stays 1.5, 0.3333 becomes 0.3.
const amount = (q) => (q == null || q === '' ? '' : String(Math.round(Number(q) * 10) / 10));

// One ingredient line, e.g. "• 150 g Chicken breast". Lines without an amount show just the food.
export function ingredientLine(i) {
  return '• ' + [amount(i.quantity), i.unit, i.item].filter(Boolean).join(' ');
}

// ingredients: [{ quantity, unit, item }]. steps: ['Chop it.', ...]. note: a line shown above the ingredients.
// noMethod: what Method says when there are no steps.
export default function RecipeDetails({ ingredients = [], steps = [], note, noMethod = 'No method for this one.' }) {
  const [tab, setTab] = useState('ingredients');
  const tabs = [
    { key: 'ingredients', label: 'Ingredients' },
    { key: 'method', label: 'Method' },
  ];

  return (
    <View style={styles.box}>
      <View style={styles.tabs}>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={[styles.tab, t.key === tab && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: t.key === tab }}
          >
            <Text style={[styles.tabText, t.key === tab && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'ingredients' && (
        <View style={styles.list}>
          {!!note && <Text style={styles.note}>{note}</Text>}
          {ingredients.length === 0 && <Text style={styles.note}>No ingredients listed.</Text>}
          {ingredients.map((i, n) => (
            <Text key={n} style={styles.line}>{ingredientLine(i)}</Text>
          ))}
        </View>
      )}

      {tab === 'method' && (
        <View style={styles.list}>
          {steps.length === 0 && <Text style={styles.note}>{noMethod}</Text>}
          {steps.map((s, n) => (
            <View key={n} style={styles.stepRow}>
              <Text style={styles.stepNum}>{n + 1}</Text>
              <Text style={[styles.line, { flex: 1 }]}>{s}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: spacing.md },
  tabs: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: radius.pill, padding: 3 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
  tabOn: { backgroundColor: colors.card, boxShadow: '0px 1px 4px rgba(31, 42, 36, 0.12)' },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.primaryDark },
  list: { marginTop: spacing.md, gap: 2 },
  note: { ...type.small, fontSize: 14, marginBottom: spacing.xs },
  line: { ...type.body, fontSize: 15, lineHeight: 22 },
  stepRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22, fontSize: 12, fontWeight: '700',
    color: colors.primaryDark, backgroundColor: colors.primarySoft, overflow: 'hidden',
  },
});
```

## 2. In `src/screens/RecipesScreen.js`

### 2a. Bring in the tabs

Find this:

```js
import QuickPicks from '../components/QuickPicks';
```

and replace it with:

```js
import QuickPicks from '../components/QuickPicks';
import RecipeDetails from '../components/RecipeDetails';
```

### 2b. Use the tabs when a recipe is opened

Find this:

```js
      {open && (
        <View>
          <Text style={styles.sub}>Ingredients</Text>
          {recipe.ingredients.map((i, n) => (
            <Text key={n} style={styles.line}>• {i.quantity} {i.unit} {i.item}</Text>
          ))}
          <Text style={styles.sub}>Method</Text>
          {recipe.steps.map((s, n) => (
            <View key={n} style={styles.stepRow}>
              <Text style={styles.stepNum}>{n + 1}</Text>
              <Text style={[styles.line, { flex: 1 }]}>{s}</Text>
            </View>
          ))}
        </View>
      )}
```

and replace it with:

```js
      {open && (
        <RecipeDetails
          ingredients={recipe.ingredients}
          steps={recipe.steps}
          note={`For ${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}`}
        />
      )}
```

### 2c. Remove the styles that moved into the tabs

Find this:

```js
  sub: { ...type.body, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.xs },
  line: { ...type.body, fontSize: 15, lineHeight: 22 },
  stepRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22, fontSize: 12, fontWeight: '700',
    color: colors.primaryDark, backgroundColor: colors.primarySoft, overflow: 'hidden',
  },
  divider:
```

and replace it with:

```js
  divider:
```

## 3. Replace everything in `src/components/QuickPicks.js` with exactly this code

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
import RecipeDetails from './RecipeDetails';

const OPEN_KEY = 'quick_picks_open';
const TABS = [{ key: 'saved', label: 'Saved meals' }, { key: 'recent', label: 'Recent foods' }];

// One saved meal or recent food: name, what's in it, macros, and its buttons.
// Tap it to open the full ingredients (with amounts) and the Method tab.
function Pick({ pick, kind, day, onLog }) {
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);

  // A saved meal works like a recipe (with Fuelin's amounts). A recent food only has the names of what's in it.
  const recipe = kind === 'saved' ? savedMealToRecipe(pick) : null;
  const ingredients = recipe ? recipe.ingredients : (pick.bundledItems || []).map((item) => ({ item }));
  const servingsNote = recipe && recipe.servings > 1 ? `For all ${recipe.servings} servings` : '';
  const what = recipe
    ? (pick.foods || []).map((f) => f.name).join(', ')
    : (pick.bundledItems || []).join(', ') || [pick.brand, pick.amount].filter(Boolean).join(' · ');
  const m = recipe
    ? { calories: recipe.macrosPerServing.calories, protein: recipe.macrosPerServing.protein_g, carb: recipe.macrosPerServing.carbs_g, fat: recipe.macrosPerServing.fat_g }
    : { calories: Math.round(pick.calories || 0), protein: Math.round(pick.protein), carb: Math.round(pick.carb), fat: Math.round(pick.fat) };

  async function add() {
    await addToPlan(recipe, recipe.servings, day);
    setAdded(true);
  }

  return (
    <View style={styles.pick}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button">
        <Text style={styles.name}>{pick.name}</Text>
        {!!what && !open && <Text style={styles.what} numberOfLines={2}>{what}</Text>}
        <MacroPills calories={m.calories} protein={m.protein} carbs={m.carb} fat={m.fat} />
        {ingredients.length > 0 && <Text style={styles.link2}>{open ? 'Hide recipe ▴' : 'Show recipe ▾'}</Text>}
      </Pressable>
      {open && (
        <RecipeDetails
          ingredients={ingredients}
          note={servingsNote}
          noMethod="No method is saved in Fuelin for this one. It's a list of foods you put together."
        />
      )}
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
  link2: { color: colors.primary, fontWeight: '600', marginTop: spacing.sm },
  error: { color: colors.danger, marginTop: spacing.sm },
});
```

## 4. Tests

### 4a. Make a new file `src/components/RecipeDetails.test.js` with exactly this code

```js
// Unit tests for the Ingredients / Method tabs (src/components/RecipeDetails.js).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipeDetails, { ingredientLine } from './RecipeDetails';

test('ingredientLine shows the amount, unit and food, and skips what is missing', () => {
  expect(ingredientLine({ quantity: 150, unit: 'g', item: 'Chicken breast' })).toBe('• 150 g Chicken breast');
  expect(ingredientLine({ quantity: 0.33333, unit: 'tsp', item: 'Salt' })).toBe('• 0.3 tsp Salt');
  expect(ingredientLine({ item: 'Creatine' })).toBe('• Creatine');
});

test('starts on Ingredients with its note, and Method shows numbered steps', async () => {
  await render(
    <RecipeDetails ingredients={[{ quantity: 1, unit: 'pcs', item: 'Onion' }]} steps={['Chop it.', 'Cook it.']} note="For 2 servings" />
  );
  expect(screen.getByRole('tab', { name: 'Ingredients', selected: true })).toBeTruthy();
  expect(screen.getByText('For 2 servings')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByRole('tab', { name: 'Method', selected: true })).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();
  expect(screen.getByText('Cook it.')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Ingredients'));
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
});

test('says so when there are no ingredients or no method', async () => {
  await render(<RecipeDetails noMethod="No method saved." />);
  expect(screen.getByText('No ingredients listed.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('No method saved.')).toBeTruthy();
});
```

### 4b. In `tests/functional/recipes.test.js`

#### Update the Show recipe test

Find this:

```js
test('Show recipe opens the ingredients and numbered method, and Hide recipe closes them', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Show recipe ▾')[0]);
  expect(screen.getByText('Ingredients')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  expect(screen.getByText('Chop it.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide recipe ▴'));
  expect(screen.queryByText('Ingredients')).toBeNull();
});
```

and replace it with:

```js
test('Show recipe opens an Ingredients tab, Method shows the numbered steps, and Hide recipe closes them', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Show recipe ▾')[0]);
  expect(screen.getByRole('tab', { name: 'Ingredients', selected: true })).toBeTruthy();
  expect(screen.getByText('For 1 serving')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  expect(screen.queryByText('Chop it.')).toBeNull();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Chop it.')).toBeTruthy();
  expect(screen.getByText('Cook it.')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Hide recipe ▴'));
  expect(screen.queryByText('Ingredients')).toBeNull();
  expect(screen.queryByText('Method')).toBeNull();
});
```

### 4c. Replace everything in `tests/functional/quickPicks.test.js` with exactly this code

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
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run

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
  expect(await screen.findByText('⭐  Meals you already eat', {}, { timeout: 10000 })).toBeTruthy(); // first test: give the screen time to load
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

test('Show recipe on a saved meal lists its foods with amounts, and Method says no method is saved', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('• 30 g Granola')).toBeTruthy();
  expect(screen.getByText('• 230 g Fage 0% Greek Yogurt')).toBeTruthy();
  expect(screen.queryByText('Granola, Fage 0% Greek Yogurt')).toBeNull(); // the short summary hides while open
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('No method is saved in Fuelin for this one. It\'s a list of foods you put together.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide recipe ▴'));
  expect(screen.getByText('Granola, Fage 0% Greek Yogurt')).toBeTruthy();
});

test('a recent food made of several things lists them; a single food has no Show recipe', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getAllByText('Show recipe ▾')).toHaveLength(1); // the shake has bundled items, the bagel doesn't
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('• creatine')).toBeTruthy();
  expect(screen.getByText('• phd diet whey vanilla')).toBeTruthy();
});

test('a saved meal made for several servings says the amounts are for all of them', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'get_saved_meals') return fuelinOk({ savedMeals: [{ ...SAVED_MEALS.savedMeals[0], servings: 2 }] });
    return fuelinOk({ foods: [] });
  });
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('For all 2 servings')).toBeTruthy();
});
```

### 4d. In `tests/functional/logging.test.js`

This gives the first test more time on a fresh run (it was close to the limit on a new copy of the app).

#### Find the recipes mock

Find this:

```js
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
```

and replace it with:

```js
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run
```

#### And the wait for today

Find this:

```js
  await screen.findByText(`${dayLabel(TODAY)} (today)`, {}, { timeout: 5000 });
```

and replace it with:

```js
  await screen.findByText(`${dayLabel(TODAY)} (today)`, {}, { timeout: 10000 });
```

### 4e. In `tests/functional/trends.test.js`

The same extra time.

#### Find the navigation mock

Find this:

```js
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));
```

and replace it with:

```js
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run
```

#### And the first wait

Find this:

```js
  expect(await screen.findByText('📈  Trends', {}, { timeout: 5000 })).toBeTruthy(); // first test: give the screen time to load
```

and replace it with:

```js
  expect(await screen.findByText('📈  Trends', {}, { timeout: 10000 })).toBeTruthy(); // first test: give the screen time to load
```

## 5. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 6. Finish

Don't commit yet. Tell Claire, in simple words, what to try on the phone:

1. Open **Recipes** and tap **Show recipe ▾** on a suggested recipe. You should see **Ingredients** with amounts. Tap **Method** for the steps.
2. Open **⭐ Meals you already eat** and tap **Show recipe ▾** on a saved meal, like Chicken arribeta. All its foods show with amounts. Its Method tab says no method is saved in Fuelin.

When she says it works, commit with the message "Ingredients and Method tabs on recipes and saved meals" and push.
