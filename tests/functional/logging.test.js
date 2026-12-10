// Functional tests for logging a recipe to Fuelin from the Recipes tab: the "Log this?" box, Undo,
// and that nothing is ever logged without a tap on "Yes, log it". Fuelin and the recipe function are faked.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipesScreen from '../../src/screens/RecipesScreen';
import { callTool } from '../../src/services/fuelin';
import { getRecipes } from '../../src/services/recipes';
import { dayLabel } from '../../src/utils/macros';
import { WEEK, TODAY, TOMORROW, fuelinOk, recipe } from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run

// Every Fuelin call the screen makes, by tool name.
const calls = (name) => callTool.mock.calls.filter((c) => c[0] === name);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    return { isError: false, text: 'ok' };
  });
  getRecipes.mockResolvedValue([recipe('Chicken wrap', 'Lunch')]);
});

// Opens Recipes on a day and asks for recipes.
async function openWithRecipes(day = TODAY) {
  await AsyncStorage.setItem('recipes_by_day', JSON.stringify({ [day]: [recipe('Chicken wrap', 'Lunch')] }));
  await render(<RecipesScreen />);
  await screen.findByText(`${dayLabel(TODAY)} (today)`, {}, { timeout: 10000 });
  if (day !== TODAY) {
    await fireEvent.press(screen.getByText('Recipes for'));
    await fireEvent.press(await screen.findByText(dayLabel(day)));
  }
  await screen.findByText('Chicken wrap');
}

test('tapping Log to Fuelin only asks first: nothing is logged until "Yes, log it"', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  expect(await screen.findByText('Log this to Fuelin?')).toBeTruthy();
  expect(calls('log_food')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Cancel'));
  expect(calls('log_food')).toHaveLength(0);
});

test('the box starts on the recipe\'s meal and 1 serving, and logs what is chosen', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await screen.findByText('Log this to Fuelin?');
  expect(screen.getByRole('button', { name: 'Lunch', selected: true })).toBeTruthy();
  expect(screen.getAllByText('500 kcal')).toHaveLength(2); // on the card and in the box
  // Change to Dinner and 2 servings.
  await fireEvent.press(screen.getByText('Dinner'));
  const more = screen.getAllByLabelText('More');
  await fireEvent.press(more[more.length - 1]);
  expect(screen.getAllByText('1000 kcal').length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByText('Yes, log it'));
  expect(await screen.findByText('✓ Logged to Fuelin')).toBeTruthy();
  expect(calls('log_food')).toEqual([['log_food', {
    slot: 'Dinner',
    day: TODAY,
    items: [{ name: 'Chicken wrap', quantity: 2, measurement: 'serving', protein: 60, fat: 30, carb: 100, calories: 1000 }],
  }]]);
  // The week is read again so "Still to eat that day" updates.
  expect(calls('get_week_summary').length).toBeGreaterThan(1);
});

test('Undo takes the log back out of Fuelin', async () => {
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  await fireEvent.press(await screen.findByText('Undo'));
  expect(await screen.findByText('Taken back out')).toBeTruthy();
  expect(calls('undo_last_log')).toEqual([['undo_last_log', {}]]);
  await fireEvent.press(screen.getByText('Done'));
});

test('if Fuelin refuses, its message is shown and the box stays open', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'log_food') return { isError: true, text: 'Unknown slot' };
    return { isError: false, text: 'ok' };
  });
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  expect(await screen.findByText('Fuelin said: Unknown slot')).toBeTruthy();
  expect(screen.getByText('Log this to Fuelin?')).toBeTruthy();
});

test('if Undo fails, its message is shown and the log stays', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_week_summary') return fuelinOk(WEEK);
    if (name === 'undo_last_log') return { isError: true, text: 'Nothing to undo' };
    return { isError: false, text: 'ok' };
  });
  await openWithRecipes();
  await fireEvent.press(screen.getByText('📝  Log to Fuelin'));
  await fireEvent.press(await screen.findByText('Yes, log it'));
  await fireEvent.press(await screen.findByText('Undo'));
  expect(await screen.findByText('Fuelin said: Nothing to undo')).toBeTruthy();
  expect(screen.getByText('✓ Logged to Fuelin')).toBeTruthy();
});

test('a day still to come has no Log to Fuelin button', async () => {
  await openWithRecipes(TOMORROW);
  expect(screen.queryByText('📝  Log to Fuelin')).toBeNull();
});
