import React, { useState } from 'react';
import { Button, ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { getWeeklyMacros } from '../services/macros';
import { loadPrefs } from '../services/preferences';
import { getRecipes } from '../services/recipes';
import { addToPlan } from '../services/plan';

function RecipeCard({ recipe }) {
  const [open, setOpen] = useState(false);
  const [servings, setServings] = useState(recipe.servings);
  const [added, setAdded] = useState(false);
  const m = recipe.macrosPerServing;
  return (
    <View style={styles.card}>
      <TouchableOpacity onPress={() => setOpen(!open)}>
        <Text style={styles.name}>{recipe.name}</Text>
        <Text style={styles.small}>{recipe.meal} · {recipe.minutes} min · serves {recipe.servings}</Text>
        <Text style={styles.macros}>
          Per serving: {m.calories} kcal · P {m.protein_g} g · C {m.carbs_g} g · F {m.fat_g} g
        </Text>
        <Text style={styles.link}>{open ? 'Hide recipe ▲' : 'Show recipe ▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View>
          <Text style={styles.sub}>Ingredients</Text>
          {recipe.ingredients.map((i, n) => (
            <Text key={n}>• {i.quantity} {i.unit} {i.item}</Text>
          ))}
          <Text style={styles.sub}>Method</Text>
          {recipe.steps.map((s, n) => <Text key={n} style={{ marginBottom: 4 }}>{n + 1}. {s}</Text>)}
        </View>
      )}
      <View style={styles.planRow}>
        <Button title="−" onPress={() => setServings(Math.max(1, servings - 1))} />
        <Text style={styles.servings}>{servings} servings</Text>
        <Button title="+" onPress={() => setServings(servings + 1)} />
        <View style={{ flex: 1 }} />
        <Button title={added ? 'Added ✓' : 'Add to plan'} onPress={async () => { await addToPlan(recipe, servings); setAdded(true); }} />
      </View>
    </View>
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

  return (
    <ScrollView style={styles.page}>
      <Button title={busy ? 'Working…' : 'Suggest recipes'} onPress={suggest} disabled={busy} />
      {!!status && <Text style={styles.status}>{status}</Text>}
      {recipes.map((r) => <RecipeCard key={r.name} recipe={r} />)}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, backgroundColor: '#fff' },
  status: { color: '#666', marginVertical: 12 },
  card: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 12, padding: 12, marginTop: 12 },
  name: { fontSize: 17, fontWeight: 'bold' },
  small: { fontSize: 12, color: '#666', marginTop: 2 },
  macros: { marginTop: 6 },
  link: { color: '#2e7d32', marginTop: 6 },
  sub: { fontWeight: 'bold', marginTop: 10, marginBottom: 4 },
  planRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
  servings: { minWidth: 90, textAlign: 'center' },
});
