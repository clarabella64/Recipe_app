// Functional tests for the Recipes tab: choosing a day, asking for that day's recipes,
// the dinner choices, servings, and adding recipes to the week.
// Fuelin and the recipe Cloud Function are faked; the screen, plan, preferences and maths are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { getRecipes } from '../../src/services/recipes';
import { loadPlan } from '../../src/services/plan';
import { dayLabel } from '../../src/utils/macros';
import {
  WEEK, TODAY, TOMORROW, TWO_DAYS_AGO, YESTERDAY, IN_TWO_DAYS, DAY_RECIPES, fuelinOk, recipe, textOf,
} from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  callTool.mockResolvedValue(fuelinOk(WEEK));
  getRecipes.mockResolvedValue(DAY_RECIPES);
});

// Opens the screen and waits until Fuelin's week has loaded.
async function openRecipes() {
  const view = await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  return view;
}

// Taps the suggest button and waits for the recipes to appear.
async function suggest() {
  await fireEvent.press(screen.getByText(/Suggest recipes for this day|New ideas for this day/));
  await screen.findByText('Overnight oats');
}

test('asks Claire to sign in to Fuelin first when the week cannot be read', async () => {
  callTool.mockRejectedValue(new Error('Not signed in to Fuelin'));
  await render(<RecipesScreen />);
  expect(await screen.findByText('Sign in to Fuelin on the This week tab first, then come back here.')).toBeTruthy();
  expect(screen.queryByText(/Suggest recipes/)).toBeNull();
});

test('starts on today, with what is still to eat that day and an empty-state card', async () => {
  await openRecipes();
  expect(screen.getByText('Still to eat that day')).toBeTruthy();
  expect(screen.getByText('490 kcal')).toBeTruthy();
  expect(screen.getByText('P 50 g')).toBeTruthy();
  expect(screen.getByText('C 50 g')).toBeTruthy();
  expect(screen.getByText('F 10 g')).toBeTruthy();
  expect(screen.getByText('Moderate carb')).toBeTruthy();
  expect(screen.getByText('No recipes for this day yet')).toBeTruthy();
  expect(screen.getByText('✨  Suggest recipes for this day')).toBeTruthy();
});

test('the day dropdown lists every day with a Today label and its carb level', async () => {
  await openRecipes();
  await fireEvent.press(screen.getByText('Recipes for'));
  expect(await screen.findByText('Choose a day')).toBeTruthy();
  for (const d of [TWO_DAYS_AGO, YESTERDAY, TODAY, TOMORROW, IN_TWO_DAYS]) expect(screen.getByText(dayLabel(d))).toBeTruthy();
  expect(screen.getByText('Today')).toBeTruthy();
  expect(screen.getByText('Higher carb')).toBeTruthy();
  expect(screen.getByText('Lower carb')).toBeTruthy();
  expect(screen.getByText('Zero carb')).toBeTruthy();
  expect(screen.getAllByText('Moderate carb')).toHaveLength(3); // two days in the list, plus the Still to eat card
});

test('suggesting sends the day, its carb level and what is left, plus dinner styles, spice and 3 dinners', async () => {
  await AsyncStorage.setItem('food_prefs', JSON.stringify({
    include: ['salmon'], exclude: ['mushrooms'], cuisines: ['Mexican', 'Indian'], spice: 'hot', dietaryPreference: 'omnivore',
  }));
  await openRecipes();
  await suggest();
  expect(getRecipes).toHaveBeenCalledWith({
    day: dayLabel(TODAY),
    carbLevel: 'moderate carb',
    stillToEat: { protein: 50, carb: 50, fat: 10 },
    include: ['salmon'],
    exclude: ['mushrooms'],
    dietaryPreference: 'omnivore',
    cuisines: ['Mexican', 'Indian'],
    spice: 'hot',
    dinnerOptions: 3,
  });
  expect(screen.getByText('↻  New ideas for this day')).toBeTruthy();
});

test('shows Breakfast, Lunch, then the 3 dinners under "choose one of 3", then the Snack', async () => {
  await openRecipes();
  await suggest();
  const names = /^(Overnight oats|Chicken wrap|Beef tacos|Paneer curry|Teriyaki salmon|Greek yoghurt pot)$|Dinner: choose one of 3$/;
  const order = screen.getAllByText(names).map(textOf).map((t) => (t.endsWith('choose one of 3') ? 'HEADING' : t));
  expect(order).toEqual([
    'Overnight oats', 'Chicken wrap', 'HEADING', 'Beef tacos', 'Paneer curry', 'Teriyaki salmon', 'Greek yoghurt pot',
  ]);
});

test('each card shows its meal and style labels, time and macro pills', async () => {
  await openRecipes();
  await suggest();
  expect(screen.getByText('Mexican')).toBeTruthy();
  expect(screen.getByText('Indian')).toBeTruthy();
  expect(screen.getByText('Japanese')).toBeTruthy();
  expect(screen.getAllByText('Dinner')).toHaveLength(3);
  expect(screen.getAllByText('⏱ 20 min · serves 1')).toHaveLength(6);
  expect(screen.getAllByText('500 kcal')).toHaveLength(6);
});

test('Show recipe opens an Ingredients tab, Method shows the numbered steps, and Hide recipe closes them', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Show recipe ▾')[0]);
  expect(screen.getByRole('tab', { name: 'Ingredients', selected: true })).toBeTruthy();
  expect(screen.getByText('For 1 serving')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  expect(screen.queryByText('Chop it.')).toBeNull();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Chop it.')).toBeTruthy();
  expect(screen.getByText('Cook it.')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Hide recipe ▴'));
  expect(screen.queryByText('Ingredients')).toBeNull();
  expect(screen.queryByText('Method')).toBeNull();
});

test('the − and + control changes servings and says "serving" or "servings"', async () => {
  await openRecipes();
  await suggest();
  expect(screen.getAllByText('serving')).toHaveLength(6);
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  expect(screen.getAllByText('servings')).toHaveLength(1);
  await fireEvent.press(screen.getAllByLabelText('Less')[0]);
  await fireEvent.press(screen.getAllByLabelText('Less')[0]); // never goes below 1
  expect(screen.getAllByText('serving')).toHaveLength(6);
});

test('choosing 2 servings doubles the ingredient amounts, and Method says to use those amounts', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Show recipe ▾')[0]);
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  expect(screen.getByText('For 2 servings')).toBeTruthy();
  expect(screen.getByText('• 2 pcs Onion')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('The method was written for 1 serving. Use the amounts on the Ingredients tab.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Ingredients'));
  await fireEvent.press(screen.getAllByLabelText('Less')[0]);
  expect(screen.getByText('For 1 serving')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
});

test('Add to my week saves the recipe for that day and says where it went', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Add to my week')[0]);
  expect(await screen.findByText('Added ✓')).toBeTruthy();
  expect(screen.getByText(`Added to ${dayLabel(TODAY)}. The ingredients are on your Shopping list.`)).toBeTruthy();
  const plan = await loadPlan();
  expect(plan).toHaveLength(1);
  expect(plan[0]).toMatchObject({ servings: 1, day: TODAY, recipe: { name: 'Overnight oats' } });
});

test('changing servings after adding offers Update my week, which replaces the entry', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Add to my week')[0]);
  await screen.findByText('Added ✓');
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  expect(screen.getByText('Update my week')).toBeTruthy();
  await fireEvent.press(screen.getByText('Update my week'));
  expect(await screen.findByText('Added ✓')).toBeTruthy();
  const plan = await loadPlan();
  expect(plan).toHaveLength(1);
  expect(plan[0].servings).toBe(2);
});

test('each day keeps its own recipes when switching days', async () => {
  await openRecipes();
  await suggest();

  await fireEvent.press(screen.getByText('Recipes for'));
  await fireEvent.press(await screen.findByText(dayLabel(TOMORROW)));
  expect(await screen.findByText('No recipes for this day yet')).toBeTruthy();
  expect(screen.queryByText('Overnight oats')).toBeNull();
  expect(screen.getByText('Zero carb')).toBeTruthy();

  getRecipes.mockResolvedValue([recipe('Porridge', 'Breakfast')]);
  await fireEvent.press(screen.getByText('✨  Suggest recipes for this day'));
  expect(await screen.findByText('Porridge')).toBeTruthy();
  expect(getRecipes.mock.calls[1][0]).toMatchObject({ day: dayLabel(TOMORROW), carbLevel: 'zero carb' });

  await fireEvent.press(screen.getByText('Recipes for'));
  await fireEvent.press(await screen.findByText(dayLabel(TODAY)));
  expect(await screen.findByText('Overnight oats')).toBeTruthy();
  expect(screen.queryByText('Porridge')).toBeNull();
});

test("each day's recipes are still there after closing and reopening the screen", async () => {
  const first = await openRecipes();
  await suggest();
  await first.unmount();

  await openRecipes();
  expect(await screen.findByText('Overnight oats')).toBeTruthy();
  expect(screen.getByText('↻  New ideas for this day')).toBeTruthy();
});

test('a failed request shows the error and keeps the screen usable', async () => {
  getRecipes.mockRejectedValue(new Error('No recipes came back. Try again.'));
  await openRecipes();
  await fireEvent.press(screen.getByText('✨  Suggest recipes for this day'));
  expect(await screen.findByText('Error: No recipes came back. Try again.')).toBeTruthy();
  expect(screen.getByText('✨  Suggest recipes for this day')).toBeTruthy();
});

test('speed: says how long the recipes took', async () => {
  await openRecipes();
  await suggest();
  expect(screen.getByText(/^Ready in \d+ seconds?\.$/)).toBeTruthy();
});
