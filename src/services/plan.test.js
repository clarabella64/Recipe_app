// Unit tests for the weekly plan saved on the phone (src/services/plan.js).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addToPlan, loadPlan, savePlan } from './plan';

const recipe = (name) => ({ name, servings: 2, ingredients: [] });

beforeEach(() => AsyncStorage.clear());

test('an empty phone has an empty plan', async () => {
  expect(await loadPlan()).toEqual([]);
});

test('savePlan stores the plan so loadPlan reads it back', async () => {
  await savePlan([{ recipe: recipe('Chilli'), servings: 2, day: '2026-12-14' }]);
  expect(await loadPlan()).toEqual([{ recipe: recipe('Chilli'), servings: 2, day: '2026-12-14' }]);
});

test('addToPlan adds a recipe with its servings and day', async () => {
  const next = await addToPlan(recipe('Chilli'), 3, '2026-12-14');
  expect(next).toEqual([{ recipe: recipe('Chilli'), servings: 3, day: '2026-12-14' }]);
  expect(await loadPlan()).toEqual(next);
});

test('adding the same recipe on the same day again replaces it (new servings)', async () => {
  await addToPlan(recipe('Chilli'), 2, '2026-12-14');
  const next = await addToPlan(recipe('Chilli'), 4, '2026-12-14');
  expect(next).toHaveLength(1);
  expect(next[0].servings).toBe(4);
});

test('the same recipe on two different days is kept twice', async () => {
  await addToPlan(recipe('Chilli'), 2, '2026-12-14');
  const next = await addToPlan(recipe('Chilli'), 2, '2026-12-15');
  expect(next.map((p) => p.day)).toEqual(['2026-12-14', '2026-12-15']);
});

test('day defaults to empty, and replaces legacy items saved before days existed', async () => {
  await savePlan([{ recipe: recipe('Chilli'), servings: 1 }]); // legacy: no day field
  const next = await addToPlan(recipe('Chilli'), 5);
  expect(next).toEqual([{ recipe: recipe('Chilli'), servings: 5, day: '' }]);
});

test('a dated recipe does not replace a legacy item with the same name', async () => {
  await savePlan([{ recipe: recipe('Chilli'), servings: 1 }]);
  const next = await addToPlan(recipe('Chilli'), 2, '2026-12-14');
  expect(next).toHaveLength(2);
});
