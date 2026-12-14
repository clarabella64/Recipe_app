import { buildShoppingList, scaleIngredients } from './shoppingList';

const onion = (quantity) => ({ item: 'Onion', quantity, unit: 'pcs', aisle: 'Fruit & veg' });

test('merges the same ingredient across recipes and scales to the servings chosen', () => {
  const plan = [
    { recipe: { servings: 2, ingredients: [onion(1)] }, servings: 4 },
    { recipe: { servings: 1, ingredients: [onion(0.5), { item: 'Milk', quantity: 200, unit: 'ml', aisle: 'Dairy' }] }, servings: 1 },
  ];
  const list = buildShoppingList(plan);
  expect(list['Fruit & veg']).toHaveLength(1);
  expect(list['Fruit & veg'][0].quantity).toBe(2.5);
  expect(list.Dairy[0].quantity).toBe(200);
});

test('treats "Onion" and " onion " as the same item', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [onion(1), { ...onion(1), item: ' onion ' }] }, servings: 1 }];
  expect(buildShoppingList(plan)['Fruit & veg'][0].quantity).toBe(2);
});

test('keeps different units apart', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [
    { item: 'Rice', quantity: 100, unit: 'g', aisle: 'Dried goods' },
    { item: 'Rice', quantity: 1, unit: 'cup', aisle: 'Dried goods' },
  ] }, servings: 1 }];
  expect(buildShoppingList(plan)['Dried goods']).toHaveLength(2);
});

test('puts items with no aisle under Other', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [{ item: 'Salt', quantity: 1, unit: 'pinch' }] }, servings: 1 }];
  expect(buildShoppingList(plan).Other[0].item).toBe('Salt');
});

test('an empty plan gives an empty list', () => {
  expect(buildShoppingList([])).toEqual({});
});

// Edge cases.
test('a recipe with no serving count is treated as serving 1', () => {
  const plan = [{ recipe: { ingredients: [onion(1)] }, servings: 3 }];
  expect(buildShoppingList(plan)['Fruit & veg'][0].quantity).toBe(3);
});

test('rounds quantities to one decimal place', () => {
  const plan = [{ recipe: { servings: 3, ingredients: [onion(1)] }, servings: 1 }]; // 0.333…
  expect(buildShoppingList(plan)['Fruit & veg'][0].quantity).toBe(0.3);
});

test('each item gets a stable key (item|unit, lower case) used to remember ticks', () => {
  const plan = [{ recipe: { servings: 1, ingredients: [{ item: ' Red Onion ', quantity: 1, unit: 'PCS', aisle: 'Fruit & veg' }] }, servings: 1 }];
  expect(buildShoppingList(plan)['Fruit & veg'][0].key).toBe('red onion|pcs');
});

test('does not change the recipes it was given', () => {
  const recipe = { servings: 1, ingredients: [onion(1)] };
  buildShoppingList([{ recipe, servings: 5 }]);
  expect(recipe.ingredients[0].quantity).toBe(1);
});

test('scaleIngredients changes the amounts for the servings chosen', () => {
  const chicken = { item: 'Chicken breast', quantity: 150, unit: 'g', aisle: 'Meat' };
  expect(scaleIngredients([chicken], 1, 2)).toEqual([{ ...chicken, quantity: 300 }]);
  expect(scaleIngredients([chicken], 2, 1)).toEqual([{ ...chicken, quantity: 75 }]);
  expect(scaleIngredients([onion(1)], 3, 1)[0].quantity).toBe(0.3); // rounded to 1 decimal place
  expect(scaleIngredients([chicken], 1)).toEqual([chicken]); // no new servings: unchanged
});

test('scaleIngredients leaves foods with no amount alone, and treats a recipe with no serving count as 1', () => {
  const salt = { item: 'Salt to taste' };
  expect(scaleIngredients([salt], 1, 2)).toEqual([salt]);
  expect(scaleIngredients([onion(1)], undefined, 2)[0].quantity).toBe(2);
  expect(scaleIngredients(undefined, 1, 2)).toEqual([]);
});
