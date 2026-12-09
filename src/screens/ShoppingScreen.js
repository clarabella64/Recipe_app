import React, { useCallback, useState } from 'react';
import { Button, ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadPlan, savePlan } from '../services/plan';
import { buildShoppingList } from '../utils/shoppingList';
import { dayLabel } from '../utils/macros';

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
  const removeRecipe = (name, day) => {
    const next = plan.filter((p) => !(p.recipe.name === name && (p.day || '') === (day || '')));
    setPlan(next);
    savePlan(next);
  };
  // Show the plan in day order.
  const sortedPlan = [...plan].sort((a, b) => (a.day || '').localeCompare(b.day || ''));

  const list = buildShoppingList(plan);
  const aisles = Object.keys(list).sort();

  return (
    <ScrollView style={styles.page}>
      <Text style={styles.heading}>This week's plan</Text>
      {plan.length === 0 && <Text style={styles.empty}>No recipes yet. Add some from the Recipes tab.</Text>}
      {sortedPlan.map(({ recipe, servings, day }) => (
        <View key={(day || '') + recipe.name} style={styles.planRow}>
          <Text style={{ flex: 1 }}>
            {day ? <Text style={{ fontWeight: 'bold' }}>{dayLabel(day)} · </Text> : null}
            {recipe.name} · {servings} {servings === 1 ? 'serving' : 'servings'}
          </Text>
          <TouchableOpacity onPress={() => removeRecipe(recipe.name, day)}><Text style={styles.remove}>Remove</Text></TouchableOpacity>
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
  page: { flex: 1, padding: 16 },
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
