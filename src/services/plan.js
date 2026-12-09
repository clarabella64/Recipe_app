// The week's plan: the recipes added from the Recipes tab, saved on the phone. The Shopping tab builds its list from it.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'week_plan';

// The plan is a list of { recipe, servings, day }. Empty if nothing is saved yet.
export async function loadPlan() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : [];
}

// Saves the whole plan, replacing what was there.
export async function savePlan(plan) {
  await AsyncStorage.setItem(KEY, JSON.stringify(plan));
}

// Adds a recipe for a day. The same recipe on the same day is replaced, so changing servings never doubles it up.
// day is the date the recipe is for, e.g. "2026-12-14" ('' for recipes added before days existed).
export async function addToPlan(recipe, servings, day = '') {
  const plan = await loadPlan();
  const same = (p) => p.recipe.name === recipe.name && (p.day || '') === day;
  const next = [...plan.filter((p) => !same(p)), { recipe, servings, day }];
  await savePlan(next);
  return next;
}
