// Regression tests: one test for each problem that was fixed in an earlier step, so it can never come back.
// Each test names the step (see steps/) where the fix was made.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import ShoppingScreen from '../../src/screens/ShoppingScreen';
import WeekScreen from '../../src/screens/WeekScreen';
import { callTool } from '../../src/services/fuelin';
import { getAccessToken } from '../../src/services/fuelinAuth';
import { getRecipes } from '../../src/services/recipes';
import { loadPlan, savePlan } from '../../src/services/plan';
import { loadPrefs } from '../../src/services/preferences';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, DAY_RECIPES, fuelinOk, recipe } from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/fuelinAuth', () => ({
  signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(),
}));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getAccessToken.mockResolvedValue('token');
  callTool.mockResolvedValue(fuelinOk(WEEK));
  getRecipes.mockResolvedValue(DAY_RECIPES);
});

// Opens Recipes, waits for the week, and asks for today's recipes.
async function recipesForToday() {
  await render(<RecipesScreen />);
  await fireEvent.press(await screen.findByText('✨  Suggest recipes for this day'));
  await screen.findByText('Overnight oats');
}

test('step 16: one serving says "serving", not "1 servings", on Recipes and Shopping', async () => {
  await recipesForToday();
  expect(screen.getAllByText('serving').length).toBeGreaterThan(0);
  expect(screen.queryByText(/1 servings/)).toBeNull();

  await savePlan([{ recipe: recipe('Rice bowl', 'Lunch'), servings: 1, day: TODAY }]);
  await render(<ShoppingScreen />);
  expect(await screen.findByText('1 serving')).toBeTruthy();
  expect(screen.queryByText('1 servings')).toBeNull();
});

test('step 16: Update my week replaces the recipe rather than adding it twice', async () => {
  await recipesForToday();
  await fireEvent.press(screen.getAllByText('Add to my week')[0]);
  await screen.findByText('Added ✓');
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  await fireEvent.press(screen.getByText('Update my week'));
  await screen.findByText('Added ✓');
  const plan = await loadPlan();
  expect(plan).toHaveLength(1);
  expect(plan[0].servings).toBe(2);
});

test('step 18: recipes added before days existed still show on Shopping and can be removed', async () => {
  const old = recipe('Old curry', 'Dinner');
  delete old.cuisine;
  await savePlan([{ recipe: old, servings: 2 }]); // no day saved
  await render(<ShoppingScreen />);
  expect(await screen.findByText('Old curry')).toBeTruthy();
  expect(screen.getByText('2 servings')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Remove Old curry'));
  expect(await screen.findByText('Your list is empty')).toBeTruthy();
  expect(await loadPlan()).toEqual([]);
});

test('step 23: food choices saved before dinner styles existed load with any style and mild spice', async () => {
  await AsyncStorage.setItem('food_prefs', JSON.stringify({ include: ['salmon'], exclude: ['tofu'] }));
  expect(await loadPrefs()).toEqual({ include: ['salmon'], exclude: ['tofu'], cuisines: [], spice: 'mild' });
  await recipesForToday();
  expect(getRecipes).toHaveBeenCalledWith(expect.objectContaining({ cuisines: [], spice: 'mild' }));
});

test('step 24: recipes saved before styles existed show without a style label', async () => {
  const noStyle = DAY_RECIPES.map(({ cuisine, ...r }) => r);
  await AsyncStorage.setItem('recipes_by_day', JSON.stringify({ [TODAY]: noStyle }));
  await render(<RecipesScreen />);
  expect(await screen.findByText('Overnight oats')).toBeTruthy();
  for (const style of ['British', 'Mexican', 'Indian', 'Japanese']) expect(screen.queryByText(style)).toBeNull();
});

test('step 25: on This week, the carb level has its own line with a capital, not squeezed next to Today', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText(dayLabel(TODAY))).toBeTruthy();
  expect(screen.getAllByText('Moderate carb').length).toBeGreaterThan(0);
  expect(screen.queryByText('moderate carb')).toBeNull();
});

test('step 27: today is coloured against the whole day target and says "so far"', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText('490 / 980 kcal so far')).toBeTruthy();
  expect(screen.getByText('50% under')).toBeTruthy();
});

test('step 28: the Choose a day list shows a Today label and the carb level on its own line, not "· today"', async () => {
  await render(<RecipesScreen />);
  await fireEvent.press(await screen.findByText('Recipes for'));
  expect(await screen.findByText('Choose a day')).toBeTruthy();
  expect(screen.getByText(dayLabel(TODAY))).toBeTruthy();
  expect(screen.getByText('Today')).toBeTruthy();
  expect(screen.queryByText(/· today/)).toBeNull();
  expect(screen.queryByText(/moderate carb/)).toBeNull();
});

test('fix: when Fuelin fails to load, Refresh and Sign out are still there, so an expired sign-in can be fixed', async () => {
  const { signOut } = require('../../src/services/fuelinAuth');
  callTool.mockResolvedValue({ text: 'Fuelin sign-in expired. Sign in again.', isError: true });
  await render(<WeekScreen />);
  expect(await screen.findByText('Error: Fuelin sign-in expired. Sign in again.')).toBeTruthy();

  // Refresh works once Fuelin is back.
  callTool.mockResolvedValue(fuelinOk(WEEK));
  await fireEvent.press(screen.getByText('↻  Refresh'));
  expect(await screen.findByText('Day by day')).toBeTruthy();

  // And after another failure, signing out goes back to the connect card with the old error cleared.
  callTool.mockResolvedValue({ text: 'Fuelin sign-in expired. Sign in again.', isError: true });
  await fireEvent.press(screen.getByText('↻  Refresh'));
  await screen.findByText('Error: Fuelin sign-in expired. Sign in again.');
  await fireEvent.press(screen.getByText('Sign out of Fuelin'));
  expect(signOut).toHaveBeenCalled();
  expect(await screen.findByText('Connect your Fuelin account')).toBeTruthy();
  expect(screen.queryByText(/^Error:/)).toBeNull();
});
