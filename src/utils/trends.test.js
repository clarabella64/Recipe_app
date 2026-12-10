// Unit tests for the trend maths (src/utils/trends.js).
import { axisLabels, nutritionTrend, weightTrend, wellbeingTrend } from './trends';
import { NUTRITION, NO_WEIGH_INS, WEIGH_INS, NO_WELLBEING, WELLBEING } from '../../tests/functional/trendsFixtures';

test('nutritionTrend gives calories per day and the average for each macro', () => {
  const t = nutritionTrend(NUTRITION);
  expect(t.days).toEqual([
    { date: '2026-12-08', label: 'Tue 8', logged: 1300, target: 1600 },
    { date: '2026-12-09', label: 'Wed 9', logged: 1100, target: 1650 },
    { date: '2026-12-10', label: 'Thu 10', logged: null, target: 1620 },
  ]);
  expect(t.calories).toEqual({ logged: 988, target: 1633 });
  expect(t.protein).toEqual({ logged: 95, target: 135 });
  expect(t.carb).toEqual({ logged: 93, target: 153 });
  expect(t.fat).toEqual({ logged: 25, target: 53 });
  expect(t.coverage).toBe('based on 2 of 7 logged days');
});

test('nutritionTrend copes with an empty or odd answer', () => {
  expect(nutritionTrend(null)).toEqual({
    days: [], calories: { logged: null, target: null }, protein: { logged: null, target: null },
    carb: { logged: null, target: null }, fat: { logged: null, target: null }, coverage: '',
  });
  expect(nutritionTrend({ macros: { calories: { series: [{ date: 'd', logged: 'x' }] } } }).days)
    .toEqual([{ date: 'd', label: 'd', logged: null, target: null }]);
});

test('weightTrend keeps the note when there are no weigh-ins', () => {
  const t = weightTrend(NO_WEIGH_INS);
  expect(t.points).toEqual([]);
  expect(t.note).toMatch(/^No weigh-ins logged/);
  expect(t.goal).toBe(64);
  expect(t.latest).toEqual({ date: '2026-05-09', weight: 68 });
});

test('weightTrend lists the weigh-ins and the change', () => {
  const t = weightTrend(WEIGH_INS);
  expect(t.points).toEqual([{ date: '2026-12-05', weight: 68 }, { date: '2026-12-09', weight: 67.4 }]);
  expect(t.change).toBe(-0.6);
  expect(t.unit).toBe('kg');
  expect(weightTrend({ series: [{ date: 'd', value: 70 }, { date: 'e' }] }).points).toEqual([{ date: 'd', weight: 70 }]);
  expect(weightTrend(undefined)).toMatchObject({ points: [], unit: 'kg', goal: null, change: null, latest: null, note: '' });
});

test('wellbeingTrend says whether any day has a score', () => {
  expect(wellbeingTrend(NO_WELLBEING).hasData).toBe(false);
  const t = wellbeingTrend(WELLBEING);
  expect(t.hasData).toBe(true);
  expect(t.average).toBe(72);
  expect(t.days[1]).toEqual({ date: '2026-12-09', label: 'Wed 9', value: 74 });
  expect(wellbeingTrend(null)).toEqual({ days: [], hasData: false, average: null, coverage: '' });
});

test('axisLabels shows every day for a week, and only the ends for a month', () => {
  const week = Array.from({ length: 7 }, (_, i) => ({ label: 'd' + i }));
  expect(axisLabels(week)).toEqual(['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6']);
  const month = Array.from({ length: 30 }, (_, i) => ({ label: 'd' + i }));
  const labels = axisLabels(month);
  expect(labels[0]).toBe('d0');
  expect(labels[29]).toBe('d29');
  expect(labels.filter(Boolean)).toHaveLength(2);
});
