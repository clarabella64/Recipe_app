import { buildShoppingList } from './shoppingList';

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
