// Unit tests for reading trends from Fuelin (src/services/trends.js).
import { callTool } from './fuelin';
import { getTrends } from './trends';
import { NUTRITION, WEIGH_INS, WELLBEING } from '../../tests/functional/trendsFixtures';

jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

const ok = (d) => ({ isError: false, text: JSON.stringify(d) });

beforeEach(() => jest.clearAllMocks());

test('reads all three trend tools for the chosen period', async () => {
  callTool.mockImplementation(async (name) => ({
    get_nutrition_trends: ok(NUTRITION), get_bodyweight_trend: ok(WEIGH_INS), get_wellbeing_trend: ok(WELLBEING),
  })[name]);
  const t = await getTrends('month');
  expect(callTool).toHaveBeenCalledWith('get_nutrition_trends', { period: 'month' });
  expect(callTool).toHaveBeenCalledWith('get_bodyweight_trend', { period: 'month' });
  expect(callTool).toHaveBeenCalledWith('get_wellbeing_trend', { period: 'month' });
  expect(t.nutrition.calories.logged).toBe(988);
  expect(t.weight.points).toHaveLength(2);
  expect(t.wellbeing.hasData).toBe(true);
});

test('one trend failing still returns the others', async () => {
  callTool.mockImplementation(async (name) => {
    if (name === 'get_bodyweight_trend') return { isError: true, text: '' };
    if (name === 'get_wellbeing_trend') throw new Error('offline');
    return ok(NUTRITION);
  });
  const t = await getTrends('week');
  expect(t.nutrition).not.toBeNull();
  expect(t.weight).toBeNull();
  expect(t.wellbeing).toBeNull();
});
