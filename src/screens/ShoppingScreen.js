// Shopping tab: the meals added to the week, and one shopping list built from them, grouped by aisle with tick boxes.
// The plan and the ticks are saved on the phone.
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadPlan, savePlan } from '../services/plan';
import { buildShoppingList } from '../utils/shoppingList';
import { dayLabel } from '../utils/macros';
import { colors, spacing, type } from '../theme';
import { AppButton, Card, Tag } from '../components/ui';

// Where the ticked items are saved on the phone.
const TICKS = 'shopping_ticks';

// A little picture for each supermarket aisle.
const AISLE_EMOJI = {
  'Fruit & veg': '🥕',
  Meat: '🍗',
  Dairy: '🧀',
  Bakery: '🍞',
  'Tins & jars': '🥫',
  'Dried goods': '🌾',
  Frozen: '🧊',
  'Herbs & spices': '🌿',
  Other: '🛍️',
};

// The Shopping screen. Shows a friendly card while the plan is empty.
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
  const allItems = aisles.flatMap((a) => list[a]);
  const tickedCount = allItems.filter((i) => ticks[i.key]).length;

  if (plan.length === 0) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <Card style={styles.center}>
          <Text style={styles.bigEmoji}>🛒</Text>
          <Text style={styles.cardTitle}>Your list is empty</Text>
          <Text style={styles.centerText}>
            Tap "Add to my week" on a recipe in the Recipes tab, and its ingredients will appear here, sorted by aisle.
          </Text>
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.cardTitle}>This week's meals</Text>
        {sortedPlan.map(({ recipe, servings, day }, n) => (
          <View key={(day || '') + recipe.name} style={[styles.planRow, n > 0 && styles.rowLine]}>
            <View style={{ flex: 1 }}>
              <View style={styles.planMeta}>
                {!!day && <Text style={styles.planDay}>{dayLabel(day)}</Text>}
                {!!recipe.meal && <Tag label={recipe.meal} />}
              </View>
              <Text style={styles.planName}>{recipe.name}</Text>
              <Text style={type.small}>{servings} {servings === 1 ? 'serving' : 'servings'}</Text>
            </View>
            <Pressable onPress={() => removeRecipe(recipe.name, day)} style={styles.remove} accessibilityLabel={`Remove ${recipe.name}`}>
              <Text style={styles.removeText}>✕</Text>
            </Pressable>
          </View>
        ))}
      </Card>

      <View style={styles.listTop}>
        <Text style={styles.sectionTitle}>Shopping list</Text>
        <Text style={type.small}>{tickedCount} of {allItems.length} ticked</Text>
      </View>

      {aisles.map((aisle) => (
        <Card key={aisle}>
          <Text style={styles.aisle}>{AISLE_EMOJI[aisle] || '🛍️'}  {aisle}</Text>
          {list[aisle].map((i) => {
            const done = !!ticks[i.key];
            return (
              <Pressable key={i.key} style={styles.item} onPress={() => saveTicks({ ...ticks, [i.key]: !done })}>
                <View style={[styles.box, done && styles.boxOn]}>
                  {done && <Text style={styles.tick}>✓</Text>}
                </View>
                <Text style={[styles.itemText, done && styles.done]}>
                  <Text style={styles.qty}>{i.quantity} {i.unit}</Text> {i.item}
                </Text>
              </Pressable>
            );
          })}
        </Card>
      ))}

      <View style={styles.buttons}>
        <AppButton variant="outline" title="Clear ticks" onPress={() => saveTicks({})} />
        <AppButton variant="danger" title="Start a new week (empty the plan)" onPress={() => { setPlan([]); savePlan([]); saveTicks({}); }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  center: { alignItems: 'center', paddingVertical: spacing.xl },
  bigEmoji: { fontSize: 40, marginBottom: spacing.sm },
  centerText: { ...type.small, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  cardTitle: { ...type.heading, marginBottom: spacing.sm },
  sectionTitle: { ...type.heading },
  planRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border },
  planMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  planDay: { fontSize: 13, fontWeight: '700', color: colors.primary },
  planName: { ...type.body, fontWeight: '600' },
  remove: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.dangerSoft, marginLeft: spacing.sm,
  },
  removeText: { color: colors.danger, fontWeight: '700' },
  listTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: spacing.sm },
  aisle: { ...type.body, fontWeight: '700', marginBottom: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.md },
  box: {
    width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tick: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  itemText: { ...type.body, flex: 1 },
  qty: { fontWeight: '600' },
  done: { textDecorationLine: 'line-through', color: colors.muted },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
});
