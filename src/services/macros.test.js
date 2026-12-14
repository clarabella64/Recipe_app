// Unit tests for reading the week from Fuelin (src/services/macros.js).
import { callTool } from './fuelin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FRESH_FOR, forgetWeek, getSavedWeek, getWeeklyMacros } from './macros';

// Mocks (Jest moves those above imports).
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

describe('so the app feels quick', () => {
  const days = [{ date: '2000-01-01', protein: 10, carb: 20, fat: 5, proteinGoal: 100, carbGoal: 200, fatGoal: 50 }];
  beforeEach(async () => {
    await forgetWeek();
    callTool.mockReset();
    callTool.mockResolvedValue({ isError: false, text: JSON.stringify({ days }) });
  });
  afterEach(() => jest.useRealTimers());

  test('a read from the last minute is used again instead of asking Fuelin', async () => {
    const first = await getWeeklyMacros();
    expect(await getWeeklyMacros()).toBe(first);
    expect(callTool).toHaveBeenCalledTimes(1);
    expect(typeof first.readAt).toBe('number');
  });

  test('after a minute, or with fresh: true, Fuelin is asked again', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    await getWeeklyMacros();
    await getWeeklyMacros({ fresh: true });
    expect(callTool).toHaveBeenCalledTimes(2);
    jest.setSystemTime(1_000_000 + FRESH_FOR + 1);
    await getWeeklyMacros();
    expect(callTool).toHaveBeenCalledTimes(3);
  });

  test('two screens asking at the same time share one read', async () => {
    const [a, b] = await Promise.all([getWeeklyMacros({ fresh: true }), getWeeklyMacros({ fresh: true })]);
    expect(a).toBe(b);
    expect(callTool).toHaveBeenCalledTimes(1);
  });

  test('a failed read is not remembered', async () => {
    callTool.mockResolvedValueOnce({ isError: true, text: 'down' });
    await expect(getWeeklyMacros()).rejects.toThrow('down');
    expect((await getWeeklyMacros()).days).toEqual(days);
  });

  test('the last week read is kept on the phone, and forgotten on sign-out', async () => {
    expect(await getSavedWeek()).toBeNull();
    const week = await getWeeklyMacros();
    await new Promise((r) => setImmediate(r));
    expect(await getSavedWeek()).toEqual(week);
    await forgetWeek();
    expect(await getSavedWeek()).toBeNull();
    await getWeeklyMacros();
    expect(callTool).toHaveBeenCalledTimes(2);
  });

  test('a broken saved week counts as none', async () => {
    await AsyncStorage.setItem('last_week_read', '{not json');
    expect(await getSavedWeek()).toBeNull();
  });
});
