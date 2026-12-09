// Unit tests for reading the week from Fuelin (src/services/macros.js).
import { callTool } from './fuelin';
import { getWeeklyMacros } from './macros';

// Mocks (Jest moves these above the imports).
jest.mock('./fuelin', () => ({ callTool: jest.fn() }));


test('reads get_week_summary and summarises it', async () => {
  const days = [{ date: '2000-01-01', protein: 10, carb: 20, fat: 5, proteinGoal: 100, carbGoal: 200, fatGoal: 50 }];
  callTool.mockResolvedValue({ isError: false, text: JSON.stringify({ days }) });
  const week = await getWeeklyMacros();
  expect(callTool).toHaveBeenCalledWith('get_week_summary', {});
  expect(week.days).toEqual(days);
  expect(week.eaten).toEqual({ protein: 10, carb: 20, fat: 5 });
  expect(week.goal).toEqual({ protein: 100, carb: 200, fat: 50 });
});

test('throws Fuelin\'s own message when the call fails', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(getWeeklyMacros()).rejects.toThrow('Not signed in');
});

test('throws a clear message when Fuelin fails without saying why', async () => {
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(getWeeklyMacros()).rejects.toThrow('Fuelin could not load this week');
});
