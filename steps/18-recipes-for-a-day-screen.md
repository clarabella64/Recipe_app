# Step: recipes for one chosen day, part 2 (day dropdown)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire wants to choose a day of the week from a dropdown and see recipes for that day. This step adds:

- A **day dropdown** at the top of the Recipes tab ("Recipes for Wednesday 9 Dec (today) ▾"). Tapping it opens a list of the 7 days with each day's Fuelin carb level.
- A card showing **what's still to eat that day** (kcal, protein, carbs, fat).
- "Suggest recipes for this day" asks for a breakfast, lunch, dinner and snack that fit that day. Each day keeps its own recipes, saved on the phone, so switching days doesn't lose them.
- "Add to my week" now remembers which day the recipe is for, and the Shopping tab shows the day next to each recipe.

Steps 15, 16 and 17 must be done first (this uses `src/theme.js`, `src/components/ui.js`, and `dayLeft` / `dayLabel` from `src/utils/macros.js`, and the deployed function).

## 1. Let the plan remember the day, in `src/services/plan.js`

Replace the whole `addToPlan` function at the bottom of the file with:

```js
// day is the date the recipe is for, e.g. "2026-12-14" ('' for recipes added before days existed).
export async function addToPlan(recipe, servings, day = '') {
  const plan = await loadPlan();
  const same = (p) => p.recipe.name === recipe.name && (p.day || '') === day;
  const next = [...plan.filter((p) => !same(p)), { recipe, servings, day }];
  await savePlan(next);
  return next;
}
```

## 2. Send the day to the function, in `src/services/recipes.js`

Replace the whole `getRecipes` function with:

```js
// With a day, the function plans that one day (breakfast, lunch, dinner and snack).
export async function getRecipes({ stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel }) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await suggest({
    stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, count: day ? 4 : 5,
  });
  return data.recipes;
}
```

## 3. Replace the whole of `src/screens/RecipesScreen.js` with exactly this code

```js
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getWeeklyMacros } from '../services/macros';
import { loadPrefs } from '../services/preferences';
import { getRecipes } from '../services/recipes';
import { addToPlan } from '../services/plan';
import { dayLabel, dayLeft, kcal, todayISO } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills, Stepper, Tag } from '../components/ui';

const SAVED = 'recipes_by_day'; // { '2026-12-14': [recipes], ... } kept on the phone

function RecipeCard({ recipe, day }) {
  const [open, setOpen] = useState(false);
  const [servings, setServings] = useState(recipe.servings);
  const [added, setAdded] = useState(false); // false, or the servings that were added
  const m = recipe.macrosPerServing;
  const upToDate = added === servings;

  async function add() {
    await addToPlan(recipe, servings, day);
    setAdded(servings);
  }

  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)}>
        <View style={styles.metaRow}>
          <Tag label={recipe.meal} />
          <Text style={type.small}>⏱ {recipe.minutes} min · serves {recipe.servings}</Text>
        </View>
        <Text style={styles.name}>{recipe.name}</Text>
        <Text style={styles.perServing}>Per serving</Text>
        <MacroPills calories={m.calories} protein={m.protein_g} carbs={m.carbs_g} fat={m.fat_g} />
        <Text style={styles.link}>{open ? 'Hide recipe ▴' : 'Show recipe ▾'}</Text>
      </Pressable>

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

      <View style={styles.divider} />
      <View style={styles.planRow}>
        <Stepper value={servings} onChange={setServings} />
        <Text style={styles.servingsLabel}>{servings === 1 ? 'serving' : 'servings'}</Text>
        <AppButton
          small
          style={{ flex: 1 }}
          variant={upToDate ? 'secondary' : 'primary'}
          title={upToDate ? 'Added ✓' : added ? 'Update my week' : 'Add to my week'}
          onPress={upToDate ? undefined : add}
        />
      </View>
      {upToDate && (
        <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>
      )}
    </Card>
  );
}

// The day dropdown: shows the chosen day, and opens a list of the week's days when tapped.
function DayPicker({ days, date, onPick }) {
  const [open, setOpen] = useState(false);
  const today = todayISO();
  return (
    <>
      <Pressable style={styles.picker} onPress={() => setOpen(true)} accessibilityRole="button">
        <View style={{ flex: 1 }}>
          <Text style={type.small}>Recipes for</Text>
          <Text style={styles.pickerDay}>{dayLabel(date)}{date === today ? ' (today)' : ''}</Text>
        </View>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={[type.heading, { marginBottom: spacing.sm }]}>Choose a day</Text>
            {days.map((d) => (
              <Pressable
                key={d.date}
                style={[styles.option, d.date === date && styles.optionOn]}
                onPress={() => { onPick(d.date); setOpen(false); }}
              >
                <Text style={[styles.optionText, d.date < today && styles.past]}>
                  {dayLabel(d.date)}{d.date === today ? '  · today' : ''}
                </Text>
                {!!d.carbLevel && <Text style={type.small}>{d.carbLevel}</Text>}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export default function RecipesScreen() {
  const [week, setWeek] = useState(null);
  const [date, setDate] = useState(todayISO());
  const [byDay, setByDay] = useState({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SAVED).then((raw) => raw && setByDay(JSON.parse(raw)));
    getWeeklyMacros()
      .then((w) => {
        setWeek(w);
        // If today isn't in Fuelin's week, start on the first day.
        if (w.days.length && !w.days.some((d) => d.date === todayISO())) setDate(w.days[0].date);
      })
      .catch(() => setStatus('Sign in to Fuelin on the This week tab first, then come back here.'));
  }, []);

  const days = week ? week.days : [];
  const selected = days.find((d) => d.date === date);
  const left = selected ? dayLeft(selected) : null;
  const recipes = byDay[date] || [];

  async function suggest() {
    try {
      setBusy(true);
      setStatus('');
      // Read Fuelin again so anything logged since opening the app counts.
      const fresh = await getWeeklyMacros();
      setWeek(fresh);
      const d = fresh.days.find((x) => x.date === date) || selected;
      const prefs = await loadPrefs();
      const found = await getRecipes({
        day: dayLabel(d.date),
        carbLevel: d.carbLevel,
        stillToEat: dayLeft(d),
        include: prefs.include,
        exclude: prefs.exclude,
        dietaryPreference: prefs.dietaryPreference,
      });
      // Keep only this week's days, so old weeks don't pile up on the phone.
      const keep = {};
      for (const x of fresh.days) if (byDay[x.date]) keep[x.date] = byDay[x.date];
      const next = { ...keep, [date]: found };
      setByDay(next);
      AsyncStorage.setItem(SAVED, JSON.stringify(next));
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  const isError = status.startsWith('Error');

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {days.length > 0 && <DayPicker days={days} date={date} onPick={setDate} />}

      {left && (
        <Card>
          <View style={styles.metaRow}>
            <Text style={styles.leftTitle}>Still to eat that day</Text>
            {!!selected.carbLevel && <Tag label={selected.carbLevel} />}
          </View>
          <MacroPills calories={kcal(left)} protein={left.protein} carbs={left.carb} fat={left.fat} />
        </Card>
      )}

      {!!selected && (
        <AppButton
          title={busy ? 'Finding recipes…' : recipes.length ? '↻  New ideas for this day' : '✨  Suggest recipes for this day'}
          onPress={suggest}
          busy={busy}
        />
      )}
      {busy && <Text style={styles.status}>Asking Claude for a breakfast, lunch, dinner and snack. This can take a minute…</Text>}
      {!!status && <Text style={isError ? styles.error : styles.status}>{status}</Text>}

      {!!selected && recipes.length === 0 && !busy && (
        <Card style={styles.empty}>
          <Text style={styles.emptyEmoji}>🍳</Text>
          <Text style={styles.emptyTitle}>No recipes for this day yet</Text>
          <Text style={styles.emptyText}>
            Tap the button above to get a breakfast, lunch, dinner and snack that fit this day, using your foods to include and avoid.
          </Text>
        </Card>
      )}

      {recipes.map((r) => <RecipeCard key={date + r.name} recipe={r} day={date} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  status: { ...type.small, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  pickerDay: { ...type.heading, marginTop: 2 },
  chevron: { fontSize: 20, color: colors.primary },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  optionOn: { backgroundColor: colors.primarySoft },
  optionText: { ...type.body, fontWeight: '600' },
  past: { color: colors.muted, fontWeight: '400' },
  leftTitle: { ...type.body, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 40, marginBottom: spacing.sm },
  emptyTitle: { ...type.heading, marginBottom: spacing.xs },
  emptyText: { ...type.small, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  name: { ...type.heading, fontSize: 19, marginBottom: spacing.sm },
  perServing: { ...type.small, marginBottom: spacing.xs },
  link: { color: colors.primary, fontWeight: '600', marginTop: spacing.md },
  sub: { ...type.body, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.xs },
  line: { ...type.body, fontSize: 15, lineHeight: 22 },
  stepRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22, fontSize: 12, fontWeight: '700',
    color: colors.primaryDark, backgroundColor: colors.primarySoft, overflow: 'hidden',
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  servingsLabel: { ...type.small, fontSize: 14, width: 56 },
  addedNote: { ...type.small, color: colors.primaryDark, marginTop: spacing.sm },
});
```

## 4. Show the day on the Shopping tab, in `src/screens/ShoppingScreen.js`

### 4a. Add `dayLabel` to the imports

Under the line `import { buildShoppingList } from '../utils/shoppingList';` add:

```js
import { dayLabel } from '../utils/macros';
```

### 4b. Remove a recipe only from its own day

Replace this line:

```js
  const removeRecipe = (name) => { const next = plan.filter((p) => p.recipe.name !== name); setPlan(next); savePlan(next); };
```

with:

```js
  const removeRecipe = (name, day) => {
    const next = plan.filter((p) => !(p.recipe.name === name && (p.day || '') === (day || '')));
    setPlan(next);
    savePlan(next);
  };
  // Show the plan in day order.
  const sortedPlan = [...plan].sort((a, b) => (a.day || '').localeCompare(b.day || ''));
```

### 4c. Show the day next to each recipe

Replace this block:

```js
      {plan.map(({ recipe, servings }) => (
        <View key={recipe.name} style={styles.planRow}>
          <Text style={{ flex: 1 }}>{recipe.name} · {servings} servings</Text>
          <TouchableOpacity onPress={() => removeRecipe(recipe.name)}><Text style={styles.remove}>Remove</Text></TouchableOpacity>
        </View>
      ))}
```

with:

```js
      {sortedPlan.map(({ recipe, servings, day }) => (
        <View key={(day || '') + recipe.name} style={styles.planRow}>
          <Text style={{ flex: 1 }}>
            {day ? <Text style={{ fontWeight: 'bold' }}>{dayLabel(day)} · </Text> : null}
            {recipe.name} · {servings} {servings === 1 ? 'serving' : 'servings'}
          </Text>
          <TouchableOpacity onPress={() => removeRecipe(recipe.name, day)}><Text style={styles.remove}>Remove</Text></TouchableOpacity>
        </View>
      ))}
```

Change nothing else in `ShoppingScreen.js`. The shopping list itself still adds up every recipe in the plan.

## 5. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors and all tests should pass.

Then `npx expo start -c` and rescan the QR code. On the Recipes tab Claire should see:

1. "Recipes for Wednesday 9 Dec (today) ▾" at the top. Tapping it opens a list of the week's days with their carb levels. Earlier days are greyed, but can still be picked.
2. Under it, a card with what's still to eat that day.
3. "Suggest recipes for this day" gives 4 recipes: Breakfast, Lunch, Dinner and Snack.
4. Picking another day shows that day's own recipes (or the empty card). Going back to the first day still shows its recipes.
5. "Add to my week" says "Added to Wednesday 9 Dec…", and the Shopping tab shows "Wednesday 9 Dec · recipe name".

If the top says "Sign in to Fuelin on the This week tab first", sign in there, then close and reopen the app.

## 6. Commit

```bash
git add src/services/plan.js src/services/recipes.js src/screens/RecipesScreen.js src/screens/ShoppingScreen.js steps/18-recipes-for-a-day-screen.md
git commit -m "Choose a day for recipes"
git push
```

Tell Claire: "You can now pick a day on the Recipes tab and get meals for that day."
