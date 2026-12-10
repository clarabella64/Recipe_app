// A saved meal's method: Claude writes it from the ingredients (through the writeMethod Cloud Function),
// and it's kept on the phone, so each meal's method is only written once.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { writeMethodSteps } from './recipes';

const KEY = 'saved_meal_methods'; // { 'meal id or name': ['step 1', ...] }

// The key a meal's method is kept under: Fuelin's id if it has one, otherwise its name.
export const methodKey = (meal) => meal.id || meal.name;

// Every method written so far.
export async function loadMethods() {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : {};
}

// Asks Claude for a method from the meal's ingredients, saves it, and returns the steps.
// recipe: the meal as savedMealToRecipe makes it. key: methodKey(meal).
export async function writeMethod(recipe, key) {
  const steps = await writeMethodSteps({ name: recipe.name, servings: recipe.servings, ingredients: recipe.ingredients });
  if (steps.length === 0) throw new Error('No method came back. Try again.');
  const all = await loadMethods();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...all, [key]: steps }));
  return steps;
}

// Turns a Cloud Function error into a plain message, e.g. when the Anthropic account has reached its limit.
export function methodError(e) {
  const msg = (e && e.message) || '';
  const code = (e && e.code) || '';
  if (/resource-exhausted/.test(code) || /credit|billing|limit|quota|429|resource-exhausted/i.test(msg)) {
    return 'Claude can\'t write it right now: your Anthropic account may have reached its monthly limit. Try again later.';
  }
  return 'Could not write the method: ' + (msg || 'something went wrong') + '.';
}
