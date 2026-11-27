jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

import { callTool } from './fuelin';
import { importFuelinAvoids, loadPrefs, savePrefs } from './preferences';

test('starts with empty lists', async () => {
  expect(await loadPrefs()).toEqual({ include: [], exclude: [] });
});

test('saves and loads the food lists', async () => {
  await savePrefs({ include: ['chicken'], exclude: ['mushrooms'] });
  expect(await loadPrefs()).toEqual({ include: ['chicken'], exclude: ['mushrooms'] });
});

test('adds Fuelin avoids and intolerances without duplicates', async () => {
  callTool.mockResolvedValue({
    isError: false,
    text: JSON.stringify({ dietaryPreference: 'omnivore', avoids: ['Fish', 'Tofu'], intolerances: ['Lactose'] }),
  });
  const r = await importFuelinAvoids({ include: [], exclude: ['fish'] });
  expect(callTool).toHaveBeenCalledWith('get_dietary_profile', {});
  expect(r.exclude).toEqual(['fish', 'Tofu', 'Lactose']);
  expect(r.dietaryPreference).toBe('omnivore');
});

test('shows a clear error if Fuelin fails', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(importFuelinAvoids({ include: [], exclude: [] })).rejects.toThrow('Not signed in');
});
