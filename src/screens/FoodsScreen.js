import React, { useEffect, useState } from 'react';
import { Button, ScrollView, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { loadPrefs, savePrefs, importFuelinAvoids } from '../services/preferences';

function FoodList({ title, hint, foods, onAdd, onRemove, colour }) {
  const [text, setText] = useState('');
  const add = () => {
    const food = text.trim();
    if (food && !foods.some((f) => f.toLowerCase() === food.toLowerCase())) onAdd(food);
    setText('');
  };
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>{title}</Text>
      <View style={styles.addRow}>
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder={hint}
          onSubmitEditing={add} returnKeyType="done" />
        <Button title="Add" onPress={add} />
      </View>
      <View style={styles.chips}>
        {foods.length === 0 && <Text style={styles.empty}>Nothing yet</Text>}
        {foods.map((f) => (
          <TouchableOpacity key={f} style={[styles.chip, { backgroundColor: colour }]} onPress={() => onRemove(f)}>
            <Text style={styles.chipText}>{f}  ✕</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default function FoodsScreen() {
  const [prefs, setPrefs] = useState({ include: [], exclude: [] });
  const [status, setStatus] = useState('');

  useEffect(() => { loadPrefs().then(setPrefs); }, []);

  const update = (next) => { setPrefs(next); savePrefs(next); };

  return (
    <ScrollView style={styles.page} keyboardShouldPersistTaps="handled">
      <FoodList title="Foods to include" hint="e.g. chicken" colour="#e8f5e9" foods={prefs.include}
        onAdd={(f) => update({ ...prefs, include: [...prefs.include, f] })}
        onRemove={(f) => update({ ...prefs, include: prefs.include.filter((x) => x !== f) })} />
      <FoodList title="Foods to avoid" hint="e.g. mushrooms" colour="#ffebee" foods={prefs.exclude}
        onAdd={(f) => update({ ...prefs, exclude: [...prefs.exclude, f] })}
        onRemove={(f) => update({ ...prefs, exclude: prefs.exclude.filter((x) => x !== f) })} />
      <Button title="Add my avoid list from Fuelin" onPress={async () => {
        try { setStatus('Loading from Fuelin…'); update(await importFuelinAvoids(prefs)); setStatus('Added from Fuelin'); }
        catch (e) { setStatus('Error: ' + e.message); }
      }} />
      {!!status && <Text style={styles.status}>{status}</Text>}
      <Text style={styles.empty}>Tap a food to remove it.</Text>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, backgroundColor: '#fff' },
  section: { marginBottom: 24 },
  heading: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16 },
  chipText: { fontSize: 15 },
  empty: { color: '#888', marginTop: 8 },
  status: { color: '#666', marginTop: 8 },
});
