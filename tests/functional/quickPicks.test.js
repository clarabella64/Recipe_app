// Functional tests for "Meals you already eat" on the Recipes tab: saved meals and recent foods from Fuelin,
// logging one (only after "Yes, log it"), and adding a saved meal to the week. Fuelin is faked.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, cleanup } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { loadPlan } from '../../src/services/plan';
import { loadMethods, writeMethod } from '../../src/services/method';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, TOMORROW, fuelinOk } from './fixtures';
import { RECENT_FOODS, SAVED_MEALS } from './quickPicksFixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
// The method-writing Cloud Function is faked; the key and error helpers behave like the real ones.
jest.mock('../../src/services/method', () => ({
  loadMethods: jest.fn(),
  writeMethod: jest.fn(),
  methodKey: (meal) => meal.id || meal.name,
  methodError: (e) => 'Could not write the method: ' + e.message + '.',
}));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run

const calls = (name) => callTool.mock.calls.filter((c) => c[0] === name);

beforeEach(async () => {
  cleanup();
  jest.clearAllMocks();
  await AsyncStorage.clear();
  loadMethods.mockResolvedValue({});
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'get_saved_meals') return fuelinOk(SAVED_MEALS);
    if (name === 'get_recent_foods') return fuelinOk(RECENT_FOODS);
    return { isError: false, text: 'ok' };
  });
});

// Opens Recipes, waits for the week, and opens the quick picks.
async function openPicks() {
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  await screen.findByText('Granola, Fage 0% Greek Yogurt');
}

test('the quick picks start closed and read nothing from Fuelin until opened', async () => {
  await render(<RecipesScreen />);
  expect(await screen.findByText('⭐  Meals you already eat', {}, { timeout: 10000 })).toBeTruthy();
  expect(calls('get_saved_meals')).toHaveLength(0);
  expect(calls('get_recent_foods')).toHaveLength(0);
});

test('opening shows saved meals with their foods and macros, and Recent foods shows recent foods', async () => {
  await openPicks();
  expect(screen.getByText('Breakfast')).toBeTruthy();
  expect(screen.getByText('303 kcal')).toBeTruthy();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getByText('Protein shake snack')).toBeTruthy();
  expect(screen.getByText('creatine, phd diet whey vanilla')).toBeTruthy();
  expect(screen.getByText('M&S · 1 bagel')).toBeTruthy();
  expect(screen.queryByText('Add to my week')).toBeNull();
  expect(await AsyncStorage.getItem('quick_picks_open')).toBe('yes');
});

test('logging a saved meal asks first, then logs each of its foods into the chosen meal', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('📝  Log'));
  expect(await screen.findByText('Log this to Fuelin?')).toBeTruthy();
  expect(calls('log_food')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Yes, log it'));
  expect(await screen.findByText('✓ Logged to Fuelin')).toBeTruthy();
  expect(calls('log_food')[0][1]).toEqual({
    slot: 'Lunch',
    day: TODAY,
    items: [
      { name: 'Granola', quantity: 1, measurement: 'serving', protein: 3, fat: 3, carb: 15, calories: 99 },
      { name: 'Fage 0% Greek Yogurt', quantity: 1, measurement: 'serving', protein: 24, fat: 0, carb: 27, calories: 204 },
    ],
  });
});

test('logging a recent food into Snack sends that food', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  await fireEvent.press(screen.getAllByText('📝  Log')[0]);
  await fireEvent.press(await screen.findByText('Snack'));
  await fireEvent.press(screen.getByText('Yes, log it'));
  await screen.findByText('✓ Logged to Fuelin');
  expect(calls('log_food')[0][1]).toEqual({
    slot: 'Snack',
    day: TODAY,
    items: [{ name: 'Protein shake snack', quantity: 1, measurement: 'serving', protein: 36, fat: 3, carb: 6, calories: 195 }],
  });
  await fireEvent.press(screen.getByText('Done'));
  expect(screen.queryByText('✓ Logged to Fuelin')).toBeNull();
});

test('a saved meal can be added to the week, with its weights on the Shopping list', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Add to my week'));
  expect(await screen.findByText('Added ✓')).toBeTruthy();
  const plan = await loadPlan();
  expect(plan).toHaveLength(1);
  expect(plan[0].day).toBe(TODAY);
  expect(plan[0].recipe.name).toBe('Breakfast');
  expect(plan[0].recipe.ingredients[0]).toEqual({ item: 'Granola', quantity: 30, unit: 'g', aisle: 'Other' });
});

test('on a day still to come, picks can be added to the week but not logged', async () => {
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('Recipes for'));
  await fireEvent.press(await screen.findByText(dayLabel(TOMORROW)));
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  await screen.findByText('Breakfast');
  expect(screen.queryByText('📝  Log')).toBeNull();
  expect(screen.getByText('Add to my week')).toBeTruthy();
});

test('empty lists and Fuelin errors are explained', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return fuelinOk({});
  });
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`);
  await fireEvent.press(screen.getByText('⭐  Meals you already eat'));
  expect(await screen.findByText('No saved meals in Fuelin yet.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getByText('Nothing logged recently.')).toBeTruthy();
});

test('a Fuelin error is shown, and Hide closes the picks', async () => {
  await AsyncStorage.setItem('quick_picks_open', 'yes');
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return { isError: true, text: 'Fuelin is down' };
  });
  await render(<RecipesScreen />);
  expect(await screen.findByText('Could not load your meals: Fuelin is down')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide ▴'));
  expect(screen.queryByText('Could not load your meals: Fuelin is down')).toBeNull();
});

test('Show recipe on a saved meal lists its foods with amounts, and Method offers to write one', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('• 30 g Granola')).toBeTruthy();
  expect(screen.getByText('• 230 g Fage 0% Greek Yogurt')).toBeTruthy();
  expect(screen.queryByText('Granola, Fage 0% Greek Yogurt')).toBeNull();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Fuelin doesn\'t keep a method for saved meals. Claude can write one from these ingredients.')).toBeTruthy();
  expect(screen.getByText('✨  Write the method with Claude')).toBeTruthy();
  expect(writeMethod).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Hide recipe ▴'));
  expect(screen.getByText('Granola, Fage 0% Greek Yogurt')).toBeTruthy();
});

test('a recent food made of several things lists them; a single food has no Show recipe', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  expect(screen.getAllByText('Show recipe ▾')).toHaveLength(1);
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('• creatine')).toBeTruthy();
  expect(screen.getByText('• phd diet whey vanilla')).toBeTruthy();
});

test('a saved meal made for several servings says the amounts are for all of them', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'get_saved_meals') return fuelinOk({ savedMeals: [{ ...SAVED_MEALS.savedMeals[0], servings: 2 }] });
    return fuelinOk({ foods: [] });
  });
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  expect(screen.getByText('For all 2 servings')).toBeTruthy();
});

test('Write the method asks Claude once with the meal\'s ingredients and shows the steps', async () => {
  writeMethod.mockResolvedValue(['Spoon the yoghurt into a bowl.', 'Top with the granola.']);
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(await screen.findByText('Top with the granola.')).toBeTruthy();
  expect(screen.getByText('Written by Claude from your ingredients.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
  expect(writeMethod).toHaveBeenCalledTimes(1);
  const [recipeSent, key] = writeMethod.mock.calls[0];
  expect(key).toBe('m1');
  expect(recipeSent.name).toBe('Breakfast');
  expect(recipeSent.ingredients[0]).toEqual({ item: 'Granola', quantity: 30, unit: 'g', aisle: 'Other' });
});

test('a method written before is shown straight away, without asking Claude again', async () => {
  loadMethods.mockResolvedValue({ m1: ['Mix it all together.'] });
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  expect(await screen.findByText('Mix it all together.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
  expect(writeMethod).not.toHaveBeenCalled();
});

test('if Claude can\'t write the method, the reason is shown and the button stays', async () => {
  writeMethod.mockRejectedValue(new Error('No method came back. Try again'));
  await openPicks();
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(await screen.findByText('Could not write the method: No method came back. Try again.')).toBeTruthy();
  expect(screen.getByText('✨  Write the method with Claude')).toBeTruthy();
});

test('a recent food has no Write the method button', async () => {
  await openPicks();
  await fireEvent.press(screen.getByText('Recent foods'));
  await fireEvent.press(screen.getByText('Show recipe ▾'));
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('There\'s no method for this one.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
});

afterEach(() => cleanup());
