import { summariseWeek, kcal, todayISO, dayLeft, dayLabel, dayCalories } from './macros';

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

test('dayCalories: green within 10%, amber 10-25%, red over 25%, over or under', () => {
  const day = (protein, carb, fat) =>
    ({ date: '2026-12-08', protein, carb, fat, proteinGoal: 100, carbGoal: 100, fatGoal: 20 }); // target 980 kcal
  expect(dayCalories(day(100, 100, 20), '2026-12-09')).toMatchObject({ target: 980, actual: 980, status: 'green' });
  expect(dayCalories(day(90, 90, 18), '2026-12-09').status).toBe('green'); // 10% under
  expect(dayCalories(day(80, 80, 16), '2026-12-09').status).toBe('amber'); // 20% under
  expect(dayCalories(day(120, 120, 24), '2026-12-09').status).toBe('amber'); // 20% over
  expect(dayCalories(day(70, 70, 14), '2026-12-09').status).toBe('red'); // 30% under
  expect(dayCalories(day(130, 130, 26), '2026-12-09').status).toBe('red'); // 30% over
});

test('dayCalories: no colour for future days or empty days; today is coloured against the full target', () => {
  const d = { protein: 50, carb: 50, fat: 10, proteinGoal: 100, carbGoal: 100, fatGoal: 20 };
  expect(dayCalories({ ...d, date: '2026-12-10' }, '2026-12-09').status).toBe('none'); // future
  expect(dayCalories({ ...d, date: '2026-12-09' }, '2026-12-09').status).toBe('red'); // today, 50% under so far
  expect(dayCalories({ ...d, date: '2026-12-09', protein: 130, carb: 130, fat: 26 }, '2026-12-09').status).toBe('red'); // today, already 30% over
  expect(dayCalories({ ...d, date: '2026-12-08', protein: 0, carb: 0, fat: 0 }, '2026-12-09').status).toBe('none'); // nothing logged
});

// Edge cases: odd or missing data from Fuelin.
test('summariseWeek copes with no answer at all, and with numbers sent as text or missing', () => {
  expect(summariseWeek(null, '2026-11-27').days).toEqual([]);
  const r = summariseWeek({ days: [{ date: '2026-11-27', protein: '10', carbGoal: '50' }] }, '2026-11-27');
  expect(r.eaten).toEqual({ protein: 10, carb: 0, fat: 0 });
  expect(r.goal).toEqual({ protein: 0, carb: 50, fat: 0 });
});

test('dayLeft treats missing values as 0 and reads numbers sent as text', () => {
  expect(dayLeft({})).toEqual({ protein: 0, carb: 0, fat: 0 });
  expect(dayLeft({ proteinGoal: '120', protein: '20' })).toEqual({ protein: 100, carb: 0, fat: 0 });
});

test('dayLabel handles month and year ends', () => {
  expect(dayLabel('2026-12-31')).toBe('Thursday 31 Dec');
  expect(dayLabel('2027-01-01')).toBe('Friday 1 Jan');
});

test('dayCalories says whether a day is past, today or future, and by how much it is off', () => {
  const d = { protein: 110, carb: 110, fat: 22, proteinGoal: 100, carbGoal: 100, fatGoal: 20 }; // 1078 of 980 kcal
  expect(dayCalories({ ...d, date: '2026-12-08' }, '2026-12-09')).toMatchObject({ when: 'past', status: 'green' });
  expect(dayCalories({ ...d, date: '2026-12-09' }, '2026-12-09').when).toBe('today');
  expect(dayCalories({ ...d, date: '2026-12-10' }, '2026-12-09').when).toBe('future');
  expect(dayCalories({ ...d, date: '2026-12-08' }, '2026-12-09').offBy).toBeCloseTo(0.1);
});

test('dayCalories has no colour when there is no target', () => {
  const c = dayCalories({ date: '2026-12-08', protein: 50, carb: 50, fat: 10 }, '2026-12-09');
  expect(c).toMatchObject({ target: 0, actual: 490, offBy: 0, status: 'none' });
});

test('dayCalories: just over 25% off is red, exactly 25% is amber', () => {
  const goal = { proteinGoal: 100, carbGoal: 100, fatGoal: 0, date: '2026-12-08' }; // target 800 kcal
  expect(dayCalories({ ...goal, protein: 75, carb: 75 }, '2026-12-09').status).toBe('amber'); // 600 = 25% under
  expect(dayCalories({ ...goal, protein: 74, carb: 75 }, '2026-12-09').status).toBe('red'); // 596 = 25.5% under
});
