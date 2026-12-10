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
