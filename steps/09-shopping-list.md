# Step: weekly shopping list

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: a Shopping tab that shows the recipes Claire added to her plan, then one merged shopping list grouped by aisle, with tick-boxes saved on the phone.

## 1. Create `src/utils/shoppingList.js` with exactly this code

```js
// plan = [{ recipe, servings }]: the recipes picked, with how many servings to make.
// Scales each recipe, merges the same ingredient across recipes, and groups by aisle.
export function buildShoppingList(plan) {
  const merged = new Map();
  for (const { recipe, servings } of plan) {
    const factor = servings / (recipe.servings || 1);
    for (const ing of recipe.ingredients) {
      const key = `${ing.item.trim().toLowerCase()}|${ing.unit.trim().toLowerCase()}`;
      const existing = merged.get(key);
      if (existing) existing.quantity += ing.quantity * factor;
      else merged.set(key, { ...ing, key, quantity: ing.quantity * factor });
    }
  }
  const byAisle = {};
  for (const ing of merged.values()) {
    ing.quantity = Math.round(ing.quantity * 10) / 10;
    (byAisle[ing.aisle || 'Other'] = byAisle[ing.aisle || 'Other'] || []).push(ing);
  }
  return byAisle; // e.g. { 'Fruit & veg': [...], Dairy: [...] }
}
```

## 2. Create `src/screens/ShoppingScreen.js` with exactly this code

```js
import React, { useCallback, useState } from 'react';
import { Button, ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadPlan, savePlan } from '../services/plan';
import { buildShoppingList } from '../utils/shoppingList';

const TICKS = 'shopping_ticks';

export default function ShoppingScreen() {
  const [plan, setPlan] = useState([]);
  const [ticks, setTicks] = useState({});

  // Reload every time the tab is opened, so newly added recipes show up.
  useFocusEffect(useCallback(() => {
    loadPlan().then(setPlan);
    AsyncStorage.getItem(TICKS).then((raw) => setTicks(raw ? JSON.parse(raw) : {}));
  }, []));

  const saveTicks = (next) => { setTicks(next); AsyncStorage.setItem(TICKS, JSON.stringify(next)); };
  const removeRecipe = (name) => { const next = plan.filter((p) => p.recipe.name !== name); setPlan(next); savePlan(next); };

  const list = buildShoppingList(plan);
  const aisles = Object.keys(list).sort();

  return (
    <ScrollView style={styles.page}>
      <Text style={styles.heading}>This week's plan</Text>
      {plan.length === 0 && <Text style={styles.empty}>No recipes yet. Add some from the Recipes tab.</Text>}
      {plan.map(({ recipe, servings }) => (
        <View key={recipe.name} style={styles.planRow}>
          <Text style={{ flex: 1 }}>{recipe.name} · {servings} servings</Text>
          <TouchableOpacity onPress={() => removeRecipe(recipe.name)}><Text style={styles.remove}>Remove</Text></TouchableOpacity>
        </View>
      ))}

      {aisles.length > 0 && <Text style={styles.heading}>Shopping list</Text>}
      {aisles.map((aisle) => (
        <View key={aisle} style={{ marginBottom: 12 }}>
          <Text style={styles.aisle}>{aisle}</Text>
          {list[aisle].map((i) => (
            <TouchableOpacity key={i.key} style={styles.item} onPress={() => saveTicks({ ...ticks, [i.key]: !ticks[i.key] })}>
              <Text style={styles.box}>{ticks[i.key] ? '☑' : '☐'}</Text>
              <Text style={[styles.itemText, ticks[i.key] && styles.done]}>{i.quantity} {i.unit} {i.item}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      {aisles.length > 0 && <Button title="Clear ticks" onPress={() => saveTicks({})} />}
      {plan.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <Button title="Start a new week (empty the plan)" color="#c62828" onPress={() => { setPlan([]); savePlan([]); saveTicks({}); }} />
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, backgroundColor: '#fff' },
  heading: { fontSize: 18, fontWeight: 'bold', marginTop: 8, marginBottom: 8 },
  empty: { color: '#888' },
  planRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  remove: { color: '#c62828' },
  aisle: { fontWeight: 'bold', color: '#2e7d32', marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  box: { fontSize: 22, marginRight: 10 },
  itemText: { fontSize: 16 },
  done: { textDecorationLine: 'line-through', color: '#999' },
});
```

## 3. Replace everything in `App.js` with exactly this code

```js
import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import WeekScreen from './src/screens/WeekScreen';
import FoodsScreen from './src/screens/FoodsScreen';
import RecipesScreen from './src/screens/RecipesScreen';
import ShoppingScreen from './src/screens/ShoppingScreen';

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
        <Tab.Screen name="Shopping" component={ShoppingScreen} options={{ tabBarIcon: icon('🛒') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
```

## 4. Save to GitHub

Commit all changes with the message "Weekly shopping list" and push to main.

## 5. Finish

Tell Claire it's done.
