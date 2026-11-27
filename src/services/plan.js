import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'week_plan';

// The plan is a list of { recipe, servings }.
export async function loadPlan() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function savePlan(plan) {
  await AsyncStorage.setItem(KEY, JSON.stringify(plan));
}

export async function addToPlan(recipe, servings) {
  const plan = await loadPlan();
  const next = [...plan.filter((p) => p.recipe.name !== recipe.name), { recipe, servings }];
  await savePlan(next);
  return next;
}
