# Step: a fresh look, part 2 (Recipes screen)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: the Recipes screen is where Claire spends most time, so it gets the new look first. It uses the pieces from step 15 (`src/theme.js` and `src/components/ui.js`), which must already exist. What changes:

- "Suggest recipes" becomes one big green rounded button, with a spinner while it works, and a friendly message before the first search.
- Each recipe is a white card: a meal label (e.g. Breakfast), the time, the name, and coloured pills for kcal, protein, carbs and fat.
- The small blue − and + buttons become one neat − 2 + control, and it says "1 serving" (not "1 servings").
- "Add to plan" becomes "Add to my week", and once pressed it says where the recipe went: "Added. The ingredients are on your Shopping list." If Claire changes the servings after adding, the button turns into "Update my week".

How the screen fetches recipes does not change.

## 1. Replace the whole of `src/screens/RecipesScreen.js` with exactly this code

```js
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getWeeklyMacros } from '../services/macros';
import { loadPrefs } from '../services/preferences';
import { getRecipes } from '../services/recipes';
import { addToPlan } from '../services/plan';
import { colors, spacing, type } from '../theme';
import { AppButton, Card, MacroPills, Stepper, Tag } from '../components/ui';

function RecipeCard({ recipe }) {
  const [open, setOpen] = useState(false);
  const [servings, setServings] = useState(recipe.servings);
  const [added, setAdded] = useState(false); // false, or the servings that were added
  const m = recipe.macrosPerServing;
  const upToDate = added === servings;

  async function add() {
    await addToPlan(recipe, servings);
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
      {upToDate && <Text style={styles.addedNote}>Added. The ingredients are on your Shopping list.</Text>}
    </Card>
  );
}

export default function RecipesScreen() {
  const [recipes, setRecipes] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function suggest() {
    try {
      setBusy(true);
      setStatus('Reading your week and foods…');
      const week = await getWeeklyMacros();
      const prefs = await loadPrefs();
      setStatus('Asking Claude for recipes. This can take a minute…');
      setRecipes(await getRecipes({
        stillToEat: week.stillToEat,
        daysAhead: week.daysAhead,
        include: prefs.include,
        exclude: prefs.exclude,
        dietaryPreference: prefs.dietaryPreference,
      }));
      setStatus('');
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  const isError = status.startsWith('Error');

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <AppButton title={busy ? 'Finding recipes…' : '✨  Suggest recipes'} onPress={suggest} busy={busy} />
      {!!status && <Text style={isError ? styles.error : styles.status}>{status}</Text>}

      {recipes.length === 0 && !busy && !status && (
        <Card style={styles.empty}>
          <Text style={styles.emptyEmoji}>🍳</Text>
          <Text style={styles.emptyTitle}>No recipes yet</Text>
          <Text style={styles.emptyText}>
            Tap Suggest recipes to get meals that fit the macros you still need this week, using your foods to include and avoid.
          </Text>
        </Card>
      )}

      {recipes.map((r) => <RecipeCard key={r.name} recipe={r} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  status: { ...type.small, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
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

## 2. Check it

Claire runs these in the Mac **Terminal** app, from the project folder:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors. `npm test` should say all tests passed.

Then start the app with `npx expo start -c` and rescan the QR code on the phone. On the Recipes tab, Claire should see:

1. A friendly "No recipes yet" card under a big green "Suggest recipes" button.
2. After tapping it, a spinner on the button, then white recipe cards with coloured macro pills.
3. Tapping − and + changes the number, and it says "1 serving" or "2 servings".
4. Tapping "Add to my week" turns it into a pale green "Added ✓" with a line saying the ingredients are on the Shopping list. The Shopping tab shows the recipe.

## 3. Commit

```bash
git add src/screens/RecipesScreen.js steps/16-recipes-makeover.md
git commit -m "Give the Recipes screen the new look"
git push
```

Tell Claire: "The Recipes screen has its new look. Send a screenshot if anything looks squashed or odd."
