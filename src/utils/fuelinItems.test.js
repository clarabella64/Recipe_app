// Unit tests for turning recipes, saved meals and recent foods into Fuelin items (src/utils/fuelinItems.js).
import { SLOTS, canLog, itemTotals, recentFoodItems, recipeItems, savedMealItems, savedMealToRecipe } from './fuelinItems';

const RECIPE = { name: 'Chicken wrap', macrosPerServing: { calories: 500, protein_g: 30, carbs_g: 50, fat_g: 15 } };

test('the meals are Breakfast, Lunch, Dinner and Snack', () => {
  expect(SLOTS).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Snack']);
});

test('a recipe is one item, scaled to the servings eaten', () => {
  expect(recipeItems(RECIPE, 2)).toEqual([
    { name: 'Chicken wrap', quantity: 2, measurement: 'serving', protein: 60, fat: 30, carb: 100, calories: 1000 },
  ]);
});

test('a saved meal logs each food, scaled by servings eaten over the meal\'s own servings', () => {
  const meal = {
    name: 'Curry', servings: 2, protein: 50, fat: 20, carb: 40, calories: 540,
    foods: [
      { name: 'Rice', quantity: 200, measurement: 'g', protein: 6, fat: 1, carb: 40, calories: 190 },
      { name: 'Chicken', quantity: 1.5, protein: 44, fat: 19, carb: 0, calories: 350 },
    ],
  };
  expect(savedMealItems(meal, 1)).toEqual([
    { name: 'Rice', quantity: 100, measurement: 'g', protein: 3, fat: 0.5, carb: 20, calories: 95 },
    { name: 'Chicken', quantity: 0.8, measurement: 'serving', protein: 22, fat: 9.5, carb: 0, calories: 175 },
  ]);
});

test('a saved meal with no foods, or more than 10, is logged as one item', () => {
  const meal = { name: 'Big salad', protein: 20, fat: 10, carb: 30, calories: 290, foods: [] };
  expect(savedMealItems(meal, 1)).toEqual([
    { name: 'Big salad', quantity: 1, measurement: 'serving', protein: 20, fat: 10, carb: 30, calories: 290 },
  ]);
  const eleven = { ...meal, foods: Array.from({ length: 11 }, (_, n) => ({ name: 'f' + n, quantity: 1, protein: 1, fat: 1, carb: 1 })) };
  expect(savedMealItems(eleven, 2)).toHaveLength(1);
  expect(savedMealItems(eleven, 2)[0].protein).toBe(40);
});

test('a recent food keeps its own measurement and is multiplied by servings', () => {
  const food = { name: 'Bagel', quantity: 1, measurement: 'serving', protein: 9, fat: 1, carb: 48, calories: 237 };
  expect(recentFoodItems(food, 2)).toEqual([
    { name: 'Bagel', quantity: 2, measurement: 'serving', protein: 18, fat: 2, carb: 96, calories: 474 },
  ]);
  expect(recentFoodItems({ name: 'Egg', protein: 6, fat: 5, carb: 0 }, 1)[0]).toMatchObject({ quantity: 1, measurement: 'serving', calories: 0 });
});

test('itemTotals adds up the items and rounds', () => {
  expect(itemTotals([
    { protein: 10.4, fat: 2.2, carb: 5, calories: 100 },
    { protein: 0.4, fat: 0.4, carb: 5.6, calories: 50 },
  ])).toEqual({ calories: 150, protein: 11, carb: 11, fat: 3 });
});

test('only today and earlier days can be logged', () => {
  expect(canLog('2026-12-09', '2026-12-10')).toBe(true);
  expect(canLog('2026-12-10', '2026-12-10')).toBe(true);
  expect(canLog('2026-12-11', '2026-12-10')).toBe(false);
});

test('savedMealToRecipe makes a recipe for the week, using Fuelin\'s weights for the Shopping list', () => {
  const meal = {
    name: 'Curry', servings: 2, protein: 50, fat: 21, carb: 40, calories: 540,
    foods: [
      { name: 'Chicken', quantity: 1.5, measurement: '100g', alsoMeasured: ['150 g'] },
      { name: 'Olive oil', quantity: 1, measurement: 'tsp (4.5g)' },
      { name: 'Salt' },
    ],
  };
  expect(savedMealToRecipe(meal)).toEqual({
    name: 'Curry', meal: '', servings: 2, minutes: 0, steps: [], fromFuelin: true,
    ingredients: [
      { item: 'Chicken', quantity: 150, unit: 'g', aisle: 'Other' },
      { item: 'Olive oil', quantity: 1, unit: 'tsp (4.5g)', aisle: 'Other' },
      { item: 'Salt', quantity: 1, unit: 'serving', aisle: 'Other' },
    ],
    macrosPerServing: { calories: 270, protein_g: 25, carbs_g: 20, fat_g: 11 },
  });
  expect(savedMealToRecipe({ name: 'Empty' })).toMatchObject({ servings: 1, ingredients: [], macrosPerServing: { calories: 0 } });
});
