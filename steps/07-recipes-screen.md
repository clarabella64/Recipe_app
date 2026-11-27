# Step: recipe suggestions screen

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: a Recipes tab that sends this week's "still to eat" macros and Claire's food lists to the `suggestRecipes` Firebase function (region europe-west2), shows the recipes, and lets her add them to a weekly plan saved on the phone.

## 1. Create `src/services/recipes.js` with exactly this code

```js
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { app, auth } from './firebase';

// The recipe function runs in London (europe-west2) and can take up to a minute or two.
const suggest = httpsCallable(getFunctions(app, 'europe-west2'), 'suggestRecipes', { timeout: 300000 });

export async function getRecipes({ stillToEat, daysAhead, include, exclude, dietaryPreference }) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await suggest({ stillToEat, daysAhead, include, exclude, dietaryPreference, count: 5 });
  return data.recipes;
}
```

## 2. Create `src/services/plan.js` with exactly this code

```js
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'week_plan';

// The plan is a list of { recipe, servings }.
export async function loadPlan() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function savePlan(plan) {
  await AsyncStorage.setItem(KEY, JSON.stringify(plan));
}

export async function addToPlan(recipe, servings) {
  const plan = await loadPlan();
  const next = [...plan.filter((p) => p.recipe.name !== recipe.name), { recipe, servings }];
  await savePlan(next);
  return next;
}
```

## 3. Create `src/screens/RecipesScreen.js` with exactly this code

```js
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
```

## 4. Replace everything in `App.js` with exactly this code

```js
import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import WeekScreen from './src/screens/WeekScreen';
import FoodsScreen from './src/screens/FoodsScreen';
import RecipesScreen from './src/screens/RecipesScreen';

const Tab = createBottomTabNavigator();

// Emoji tab icons, same idea as Championes.
const icon = (emoji) => ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ tabBarActiveTintColor: '#2e7d32' }}>
        <Tab.Screen name="This week" component={WeekScreen} options={{ tabBarIcon: icon('📊') }} />
        <Tab.Screen name="My foods" component={FoodsScreen} options={{ tabBarIcon: icon('🥦') }} />
        <Tab.Screen name="Recipes" component={RecipesScreen} options={{ tabBarIcon: icon('🍳') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
```

## 5. Save to GitHub

Commit all changes with the message "Recipe suggestions screen" and push to main.

## 6. Finish

Tell Claire it's done.
