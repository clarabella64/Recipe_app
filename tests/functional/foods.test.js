// Functional tests for the My foods tab: food lists, the Fuelin import, dinner styles and spice level.
// Only Fuelin is faked; the screen, preferences service and phone storage (in-memory) are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import FoodsScreen from '../../src/screens/FoodsScreen';
import { callTool } from '../../src/services/fuelin';
import { loadPrefs } from '../../src/services/preferences';
import { fuelinOk } from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

// Types a food into one of the two lists and taps its Add button (0 = include, 1 = avoid).
async function addFood(list, food) {
  const hint = list === 0 ? 'e.g. chicken' : 'e.g. mushrooms';
  await fireEvent.changeText(screen.getByPlaceholderText(hint), food);
  await fireEvent.press(screen.getAllByText('Add')[list]);
}

test('a new phone starts with both lists empty', async () => {
  await render(<FoodsScreen />);
  expect(await screen.findAllByText('Nothing yet')).toHaveLength(2);
});

test('adding foods puts them in the right list as chips and saves them', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await addFood(0, 'salmon');
  await addFood(1, 'mushrooms');
  expect(await screen.findByText('salmon')).toBeTruthy();
  expect(screen.getByText('mushrooms')).toBeTruthy();
  expect(screen.queryByText('Nothing yet')).toBeNull();
  const saved = await loadPrefs();
  expect(saved.include).toEqual(['salmon']);
  expect(saved.exclude).toEqual(['mushrooms']);
});

test('the same food twice, in any capitals, is only added once', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await addFood(0, 'Salmon');
  await addFood(0, 'salmon');
  await addFood(0, '  SALMON ');
  expect(screen.getAllByText(/salmon/i)).toHaveLength(1);
  expect((await loadPrefs()).include).toEqual(['Salmon']);
});

test('the Add button does nothing until something is typed', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await fireEvent.press(screen.getAllByText('Add')[0]);
  expect(screen.getAllByText('Nothing yet')).toHaveLength(2);
});

test('tapping a chip removes that food', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await addFood(0, 'salmon');
  await addFood(0, 'rice');
  await fireEvent.press(screen.getByLabelText('Remove salmon'));
  expect(screen.queryByText('salmon')).toBeNull();
  expect(screen.getByText('rice')).toBeTruthy();
  expect((await loadPrefs()).include).toEqual(['rice']);
});

test('foods are still there after closing and reopening the screen', async () => {
  const first = await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await addFood(1, 'tofu');
  await first.unmount();

  await render(<FoodsScreen />);
  expect(await screen.findByText('tofu')).toBeTruthy();
});

test('importing from Fuelin adds its avoids and intolerances without duplicates', async () => {
  callTool.mockResolvedValue(fuelinOk({ dietaryPreference: 'pescatarian', avoids: ['Fish', 'Tofu'], intolerances: ['Lactose'] }));
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await addFood(1, 'fish');

  await fireEvent.press(screen.getByText('Add my avoid list from Fuelin'));
  expect(await screen.findByText('Added your avoid list from Fuelin ✓')).toBeTruthy();
  expect(callTool).toHaveBeenCalledWith('get_dietary_profile', {});
  expect(screen.getByText('Tofu')).toBeTruthy();
  expect(screen.getByText('Lactose')).toBeTruthy();
  const saved = await loadPrefs();
  expect(saved.exclude).toEqual(['fish', 'Tofu', 'Lactose']);
  expect(saved.dietaryPreference).toBe('pescatarian');
});

test('a failed Fuelin import shows the error and changes nothing', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in to Fuelin' });
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await fireEvent.press(screen.getByText('Add my avoid list from Fuelin'));
  expect(await screen.findByText('Error: Not signed in to Fuelin')).toBeTruthy();
  expect(screen.getAllByText('Nothing yet')).toHaveLength(2);
});

test('dinner styles turn on with a tick, off again, and are saved', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  await fireEvent.press(screen.getByText('🌮  Mexican'));
  await fireEvent.press(screen.getByText('🍛  Indian'));
  expect(screen.getByText('🌮  Mexican  ✓')).toBeTruthy();
  expect(screen.getByText('🍛  Indian  ✓')).toBeTruthy();
  expect((await loadPrefs()).cuisines).toEqual(['Mexican', 'Indian']);

  await fireEvent.press(screen.getByText('🌮  Mexican  ✓'));
  expect(screen.getByText('🌮  Mexican')).toBeTruthy();
  expect((await loadPrefs()).cuisines).toEqual(['Indian']);
});

test('the spice level starts on Mild and the choice is saved', async () => {
  await render(<FoodsScreen />);
  await screen.findAllByText('Nothing yet');
  expect((await loadPrefs()).spice).toBe('mild');
  for (const label of ['No heat', 'Mild', 'Medium', 'Hot']) expect(screen.getByText(label)).toBeTruthy();
  await fireEvent.press(screen.getByText('Hot'));
  expect((await loadPrefs()).spice).toBe('hot');
});

test('choices saved before dinner styles existed still load, and new choices can be added', async () => {
  await AsyncStorage.setItem('food_prefs', JSON.stringify({ include: ['salmon'], exclude: [] }));
  await render(<FoodsScreen />);
  expect(await screen.findByText('salmon')).toBeTruthy();
  await fireEvent.press(screen.getByText('🥢  Asian'));
  expect(screen.getByText('🥢  Asian  ✓')).toBeTruthy();
  const saved = await loadPrefs();
  expect(saved).toMatchObject({ include: ['salmon'], cuisines: ['Asian'], spice: 'mild' });
});
