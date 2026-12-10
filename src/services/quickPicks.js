// Reads the meals and foods Claire already eats from Fuelin (read-only), for the quick picks on Recipes.
import { callTool } from './fuelin';

// Calls one Fuelin tool and returns its answer as data.
async function read(tool, args) {
  const r = await callTool(tool, args);
  if (r.isError) throw new Error(r.text || 'Fuelin could not load ' + tool);
  return JSON.parse(r.text);
}

// Claire's saved meals in Fuelin: [{ id, name, protein, fat, carb, calories, servings?, foods: [...] }].
export async function getSavedMeals() {
  return (await read('get_saved_meals', {})).savedMeals || [];
}

// The foods Claire logged most recently, newest first: [{ name, protein, fat, carb, calories, quantity, measurement, ... }].
export async function getRecentFoods(limit = 15) {
  return (await read('get_recent_foods', { limit })).foods || [];
}
