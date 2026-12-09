// Claire's food choices (foods to include and avoid, dinner styles, spice), saved on the phone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { callTool } from './fuelin';

const KEY = 'food_prefs';

// What a new phone starts with. Lists saved before dinner styles and spice existed get these too.
export const DEFAULT_PREFS = { include: [], exclude: [], cuisines: [], spice: 'mild' };

// Saved on the phone: { include: ['salmon', ...], exclude: ['mushrooms', ...], cuisines: ['Mexican', ...], spice: 'mild' }
export async function loadPrefs() {
  const raw = await AsyncStorage.getItem(KEY);
  return { ...DEFAULT_PREFS, ...(raw ? JSON.parse(raw) : {}) };
}

// Saves all the food choices at once.
export async function savePrefs(prefs) {
  await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
}

// Adds Fuelin's own avoid and intolerance lists to "exclude" (read-only call, no duplicates),
// and keeps Fuelin's diet type as dietaryPreference. Returns the updated choices; the caller saves them.
export async function importFuelinAvoids(prefs) {
  const r = await callTool('get_dietary_profile', {});
  if (r.isError) throw new Error(r.text || 'Fuelin could not load your food profile');
  const profile = JSON.parse(r.text);
  const fromFuelin = [...(profile.avoids || []), ...(profile.intolerances || [])];
  const have = new Set(prefs.exclude.map((f) => f.toLowerCase()));
  const exclude = [...prefs.exclude, ...fromFuelin.filter((f) => !have.has(f.toLowerCase()))];
  return { ...prefs, exclude, dietaryPreference: profile.dietaryPreference };
}
