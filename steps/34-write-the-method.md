# Step: Claude writes the method for saved meals

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Fuelin's saved meals only have a list of foods, so their **Method** tab was empty. Now it has a **✨ Write the method with Claude** button. Claude writes short steps from that meal's ingredients and amounts, and the app keeps them on the phone, so each meal is only written once (no cost after that). The steps say "Written by Claude from your ingredients."

How: a new Cloud Function `writeMethod` (in London, europe-west2, like the others) asks Claude, using the same Anthropic key as the recipes. Nothing is asked until Claire taps the button. If her Anthropic account has reached its monthly limit, the app says so in plain words instead of a code.

Suggested recipes already come with their own method, so they don't change.

Step 33 must be done first.

## 1. In `functions/index.js`

### 1a. Name the new function at the top

Find this:

```js
// askCoach: the nutrition coach chat, further down.
```

and replace it with:

```js
// askCoach: the nutrition coach chat, further down.
// writeMethod: writes the cooking steps for a saved meal that only has ingredients, at the end.
```

### 1b. Add the new function at the very end of the file

Find this:

```js
    throw new HttpsError('deadline-exceeded', 'That took too long. Try a shorter question.');
  },
);
```

and replace it with:

```js
    throw new HttpsError('deadline-exceeded', 'That took too long. Try a shorter question.');
  },
);

// writeMethod: writes cooking steps for a meal that only has a list of foods (a Fuelin saved meal).
// The app saves the answer on the phone, so each meal is only written once.
const Method = z.object({ steps: z.array(z.string()) });

// Called from the app with { name, servings, ingredients: [{ quantity, unit, item }] }. Returns { steps: [...] }.
exports.writeMethod = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, region: 'europe-west2' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const { name = '', servings = 1, ingredients = [] } = request.data || {};
    if (!Array.isArray(ingredients) || ingredients.length === 0) {
      throw new HttpsError('invalid-argument', 'There are no ingredients to write a method from.');
    }
    const list = ingredients
      .slice(0, 40)
      .map((i) => `- ${[i.quantity, i.unit, i.item].filter((x) => x != null && x !== '').join(' ')}`)
      .join('\n');

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 8000,
      output_config: { effort: 'low', format: zodOutputFormat(Method) },
      messages: [{
        role: 'user',
        content:
          `Write a short, clear method for "${String(name).slice(0, 100)}" (${Number(servings) || 1} serving(s)), ` +
          'for a home cook in the UK. Use only these ingredients, in these amounts:\n' +
          list +
          '\nGive 3 to 8 numbered-style steps as plain sentences (no numbers at the start), with times and ' +
          'temperatures in °C where useful. If something is ready to eat (like yoghurt or a ready meal), ' +
          'just say how to put it together or heat it.',
      }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      logger.warn('No method returned', { stop_reason: response.stop_reason });
      throw new HttpsError('unavailable', 'No method came back. Try again.');
    }
    return response.parsed_output; // { steps: [...] }
  },
);
```

## 2. Make a new file `functions/writeMethod.test.js` with exactly this code

```js
// Unit tests for the writeMethod Cloud Function (functions/index.js), with Anthropic mocked so nothing leaves the machine.
const mockParse = jest.fn();
jest.mock('@anthropic-ai/sdk', () => ({
  Anthropic: jest.fn(() => ({ messages: { parse: mockParse } })),
}));
jest.mock('firebase-functions/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn() }));

process.env.ANTHROPIC_API_KEY = 'test-key';
const { Anthropic } = require('@anthropic-ai/sdk');
const { writeMethod } = require('./index');

const auth = { uid: 'u1' };
const write = (data) => writeMethod.run({ data, auth });
const prompt = () => mockParse.mock.calls[0][0].messages[0].content;
const MEAL = { name: 'Chicken curry', servings: 1, ingredients: [{ quantity: 150, unit: 'g', item: 'Chicken breast' }, { item: 'Paneer' }] };

beforeEach(() => {
  jest.clearAllMocks();
  mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: { steps: ['Heat the rice.', 'Serve.'] } });
});

test('refuses callers who are not signed in to Firebase', async () => {
  await expect(writeMethod.run({ data: MEAL })).rejects.toMatchObject({ code: 'unauthenticated' });
  expect(mockParse).not.toHaveBeenCalled();
});

test('refuses a meal with no ingredients', async () => {
  await expect(write({ name: 'Empty' })).rejects.toMatchObject({ code: 'invalid-argument' });
  await expect(write({ name: 'Odd', ingredients: 'rice' })).rejects.toMatchObject({ code: 'invalid-argument' });
  expect(mockParse).not.toHaveBeenCalled();
});

test('uses the secret key and Opus at low effort, sends the meal and its ingredients, and returns the steps', async () => {
  expect(await write(MEAL)).toEqual({ steps: ['Heat the rice.', 'Serve.'] });
  expect(Anthropic).toHaveBeenCalledWith({ apiKey: 'test-key' });
  expect(mockParse.mock.calls[0][0]).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 8000 });
  expect(mockParse.mock.calls[0][0].output_config.effort).toBe('low');
  expect(mockParse.mock.calls[0][0].output_config.format).toBeDefined();
  expect(prompt()).toContain('"Chicken curry" (1 serving(s))');
  expect(prompt()).toContain('- 150 g Chicken breast');
  expect(prompt()).toContain('- Paneer');
});

test('a missing servings count is sent as 1', async () => {
  await write({ name: 'Bowl', servings: 'lots', ingredients: [{ item: 'Oats' }] });
  expect(prompt()).toContain('"Bowl" (1 serving(s))');
});

test('says to try again when Claude refuses or sends nothing', async () => {
  mockParse.mockResolvedValue({ stop_reason: 'refusal', parsed_output: null });
  await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable' });
  mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: null });
  await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable' });
});
```

## 3. In `src/services/recipes.js`

### 3a. Add the call to the new function at the end

Find this:

```js
  return data.recipes;
}
```

and replace it with:

```js
  return data.recipes;
}

// Asks the writeMethod Cloud Function (also in London) to write cooking steps for a meal from its ingredients.
const method = httpsCallable(getFunctions(app, 'europe-west2'), 'writeMethod', { timeout: 120000 });

// meal: { name, servings, ingredients: [{ quantity, unit, item }] }. Returns the steps, or [] if none came back.
export async function writeMethodSteps({ name, servings, ingredients }) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await method({ name, servings, ingredients });
  return (data && data.steps) || [];
}
```

## 4. Make a new file `src/services/method.js` with exactly this code

```js
// A saved meal's method: Claude writes it from the ingredients (through the writeMethod Cloud Function),
// and it's kept on the phone, so each meal's method is only written once.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { writeMethodSteps } from './recipes';

const KEY = 'saved_meal_methods'; // { 'meal id or name': ['step 1', ...] }

// The key a meal's method is kept under: Fuelin's id if it has one, otherwise its name.
export const methodKey = (meal) => meal.id || meal.name;

// Every method written so far.
export async function loadMethods() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : {};
}

// Asks Claude for a method from the meal's ingredients, saves it, and returns the steps.
// recipe: the meal as savedMealToRecipe makes it. key: methodKey(meal).
export async function writeMethod(recipe, key) {
  const steps = await writeMethodSteps({ name: recipe.name, servings: recipe.servings, ingredients: recipe.ingredients });
  if (steps.length === 0) throw new Error('No method came back. Try again.');
  const all = await loadMethods();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...all, [key]: steps }));
  return steps;
}

// Turns a Cloud Function error into a plain message, e.g. when the Anthropic account has run out of credit.
export function methodError(e) {
  const msg = (e && e.message) || '';
  if (/credit|billing|limit|quota|429|resource-exhausted/i.test(msg)) {
    return 'Claude can\'t write it right now: your Anthropic account may have reached its monthly limit. Try again later.';
  }
  return 'Could not write the method: ' + (msg || 'something went wrong') + '.';
}
```

## 5. Replace everything in `src/components/RecipeDetails.js` with exactly this code

```js
// The inside of an opened recipe: two tabs, Ingredients (the full list with amounts) and Method (numbered steps).
// Used by the suggested recipes and by "Meals you already eat" on the Recipes tab.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import { AppButton } from './ui';

// Shows a number without long decimals: 1.5 stays 1.5, 0.3333 becomes 0.3.
const amount = (q) => (q == null || q === '' ? '' : String(Math.round(Number(q) * 10) / 10));

// One ingredient line, e.g. "• 150 g Chicken breast". Lines without an amount show just the food.
export function ingredientLine(i) {
  return '• ' + [amount(i.quantity), i.unit, i.item].filter(Boolean).join(' ');
}

// ingredients: [{ quantity, unit, item }]. steps: ['Chop it.', ...]. note: a line shown above the ingredients.
// noMethod: what Method says when there are no steps. methodNote: a line shown above the steps.
// onWriteMethod: if given, Method offers a "Write the method" button when there are no steps.
// writing: true while the method is being written. methodError: a message to show under the button.
export default function RecipeDetails({
  ingredients = [], steps = [], note, noMethod = 'No method for this one.', methodNote, onWriteMethod, writing, methodError,
}) {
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
          {steps.length === 0 && !!onWriteMethod && (
            <AppButton
              small
              variant="secondary"
              title={writing ? 'Writing the method…' : '✨  Write the method with Claude'}
              busy={writing}
              onPress={onWriteMethod}
            />
          )}
          {!!methodError && <Text style={styles.error}>{methodError}</Text>}
          {steps.length > 0 && !!methodNote && <Text style={styles.note}>{methodNote}</Text>}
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
  error: { color: colors.danger, marginTop: spacing.sm },
  line: { ...type.body, fontSize: 15, lineHeight: 22 },
  stepRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22, fontSize: 12, fontWeight: '700',
    color: colors.primaryDark, backgroundColor: colors.primarySoft, overflow: 'hidden',
  },
});
```

## 6. Replace everything in `src/components/QuickPicks.js` with exactly this code

```js
// "Meals you already eat" on the Recipes tab: Claire's saved meals and recent foods from Fuelin, as quick picks.
// Any of them can be logged to the chosen day (after "Yes, log it"), and saved meals can be added to the week.
// It's closed until Claire opens it (the app remembers), so Recipes stays quick.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRecentFoods, getSavedMeals } from '../services/quickPicks';
import { loadMethods, methodError, methodKey, writeMethod } from '../services/method';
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
// Tap it to open the full ingredients (with amounts) and the Method tab. A saved meal has no method in Fuelin,
// so Claude can write one (savedSteps: the one written before; onWritten(key, steps) keeps a new one).
function Pick({ pick, kind, day, onLog, savedSteps, onWritten }) {
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [writeError, setWriteError] = useState('');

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

  // Asks Claude for the method once; it's kept on the phone after that.
  async function write() {
    try {
      setWriting(true);
      setWriteError('');
      const key = methodKey(pick);
      onWritten(key, await writeMethod(recipe, key));
    } catch (e) {
      setWriteError(methodError(e));
    } finally {
      setWriting(false);
    }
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
          steps={recipe ? savedSteps : []}
          noMethod={recipe
            ? 'Fuelin doesn\'t keep a method for saved meals. Claude can write one from these ingredients.'
            : 'There\'s no method for this one.'}
          methodNote="Written by Claude from your ingredients."
          onWriteMethod={recipe ? write : undefined}
          writing={writing}
          methodError={writeError}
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
  const [methods, setMethods] = useState({}); // methods Claude has written for saved meals, by meal

  // Open it again if it was open last time.
  useEffect(() => {
    AsyncStorage.getItem(OPEN_KEY).then((v) => setOpen(v === 'yes'));
  }, []);

  // Reads both lists from Fuelin.
  const load = useCallback(() => {
    loadMethods().then(setMethods).catch(() => {});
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
            <Pick
              key={tab + (p.id || p.name) + n}
              pick={p}
              kind={tab}
              day={day}
              onLog={(pick, kind) => setLogging({ pick, kind })}
              savedSteps={methods[methodKey(p)] || []}
              onWritten={(key, steps) => setMethods((m) => ({ ...m, [key]: steps }))}
            />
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

## 7. Tests

### 7a. Replace everything in `src/services/recipes.test.js` with exactly this code

```js
// Unit tests for the app side of the recipe function call (src/services/recipes.js).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { getRecipes, writeMethodSteps } from './recipes';

// Mocks (Jest moves these above the imports).
const mockCall = jest.fn();
const mockAuth = { currentUser: null };
jest.mock('firebase/functions', () => ({
  getFunctions: jest.fn(() => 'fns'),
  httpsCallable: jest.fn(() => (...a) => mockCall(...a)),
}));
jest.mock('firebase/auth', () => ({ signInAnonymously: jest.fn(async () => { mockAuth.currentUser = { uid: 'anon' }; }) }));
jest.mock('./firebase', () => ({ app: 'app', get auth() { return mockAuth; } }));


const base = { stillToEat: { protein: 100, carb: 200, fat: 50 }, include: ['rice'], exclude: ['fish'], dietaryPreference: 'omnivore' };

beforeEach(() => {
  mockCall.mockReset().mockResolvedValue({ data: { recipes: [{ name: 'Chilli' }] } });
  signInAnonymously.mockClear();
  mockAuth.currentUser = null;
});

test('calls suggestRecipes in europe-west2 with a 5 minute timeout', () => {
  expect(getFunctions).toHaveBeenCalledWith('app', 'europe-west2');
  expect(httpsCallable).toHaveBeenCalledWith('fns', 'suggestRecipes', { timeout: 300000 });
});

test('signs in anonymously first when nobody is signed in', async () => {
  await getRecipes(base);
  expect(signInAnonymously).toHaveBeenCalledWith(mockAuth);
});

test('does not sign in again when already signed in', async () => {
  mockAuth.currentUser = { uid: 'x' };
  await getRecipes(base);
  expect(signInAnonymously).not.toHaveBeenCalled();
});

test('without a day, asks for 5 mixed recipes', async () => {
  await getRecipes({ ...base, daysAhead: 4 });
  expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({ daysAhead: 4, count: 5, dinnerOptions: 1 }));
});

test('with a day, sends the day settings and asks for 3 meals plus the dinners', async () => {
  await getRecipes({ ...base, day: 'Monday 14 Dec', carbLevel: 'low carb', cuisines: ['Mexican'], spice: 'hot', dinnerOptions: 3 });
  expect(mockCall).toHaveBeenCalledWith({
    ...base, daysAhead: undefined, day: 'Monday 14 Dec', carbLevel: 'low carb',
    cuisines: ['Mexican'], spice: 'hot', dinnerOptions: 3, count: 6,
  });
});

test('dinnerOptions defaults to 1, so a day asks for 4 recipes', async () => {
  await getRecipes({ ...base, day: 'Monday 14 Dec' });
  expect(mockCall.mock.calls[0][0].count).toBe(4);
});

test('returns the recipes list from the function', async () => {
  expect(await getRecipes(base)).toEqual([{ name: 'Chilli' }]);
});

test('writeMethodSteps calls writeMethod in europe-west2 with a 2 minute timeout and returns the steps', async () => {
  expect(httpsCallable).toHaveBeenCalledWith('fns', 'writeMethod', { timeout: 120000 });
  mockCall.mockResolvedValue({ data: { steps: ['Mix.'] } });
  const meal = { name: 'Bowl', servings: 1, ingredients: [{ item: 'Oats' }] };
  expect(await writeMethodSteps(meal)).toEqual(['Mix.']);
  expect(signInAnonymously).toHaveBeenCalled();
  expect(mockCall).toHaveBeenCalledWith(meal);
  mockCall.mockResolvedValue({ data: null });
  mockAuth.currentUser = { uid: 'anon' };
  signInAnonymously.mockClear();
  expect(await writeMethodSteps(meal)).toEqual([]);
  expect(signInAnonymously).not.toHaveBeenCalled();
});
```

### 7b. Make a new file `src/services/method.test.js` with exactly this code

```js
// Unit tests for writing a saved meal's method and keeping it on the phone (src/services/method.js).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { writeMethodSteps } from './recipes';
import { loadMethods, methodError, methodKey, writeMethod } from './method';

jest.mock('./recipes', () => ({ writeMethodSteps: jest.fn() }));

const RECIPE = { name: 'Curry', servings: 2, ingredients: [{ item: 'Rice', quantity: 100, unit: 'g' }] };

beforeEach(async () => {
  writeMethodSteps.mockReset().mockResolvedValue(['Cook the rice.', 'Serve.']);
  await AsyncStorage.clear();
});

test('methodKey uses the Fuelin id, or the name when there is none', () => {
  expect(methodKey({ id: 'm1', name: 'Curry' })).toBe('m1');
  expect(methodKey({ name: 'Curry' })).toBe('Curry');
});

test('sends the meal, and keeps the steps on the phone', async () => {
  expect(await loadMethods()).toEqual({});
  expect(await writeMethod(RECIPE, 'm1')).toEqual(['Cook the rice.', 'Serve.']);
  expect(writeMethodSteps).toHaveBeenCalledWith({ name: 'Curry', servings: 2, ingredients: RECIPE.ingredients });
  expect(await loadMethods()).toEqual({ m1: ['Cook the rice.', 'Serve.'] });
  await writeMethod(RECIPE, 'm2');
  expect(Object.keys(await loadMethods())).toEqual(['m1', 'm2']);
});

test('an empty answer is an error and nothing is saved', async () => {
  writeMethodSteps.mockResolvedValue([]);
  await expect(writeMethod(RECIPE, 'm1')).rejects.toThrow('No method came back. Try again.');
  expect(await loadMethods()).toEqual({});
});

test('methodError explains a used-up Anthropic account in plain words', () => {
  expect(methodError(new Error('Your credit balance is too low'))).toMatch(/reached its monthly limit/);
  expect(methodError(new Error('resource-exhausted'))).toMatch(/reached its monthly limit/);
  expect(methodError(new Error('deadline-exceeded'))).toBe('Could not write the method: deadline-exceeded.');
  expect(methodError({})).toBe('Could not write the method: something went wrong.');
});
```

### 7c. Replace everything in `src/components/RecipeDetails.test.js` with exactly this code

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

test('with onWriteMethod and no steps, Method offers a button, shows progress and any error', async () => {
  const onWrite = jest.fn();
  const view = await render(<RecipeDetails ingredients={[{ item: 'Oats' }]} noMethod="None yet." onWriteMethod={onWrite} />);
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(onWrite).toHaveBeenCalled();
  await view.rerender(<RecipeDetails ingredients={[{ item: 'Oats' }]} onWriteMethod={onWrite} writing methodError="Out of credit." />);
  expect(screen.getByText('Writing the method…')).toBeTruthy();
  expect(screen.getByText('Out of credit.')).toBeTruthy();
});

test('steps with a methodNote show the note above them, and no button', async () => {
  await render(<RecipeDetails steps={['Mix.']} methodNote="Written by Claude." onWriteMethod={jest.fn()} />);
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Written by Claude.')).toBeTruthy();
  expect(screen.getByText('Mix.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
});
```

### 7d. Replace everything in `tests/functional/quickPicks.test.js` with exactly this code

```js
// Functional tests for "Meals you already eat" on the Recipes tab: saved meals and recent foods from Fuelin,
// logging one (only after "Yes, log it"), and adding a saved meal to the week. Fuelin is faked.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { loadPlan } from '../../src/services/plan';
import { loadMethods, writeMethod } from '../../src/services/method';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, TOMORROW, fuelinOk } from './fixtures';
import { RECENT_FOODS, SAVED_MEALS } from './quickPicksFixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
// The method-writing Cloud Function is faked; the key and error helpers behave like the real ones.
jest.mock('../../src/services/method', () => ({
  loadMethods: jest.fn(),
  writeMethod: jest.fn(),
  methodKey: (meal) => meal.id || meal.name,
  methodError: (e) => 'Could not write the method: ' + e.message + '.',
}));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run

const calls = (name) => callTool.mock.calls.filter((c) => c[0] === name);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  loadMethods.mockResolvedValue({});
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

test('Show recipe on a saved meal lists its foods with amounts, and Method offers to write one', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('• 30 g Granola')).toBeTruthy();
  expect(screen.getByText('• 230 g Fage 0% Greek Yogurt')).toBeTruthy();
  expect(screen.queryByText('Granola, Fage 0% Greek Yogurt')).toBeNull(); // the short summary hides while open
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Fuelin doesn\'t keep a method for saved meals. Claude can write one from these ingredients.')).toBeTruthy();
  expect(screen.getByText('✨  Write the method with Claude')).toBeTruthy();
  expect(writeMethod).not.toHaveBeenCalled(); // only when tapped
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

test('Write the method asks Claude once with the meal\'s ingredients and shows the steps', async () => {
  writeMethod.mockResolvedValue(['Spoon the yoghurt into a bowl.', 'Top with the granola.']);
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(await screen.findByText('Top with the granola.')).toBeTruthy();
  expect(screen.getByText('Written by Claude from your ingredients.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
  expect(writeMethod).toHaveBeenCalledTimes(1);
  const [recipeSent, key] = writeMethod.mock.calls[0];
  expect(key).toBe('m1');
  expect(recipeSent.name).toBe('Breakfast');
  expect(recipeSent.ingredients[0]).toEqual({ item: 'Granola', quantity: 30, unit: 'g', aisle: 'Other' });
});

test('a method written before is shown straight away, without asking Claude again', async () => {
  loadMethods.mockResolvedValue({ m1: ['Mix it all together.'] });
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  expect(await screen.findByText('Mix it all together.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
  expect(writeMethod).not.toHaveBeenCalled();
});

test('if Claude can\'t write the method, the reason is shown and the button stays', async () => {
  writeMethod.mockRejectedValue(new Error('No method came back. Try again'));
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(await screen.findByText('Could not write the method: No method came back. Try again.')).toBeTruthy();
  expect(screen.getByText('✨  Write the method with Claude')).toBeTruthy();
});

test('a recent food has no Write the method button', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('There\'s no method for this one.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
});
```

## 8. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 9. Put the new function online

Tell Claire to run this in the Mac Terminal app, in the Recipe_app folder (it only adds `writeMethod` and leaves the other functions as they are):

```
firebase deploy --only functions:writeMethod
```

It should finish with "Deploy complete!".

## 10. Finish

Don't commit yet. Tell Claire, in simple words, what to try on the phone:

1. Open **Recipes**, then **⭐ Meals you already eat**, and tap **Show recipe ▾** on a saved meal.
2. Tap **Method**, then **✨ Write the method with Claude**. After a few seconds the steps appear.
3. Close and open it again: the steps are still there, and Claude isn't asked again.
4. If it says your Anthropic account may have reached its monthly limit, raise the limit in the Anthropic Console (console.anthropic.com, under Settings, then Limits or Billing) and try again. The recipe suggestions and Coach use the same account.

When she says it works, commit with the message "Claude writes the method for saved meals" and push.
