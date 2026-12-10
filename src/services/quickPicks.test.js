// Unit tests for reading saved meals and recent foods from Fuelin (src/services/quickPicks.js).
import { callTool } from './fuelin';
import { getRecentFoods, getSavedMeals } from './quickPicks';
import { RECENT_FOODS, SAVED_MEALS } from '../../tests/functional/quickPicksFixtures';

jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

const ok = (d) => ({ isError: false, text: JSON.stringify(d) });

beforeEach(() => jest.clearAllMocks());

test('getSavedMeals reads get_saved_meals', async () => {
  callTool.mockResolvedValue(ok(SAVED_MEALS));
  expect(await getSavedMeals()).toEqual(SAVED_MEALS.savedMeals);
  expect(callTool).toHaveBeenCalledWith('get_saved_meals', {});
  callTool.mockResolvedValue(ok({}));
  expect(await getSavedMeals()).toEqual([]);
});

test('getRecentFoods reads the 15 newest foods unless told otherwise', async () => {
  callTool.mockResolvedValue(ok(RECENT_FOODS));
  expect(await getRecentFoods()).toEqual(RECENT_FOODS.foods);
  expect(callTool).toHaveBeenCalledWith('get_recent_foods', { limit: 15 });
  callTool.mockResolvedValue(ok({}));
  expect(await getRecentFoods(5)).toEqual([]);
  expect(callTool).toHaveBeenCalledWith('get_recent_foods', { limit: 5 });
});

test('throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(getSavedMeals()).rejects.toThrow('Not signed in');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(getRecentFoods()).rejects.toThrow('Fuelin could not load get_recent_foods');
});
