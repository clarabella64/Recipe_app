import { summariseWeek, kcal, todayISO, dayLeft, dayLabel } from './macros';

const day = (date, protein, carb, fat, proteinGoal, carbGoal, fatGoal) =>
  ({ date, protein, carb, fat, proteinGoal, carbGoal, fatGoal });

const week = {
  days: [
    day('2026-11-23', 47, 50, 53, 145, 140, 55),
    day('2026-11-27', 26, 57, 7, 155, 140, 60),
    day('2026-11-28', 0, 0, 0, 155, 140, 60),
  ],
};

test('adds up what was eaten and the goal for the whole week', () => {
  const r = summariseWeek(week, '2026-11-27');
  expect(r.eaten).toEqual({ protein: 73, carb: 107, fat: 60 });
  expect(r.goal).toEqual({ protein: 455, carb: 420, fat: 175 });
});

test('"still to eat" only counts today and the days after', () => {
  const r = summariseWeek(week, '2026-11-27');
  expect(r.daysAhead).toBe(2);
  expect(r.stillToEat).toEqual({ protein: 284, carb: 223, fat: 113 });
});

test('"still to eat" never goes below zero', () => {
  const r = summariseWeek({ days: [day('2026-11-27', 300, 300, 300, 100, 100, 100)] }, '2026-11-27');
  expect(r.stillToEat).toEqual({ protein: 0, carb: 0, fat: 0 });
});

test('copes with an empty answer from Fuelin', () => {
  const r = summariseWeek({}, '2026-11-27');
  expect(r.days).toEqual([]);
  expect(r.daysAhead).toBe(0);
  expect(r.stillToEat).toEqual({ protein: 0, carb: 0, fat: 0 });
});

test('kcal uses 4 per gram of protein and carbs, 9 per gram of fat', () => {
  expect(kcal({ protein: 10, carb: 10, fat: 10 })).toBe(170);
});

test("todayISO gives the phone's local date as YYYY-MM-DD", () => {
  expect(todayISO(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
});

test('dayLeft is the day\'s goal minus what was eaten, never below zero', () => {
  const d = { protein: 50, carb: 300, fat: 0, proteinGoal: 150, carbGoal: 200, fatGoal: 70 };
  expect(dayLeft(d)).toEqual({ protein: 100, carb: 0, fat: 70 });
});

test('dayLabel turns a date into a friendly day name', () => {
  expect(dayLabel('2026-12-14')).toBe('Monday 14 Dec');
});
