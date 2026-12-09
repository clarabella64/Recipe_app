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
