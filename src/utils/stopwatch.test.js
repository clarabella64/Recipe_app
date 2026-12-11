// Unit tests for the stopwatch (src/utils/stopwatch.js).
import { sayTime, startStopwatch } from './stopwatch';

test('counts whole seconds since it was started', () => {
  let t = 1000;
  const seconds = startStopwatch(() => t);
  expect(seconds()).toBe(0);
  t = 35_400;
  expect(seconds()).toBe(34);
});

test('says the time in plain words', () => {
  expect(sayTime(1)).toBe('1 second');
  expect(sayTime(34)).toBe('34 seconds');
  expect(sayTime(125)).toBe('2 min 5 s');
});
