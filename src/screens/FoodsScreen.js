// My foods tab: foods to include and avoid, dinner styles and spice level.
// Every change is saved on the phone straight away and used when asking for recipes.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DEFAULT_PREFS, loadPrefs, savePrefs, importFuelinAvoids } from '../services/preferences';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card } from '../components/ui';

// One food list card (include or avoid): a box to add a food, and chips that remove a food when tapped.
// A food already in the list (whatever its capitals) isn't added twice.
function FoodList({ title, hint, foods, onAdd, onRemove, chipBg, chipFg }) {
  const [text, setText] = useState('');
  const add = () => {
    const food = text.trim();
    if (food && !foods.some((f) => f.toLowerCase() === food.toLowerCase())) onAdd(food);
    setText('');
  };
  return (
    <Card>
      <Text style={styles.cardTitle}>{title}</Text>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={hint}
          placeholderTextColor={colors.muted}
          onSubmitEditing={add}
          returnKeyType="done"
        />
        <AppButton small title="Add" onPress={add} disabled={!text.trim()} />
      </View>
      <View style={styles.chips}>
        {foods.length === 0 && <Text style={type.small}>Nothing yet</Text>}
        {foods.map((f) => (
          <Pressable
            key={f}
            style={[styles.chip, { backgroundColor: chipBg }]}
            onPress={() => onRemove(f)}
            accessibilityLabel={`Remove ${f}`}
          >
            <Text style={[styles.chipText, { color: chipFg }]}>{f}</Text>
            <Text style={[styles.chipX, { color: chipFg }]}>✕</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

// Dinner styles Claire can pick. Add or remove any here.
const CUISINES = [
  { name: 'Mexican', emoji: '🌮' },
  { name: 'Asian', emoji: '🥢' },
  { name: 'Indian', emoji: '🍛' },
  { name: 'Chinese', emoji: '🥡' },
  { name: 'Thai', emoji: '🍜' },
  { name: 'Japanese', emoji: '🍣' },
  { name: 'Italian', emoji: '🍝' },
  { name: 'Mediterranean', emoji: '🫒' },
  { name: 'Middle Eastern', emoji: '🧆' },
  { name: 'British', emoji: '🥧' },
];

// Spice levels. id is what gets saved and sent to the recipe function.
const SPICE = [
  { id: 'none', label: 'No heat', icon: '🚫' },
  { id: 'mild', label: 'Mild', icon: '🌶️' },
  { id: 'medium', label: 'Medium', icon: '🌶️🌶️' },
  { id: 'hot', label: 'Hot', icon: '🌶️🌶️🌶️' },
];

// The My foods screen. Loads the saved choices when it opens and saves every change.
export default function FoodsScreen() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { loadPrefs().then(setPrefs); }, []);

  const update = (next) => { setPrefs(next); savePrefs(next); };
  const toggleCuisine = (name) => update({
    ...prefs,
    cuisines: prefs.cuisines.includes(name) ? prefs.cuisines.filter((c) => c !== name) : [...prefs.cuisines, name],
  });

  async function importAvoids() {
    try {
      setBusy(true);
      setStatus('');
      update(await importFuelinAvoids(prefs));
      setStatus('Added your avoid list from Fuelin ✓');
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>Recipes will try to use the foods you include, and will never use the foods you avoid.</Text>

      <FoodList title="✅  Foods to include" hint="e.g. chicken" foods={prefs.include}
        chipBg={colors.primarySoft} chipFg={colors.primaryDark}
        onAdd={(f) => update({ ...prefs, include: [...prefs.include, f] })}
        onRemove={(f) => update({ ...prefs, include: prefs.include.filter((x) => x !== f) })} />

      <FoodList title="🚫  Foods to avoid" hint="e.g. mushrooms" foods={prefs.exclude}
        chipBg={colors.dangerSoft} chipFg={colors.danger}
        onAdd={(f) => update({ ...prefs, exclude: [...prefs.exclude, f] })}
        onRemove={(f) => update({ ...prefs, exclude: prefs.exclude.filter((x) => x !== f) })} />

      <AppButton variant="outline" title={busy ? 'Loading from Fuelin…' : 'Add my avoid list from Fuelin'} busy={busy} onPress={importAvoids} />
      {!!status && <Text style={status.startsWith('Error') ? styles.error : styles.status}>{status}</Text>}
      <Text style={styles.hint}>Tap a food to remove it.</Text>

      <Card>
        <Text style={styles.cardTitle}>🍽️  Dinner styles</Text>
        <Text style={styles.cardHint}>Pick the styles you fancy for dinner. Pick none for any style.</Text>
        <View style={styles.chips}>
          {CUISINES.map((c) => {
            const on = prefs.cuisines.includes(c.name);
            return (
              <Pressable key={c.name} style={[styles.option, on && styles.optionOn]} onPress={() => toggleCuisine(c.name)}>
                <Text style={[styles.optionText, on && styles.optionTextOn]}>{c.emoji}  {c.name}{on ? '  ✓' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>🌶️  How spicy?</Text>
        <Text style={styles.cardHint}>For every recipe, not just dinner.</Text>
        <View style={styles.spiceRow}>
          {SPICE.map((sp) => {
            const on = prefs.spice === sp.id;
            return (
              <Pressable key={sp.id} style={[styles.spiceItem, on && styles.optionOn]} onPress={() => update({ ...prefs, spice: sp.id })}>
                <Text style={styles.spiceIcon}>{sp.icon}</Text>
                <Text style={[styles.optionText, on && styles.optionTextOn]}>{sp.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  intro: { ...type.small, fontSize: 15, lineHeight: 21 },
  cardTitle: { ...type.heading, marginBottom: spacing.md },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 44,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    fontSize: 16,
    color: colors.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  chipText: { fontSize: 15, fontWeight: '600' },
  chipX: { fontSize: 12, fontWeight: '700' },
  status: { color: colors.primaryDark, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  hint: { ...type.small, textAlign: 'center' },
  cardHint: { ...type.small, marginTop: -spacing.sm, marginBottom: spacing.xs },
  option: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  optionText: { fontSize: 15, fontWeight: '600', color: colors.text },
  optionTextOn: { color: colors.primaryDark },
  spiceRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  spiceItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spiceIcon: { fontSize: 14 },
});
