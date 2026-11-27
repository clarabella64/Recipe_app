# Step: tabs, and foods to include and avoid

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: add bottom tabs (like Claire's Championes app) and a "My foods" screen. Foods are saved on the phone. "Add my avoid list from Fuelin" reads Fuelin's `get_dietary_profile` (read-only; returns JSON text {dietaryPreference, avoids, intolerances}).

## 1. Install the libraries

```
npx expo install @react-navigation/native @react-navigation/bottom-tabs react-native-screens react-native-safe-area-context @react-native-async-storage/async-storage
```

## 2. Create `src/screens/WeekScreen.js` with exactly this code

(It's the old App.js, moved into a tab.)

```js
import React, { useEffect, useState } from 'react';
import { Button, View, ScrollView, Text, StyleSheet } from 'react-native';
import { signIn, signOut, getAccessToken } from '../services/fuelinAuth';
import { getWeeklyMacros } from '../services/macros';
import { kcal } from '../utils/macros';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Bar({ label, value, goal }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barTrack}><View style={[styles.barFill, { flex: pct }]} /><View style={{ flex: 1 - pct }} /></View>
      <Text style={styles.barNum}>{value} / {goal} g</Text>
    </View>
  );
}

export default function WeekScreen() {
  const [week, setWeek] = useState(null);
  const [status, setStatus] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  async function load() {
    try {
      setStatus('Loading this week…');
      setWeek(await getWeeklyMacros());
      setStatus('');
    } catch (e) {
      setStatus('Error: ' + e.message);
    }
  }

  useEffect(() => {
    getAccessToken().then((t) => { setSignedIn(!!t); if (t) load(); }).catch(() => {});
  }, []);

  return (
    <View style={styles.page}>
      {!signedIn ? (
        <Button title="Sign in to Fuelin" onPress={async () => {
          try { await signIn(); setSignedIn(true); load(); } catch (e) { setStatus('Error: ' + e.message); }
        }} />
      ) : (
        <Button title="Refresh" onPress={load} />
      )}
      {!!status && <Text style={styles.status}>{status}</Text>}

      {week && (
        <ScrollView>
          <Text style={styles.heading}>Week so far (eaten / goal)</Text>
          <Bar label="Protein" value={week.eaten.protein} goal={week.goal.protein} />
          <Bar label="Carbs" value={week.eaten.carb} goal={week.goal.carb} />
          <Bar label="Fat" value={week.eaten.fat} goal={week.goal.fat} />

          <Text style={styles.heading}>Still to eat, today to Sunday ({week.daysAhead} days)</Text>
          <Text style={styles.big}>
            Protein {week.stillToEat.protein} g · Carbs {week.stillToEat.carb} g · Fat {week.stillToEat.fat} g
          </Text>
          <Text style={styles.small}>About {kcal(week.stillToEat)} kcal</Text>

          <Text style={styles.heading}>Day by day</Text>
          {week.days.map((d) => (
            <Text key={d.date} style={styles.day}>
              <Text style={{ fontWeight: 'bold' }}>{DAY[new Date(d.date + 'T12:00:00').getDay()]} {d.date.slice(8)}</Text>
              {`  P ${d.protein}/${d.proteinGoal}  C ${d.carb}/${d.carbGoal}  F ${d.fat}/${d.fatGoal}`}
              {'\n'}<Text style={styles.small}>{d.carbLevel}</Text>
            </Text>
          ))}

          <View style={{ height: 24 }} />
          <Button title="Sign out" onPress={async () => { await signOut(); setSignedIn(false); setWeek(null); }} />
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, gap: 8, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: 'bold' },
  status: { color: '#666', marginVertical: 8 },
  heading: { fontSize: 18, fontWeight: 'bold', marginTop: 20, marginBottom: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { width: 64 },
  barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: '#eee', flexDirection: 'row', overflow: 'hidden' },
  barFill: { backgroundColor: '#2e7d32' },
  barNum: { width: 100, textAlign: 'right', fontSize: 12 },
  big: { fontSize: 16 },
  small: { fontSize: 12, color: '#666' },
  day: { marginBottom: 8 },
});
```

## 3. Create `src/services/preferences.js` with exactly this code

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { callTool } from './fuelin';

const KEY = 'food_prefs';

// Saved on the phone: { include: ['salmon', ...], exclude: ['mushrooms', ...] }
export async function loadPrefs() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : { include: [], exclude: [] };
}

export async function savePrefs(prefs) {
  await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
}

// Adds Fuelin's own avoid and intolerance lists to "exclude" (read-only call, no duplicates).
export async function importFuelinAvoids(prefs) {
  const r = await callTool('get_dietary_profile', {});
  if (r.isError) throw new Error(r.text || 'Fuelin could not load your food profile');
  const profile = JSON.parse(r.text);
  const fromFuelin = [...(profile.avoids || []), ...(profile.intolerances || [])];
  const have = new Set(prefs.exclude.map((f) => f.toLowerCase()));
  const exclude = [...prefs.exclude, ...fromFuelin.filter((f) => !have.has(f.toLowerCase()))];
  return { ...prefs, exclude, dietaryPreference: profile.dietaryPreference };
}
```

## 4. Create `src/screens/FoodsScreen.js` with exactly this code

```js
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
```

## 5. Replace everything in `App.js` with exactly this code

```js
import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import WeekScreen from './src/screens/WeekScreen';
import FoodsScreen from './src/screens/FoodsScreen';

const Tab = createBottomTabNavigator();

// Emoji tab icons, same idea as Championes.
const icon = (emoji) => ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ tabBarActiveTintColor: '#2e7d32' }}>
        <Tab.Screen name="This week" component={WeekScreen} options={{ tabBarIcon: icon('📊') }} />
        <Tab.Screen name="My foods" component={FoodsScreen} options={{ tabBarIcon: icon('🥦') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
```

## 6. Save to GitHub

Commit all changes with the message "Tabs and food preferences" and push to main.

## 7. Finish

Tell Claire it's done, and remind her to restart Expo (new libraries were added): close the terminal with the bin icon, open a new terminal, run `npx expo start --clear`, and scan the QR code again.
