// Turns a recipe, a saved meal or a recent food into the items Fuelin's log_food tool takes. Pure maths, easy to test.

// The meals Claire can log into, in the order they're shown.
export const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

// Rounds to 1 decimal place, e.g. 12.345 becomes 12.3.
const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// One Fuelin item: what it is, how much, and the protein, fat, carbs and calories for that amount.
function item(name, quantity, measurement, m, factor) {
  return {
    name,
    quantity: round1(quantity),
    measurement,
    protein: round1(m.protein * factor),
    fat: round1(m.fat * factor),
    carb: round1(m.carb * factor),
    calories: Math.round((Number(m.calories) || 0) * factor),
  };
}

// A recipe from the Recipes tab, as one item: "2 servings of Chicken wrap".
export function recipeItems(recipe, servings) {
  const m = recipe.macrosPerServing;
  return [item(recipe.name, servings, 'serving',
    { protein: m.protein_g, fat: m.fat_g, carb: m.carbs_g, calories: m.calories }, servings)];
}

// A Fuelin saved meal. Its foods are for all of its servings, so they're scaled to the servings eaten.
// Each food is its own item (Fuelin takes up to 10); a meal with more foods is logged as one item.
export function savedMealItems(meal, servings) {
  const factor = servings / (meal.servings || 1);
  const foods = meal.foods || [];
  if (foods.length === 0 || foods.length > 10) return [item(meal.name, servings, 'serving', meal, factor)];
  return foods.map((f) => item(f.name, f.quantity * factor, f.measurement || 'serving', f, factor));
}

// A food from Fuelin's recent foods, times how many of it were eaten.
export function recentFoodItems(food, servings) {
  return [item(food.name, (food.quantity || 1) * servings, food.measurement || 'serving', food, servings)];
}

// Adds up the items, for the "Log this?" summary.
export function itemTotals(items) {
  const sum = (k) => Math.round(items.reduce((t, i) => t + i[k], 0));
  return { calories: sum('calories'), protein: sum('protein'), carb: sum('carb'), fat: sum('fat') };
}

// Fuelin only takes logs for today and recent days, so a day still to come can't be logged yet.
export const canLog = (day, today) => day <= today;

// One saved-meal food as a shopping-list ingredient. Uses Fuelin's weight when it has one ("150 g"),
// so the list says "150 g Chicken breast" rather than "1.5 100g Chicken breast".
function ingredientOf(f) {
  const also = /^([\d.]+)\s*([a-zA-Z]+)$/.exec(((f.alsoMeasured || [])[0] || '').trim());
  if (also) return { item: f.name, quantity: Number(also[1]), unit: also[2], aisle: 'Other' };
  return { item: f.name, quantity: Number(f.quantity) || 1, unit: f.measurement || 'serving', aisle: 'Other' };
}

// A Fuelin saved meal in the same shape as a recipe, so it can be added to the week and the Shopping list.
export function savedMealToRecipe(meal) {
  const servings = meal.servings || 1;
  const per = (k) => Math.round((Number(meal[k]) || 0) / servings);
  return {
    name: meal.name,
    meal: '',
    servings,
    minutes: 0,
    ingredients: (meal.foods || []).map(ingredientOf),
    steps: [],
    macrosPerServing: { calories: per('calories'), protein_g: per('protein'), carbs_g: per('carb'), fat_g: per('fat') },
    fromFuelin: true,
  };
}
