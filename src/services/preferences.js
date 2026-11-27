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
