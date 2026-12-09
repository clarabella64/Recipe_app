# Step: a fresh look, My foods screen

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire likes the new look on the Recipes tab and wants it on every screen. This step gives the **My foods** tab the same look, using the shared pieces from step 15 (`src/theme.js` and `src/components/ui.js`). What it does stays the same. What changes:

- A short line at the top explaining what the lists do.
- "Foods to include" and "Foods to avoid" each in a white card, with a rounded text box and a green Add button.
- Foods show as rounded chips: green for include, red for avoid, each with a small ✕.
- "Add my avoid list from Fuelin" becomes a rounded outline button with a spinner while it loads.

## 1. Replace the whole of `src/screens/FoodsScreen.js` with exactly this code

```js
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { loadPrefs, savePrefs, importFuelinAvoids } from '../services/preferences';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card } from '../components/ui';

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

export default function FoodsScreen() {
  const [prefs, setPrefs] = useState({ include: [], exclude: [] });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { loadPrefs().then(setPrefs); }, []);

  const update = (next) => { setPrefs(next); savePrefs(next); };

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
});
```

## 2. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass.

Then `npx expo start -c` (or, if Expo is already running, press `r` in Terminal to reload) and open the **My foods** tab on the phone. Claire should see:

1. Typing a food and tapping Add puts a chip in the list.
2. Tapping a chip removes it.
3. "Add my avoid list from Fuelin" shows a spinner, then a green "Added…" line.

If the phone won't connect, press Ctrl+C in Terminal, run `npx kill-port 8081`, then `npx expo start -c` again and rescan.

## 3. Commit

```bash
git add src/screens/FoodsScreen.js steps/20-my-foods-makeover.md
git commit -m "Give the My foods screen the new look"
git push
```

Tell Claire: "The My foods tab has its new look."
