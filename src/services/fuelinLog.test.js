// Unit tests for logging food to Fuelin and undoing it (src/services/fuelinLog.js).
import { callTool } from './fuelin';
import { logFood, undoLastLog } from './fuelinLog';

jest.mock('./fuelin', () => ({ callTool: jest.fn() }));

const ITEMS = [{ name: 'Wrap', quantity: 1, measurement: 'serving', protein: 30, fat: 15, carb: 50, calories: 500 }];

beforeEach(() => jest.clearAllMocks());

test('logFood sends the meal, day and items to log_food', async () => {
  callTool.mockResolvedValue({ isError: false, text: 'Logged' });
  await expect(logFood({ slot: 'Lunch', day: '2026-12-10', items: ITEMS })).resolves.toBe('Logged');
  expect(callTool).toHaveBeenCalledWith('log_food', { slot: 'Lunch', day: '2026-12-10', items: ITEMS });
});

test('logFood throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'No slot called Snack' });
  await expect(logFood({ slot: 'Snack', day: '2026-12-10', items: ITEMS })).rejects.toThrow('No slot called Snack');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(logFood({ slot: 'Snack', day: '2026-12-10', items: ITEMS })).rejects.toThrow('Fuelin could not log this');
});

test('undoLastLog calls undo_last_log with no inputs', async () => {
  callTool.mockResolvedValue({ isError: false, text: 'Removed' });
  await expect(undoLastLog()).resolves.toBe('Removed');
  expect(callTool).toHaveBeenCalledWith('undo_last_log', {});
});

test('undoLastLog throws Fuelin\'s own message, or a clear one', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Nothing to undo' });
  await expect(undoLastLog()).rejects.toThrow('Nothing to undo');
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(undoLastLog()).rejects.toThrow('Fuelin could not undo the log');
});
