# Step: trends on This week

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire wants to see how she's doing over time. This week gets a **📈 Trends** card at the bottom with three charts from Fuelin, for the last **Week** or **Month**:

- **Calories each day**: a green column for what she logged, over a grey column for her target, plus her average protein, carbs and fat against target.
- **Body weight**: a dot for each weigh-in, her latest weight, the change and her goal. With no weigh-ins it shows Fuelin's own note (for example "No weigh-ins logged between Nov 6 and Dec 10").
- **Wellbeing**: her daily wellbeing score out of 100, or a note that there are no check-ins yet.

The card is closed until she taps it, and the app remembers if she left it open, so This week stays quick. It only reads from Fuelin (`get_nutrition_trends`, `get_bodyweight_trend`, `get_wellbeing_trend`). No new packages: the charts are plain coloured boxes.

Step 30 must be done first.

## 1. Make a new file `src/utils/trends.js` with exactly this code

```js
// Turns Fuelin's trend answers into simple lists for the charts on This week. Pure maths, easy to test.
// Every function copes with missing or odd data by returning empty lists, so a chart just shows nothing.

const num = (x) => (x == null || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
const list = (x) => (Array.isArray(x) ? x : []);

// get_nutrition_trends → calories per day ({ date, label, logged, target }) plus averages for each macro.
export function nutritionTrend(data) {
  const macros = (data && data.macros) || {};
  const days = list(macros.calories && macros.calories.series).map((p) => ({
    date: p.date, label: p.label || p.date, logged: num(p.logged), target: num(p.target),
  }));
  const avg = (key) => {
    const m = macros[key] || {};
    return { logged: num(m.avgLogged), target: num(m.avgTarget) };
  };
  return {
    days,
    calories: avg('calories'),
    protein: avg('protein'),
    carb: avg('carb'),
    fat: avg('fat'),
    coverage: (data && data.score && data.score.coverageLabel) || '',
  };
}

// get_bodyweight_trend → weigh-ins ({ date, weight }), oldest first, with the unit, goal, change and any note.
export function weightTrend(data) {
  const d = data || {};
  const points = list(d.series)
    .map((p) => ({ date: p.date, weight: num(p.weight != null ? p.weight : p.value) }))
    .filter((p) => p.weight != null);
  const stats = d.periodStats || {};
  return {
    points,
    unit: d.unit || 'kg',
    goal: num(d.goal),
    change: num(stats.change),
    latest: d.latestWeighIn && num(d.latestWeighIn.weight) != null ? d.latestWeighIn : null,
    note: d.note || '',
  };
}

// get_wellbeing_trend → the daily wellbeing score ({ date, label, value }, 0 to 100) and whether any day has one.
export function wellbeingTrend(data) {
  const score = (data && data.score) || {};
  const days = list(score.series).map((p) => ({ date: p.date, label: p.label || p.date, value: num(p.value) }));
  return {
    days,
    hasData: days.some((p) => p.value != null),
    average: num(score.current),
    coverage: score.coverageLabel || '',
  };
}

// For a chart's x-axis: every label for a week, but only the first and last for a longer period.
export function axisLabels(days) {
  if (days.length <= 7) return days.map((d) => d.label);
  return days.map((d, n) => (n === 0 || n === days.length - 1 ? d.label : ''));
}
```

## 2. Make a new file `src/services/trends.js` with exactly this code

```js
// Reads Claire's trends from Fuelin (read-only): nutrition, body weight and wellbeing.
import { callTool } from './fuelin';
import { nutritionTrend, weightTrend, wellbeingTrend } from '../utils/trends';

// Calls one trend tool for a period ('week' or 'month') and returns its parsed answer.
async function read(tool, period) {
  const r = await callTool(tool, { period });
  if (r.isError) throw new Error(r.text || 'Fuelin could not load ' + tool);
  return JSON.parse(r.text);
}

// All three trends for a period. One that fails comes back as null, so the others still show.
export async function getTrends(period) {
  const [n, w, b] = await Promise.allSettled([
    read('get_nutrition_trends', period),
    read('get_bodyweight_trend', period),
    read('get_wellbeing_trend', period),
  ]);
  return {
    nutrition: n.status === 'fulfilled' ? nutritionTrend(n.value) : null,
    weight: w.status === 'fulfilled' ? weightTrend(w.value) : null,
    wellbeing: b.status === 'fulfilled' ? wellbeingTrend(b.value) : null,
  };
}
```

## 3. Make a new file `src/components/Trends.js` with exactly this code

```js
// The Trends card on This week: calories against target, body weight and wellbeing, for the last week or month.
// It's closed until Claire opens it (the app remembers), so This week stays quick. Reads Fuelin only.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTrends } from '../services/trends';
import { axisLabels } from '../utils/trends';
import { colors, macro, radius, spacing, type } from '../theme';
import { Card } from './ui';

const OPEN_KEY = 'trends_open';
const CHART_HEIGHT = 90;
const PERIODS = [{ key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];
const n = (x) => Math.round(x).toLocaleString();

// A column chart. Each day's light column is the target (if any), and the coloured one is what was logged.
function Columns({ days, colour, max }) {
  const top = max || Math.max(1, ...days.map((d) => Math.max(d.value || 0, d.target || 0)));
  const h = (v) => Math.max(0, Math.min(1, (v || 0) / top)) * CHART_HEIGHT;
  const labels = axisLabels(days);
  return (
    <View>
      <View style={styles.chart}>
        {days.map((d) => (
          <View key={d.date} style={styles.col}>
            {d.target != null && <View style={[styles.target, { height: h(d.target) }]} />}
            {d.value != null && <View style={[styles.fill, { height: h(d.value), backgroundColor: colour }]} />}
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        {labels.map((l, i) => (
          <Text key={i} style={[styles.axisText, days.length > 7 && i === labels.length - 1 && { textAlign: 'right' }]} numberOfLines={1}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

// A dot for each weigh-in, higher when heavier.
function WeightDots({ points }) {
  const ws = points.map((p) => p.weight);
  const lo = Math.min(...ws) - 0.5;
  const hi = Math.max(...ws) + 0.5;
  return (
    <View style={styles.chart}>
      {points.map((p) => (
        <View key={p.date} style={styles.col}>
          <View style={[styles.dot, { bottom: ((p.weight - lo) / (hi - lo)) * (CHART_HEIGHT - 10) }]} />
        </View>
      ))}
    </View>
  );
}

// "Protein  95 / 135 g a day" for the averages under the calories chart.
function AvgLine({ label, avg, unit, colour }) {
  if (avg.logged == null || avg.target == null) return null;
  return (
    <View style={styles.avgRow}>
      <View style={[styles.key, { backgroundColor: colour }]} />
      <Text style={styles.avgLabel}>{label}</Text>
      <Text style={type.small}>{n(avg.logged)} / {n(avg.target)} {unit}</Text>
    </View>
  );
}

// refreshKey: change it (e.g. to the time This week was read) to read the trends again while the card is open.
export default function Trends({ refreshKey }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // Open it again if it was open last time.
  useEffect(() => {
    AsyncStorage.getItem(OPEN_KEY).then((v) => setOpen(v === 'yes'));
  }, []);

  const load = useCallback(() => {
    getTrends(period)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError('Could not load trends: ' + e.message));
  }, [period]);

  useEffect(() => {
    if (open) load();
  }, [open, load, refreshKey]);

  function toggle() {
    const next = !open;
    setOpen(next);
    AsyncStorage.setItem(OPEN_KEY, next ? 'yes' : 'no');
  }

  const nu = data && data.nutrition;
  const wt = data && data.weight;
  const wb = data && data.wellbeing;

  return (
    <Card>
      <Pressable onPress={toggle} style={styles.header} accessibilityRole="button">
        <Text style={styles.title}>📈  Trends</Text>
        <Text style={styles.link}>{open ? 'Hide ▴' : 'Show ▾'}</Text>
      </Pressable>

      {open && (
        <>
          <View style={styles.periods}>
            {PERIODS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                style={[styles.chip, p.key === period && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: p.key === period }}
              >
                <Text style={[styles.chipText, p.key === period && styles.chipTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!data && !error && <Text style={type.small}>Loading trends…</Text>}

          {nu && (
            <View style={styles.section}>
              <Text style={styles.sub}>Calories each day</Text>
              {nu.calories.logged != null && nu.calories.target != null && (
                <Text style={type.small}>Average {n(nu.calories.logged)} of {n(nu.calories.target)} kcal on days you logged</Text>
              )}
              <Columns days={nu.days.map((d) => ({ date: d.date, label: d.label, value: d.logged, target: d.target }))} colour={colors.primary} />
              <Text style={styles.legend}>Green: what you logged · grey: your target</Text>
              <AvgLine label="Protein a day" avg={nu.protein} unit="g" colour={macro.protein.bar} />
              <AvgLine label="Carbs a day" avg={nu.carb} unit="g" colour={macro.carbs.bar} />
              <AvgLine label="Fat a day" avg={nu.fat} unit="g" colour={macro.fat.bar} />
            </View>
          )}

          {wt && (
            <View style={styles.section}>
              <Text style={styles.sub}>Body weight</Text>
              {wt.points.length > 0 ? (
                <>
                  <Text style={type.small}>
                    Latest {wt.points[wt.points.length - 1].weight} {wt.unit}
                    {wt.change != null ? ` · ${wt.change > 0 ? '+' : ''}${wt.change} ${wt.unit} this ${period}` : ''}
                    {wt.goal != null ? ` · goal ${wt.goal} ${wt.unit}` : ''}
                  </Text>
                  <WeightDots points={wt.points} />
                </>
              ) : (
                <Text style={type.small}>{wt.note || `No weigh-ins this ${period}.`}</Text>
              )}
            </View>
          )}

          {wb && (
            <View style={styles.section}>
              <Text style={styles.sub}>Wellbeing</Text>
              {wb.hasData ? (
                <>
                  <Text style={type.small}>Daily score out of 100{wb.average != null ? ` · average ${n(wb.average)}` : ''}</Text>
                  <Columns days={wb.days} colour={macro.fat.bar} max={100} />
                </>
              ) : (
                <Text style={type.small}>No wellbeing check-ins this {period}. Add them in the Fuelin app to see them here.</Text>
              )}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.heading },
  link: { color: colors.primary, fontWeight: '600' },
  periods: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 16 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  section: { marginTop: spacing.lg, gap: spacing.xs },
  sub: { ...type.body, fontWeight: '700' },
  chart: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: spacing.sm },
  col: { flex: 1, height: CHART_HEIGHT, justifyContent: 'flex-end' },
  target: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.border, borderRadius: 3 },
  fill: { borderRadius: 3 },
  dot: { position: 'absolute', alignSelf: 'center', width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  axis: { flexDirection: 'row', gap: 3, marginTop: 4 },
  axisText: { flex: 1, fontSize: 10, color: colors.muted, textAlign: 'center' },
  legend: { ...type.small, fontSize: 12, marginBottom: spacing.xs },
  avgRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  key: { width: 10, height: 10, borderRadius: 5 },
  avgLabel: { ...type.body, fontSize: 15, flex: 1 },
  error: { color: colors.danger },
});
```

## 4. In `src/screens/WeekScreen.js`

### 4a. Bring in the Trends card

Find this:

```js
import { AppButton, Card, MacroPills, Tag } from '../components/ui';
```

and replace it with:

```js
import { AppButton, Card, MacroPills, Tag } from '../components/ui';
import Trends from '../components/Trends';
```

### 4b. Show it under the day cards

Find this:

```js
            </Card>
          ))}
        </>
      )}
```

and replace it with:

```js
            </Card>
          ))}

          <Trends refreshKey={updated && updated.getTime()} />
        </>
      )}
```

## 5. Add the tests

### 5a. Make a new file `tests/functional/trendsFixtures.js` with exactly this code

```js
// Fuelin trend answers for the Trends tests, shaped like the real ones Claire's phone saw on 10 Dec 2026.
export const NUTRITION = {
  score: { coverageLabel: 'based on 2 of 7 logged days' },
  macros: {
    protein: { avgLogged: 95, avgTarget: 135 },
    fat: { avgLogged: 25, avgTarget: 53 },
    carb: { avgLogged: 93, avgTarget: 153 },
    calories: {
      avgLogged: 988,
      avgTarget: 1633,
      series: [
        { date: '2026-12-08', label: 'Tue 8', logged: 1300, target: 1600 },
        { date: '2026-12-09', label: 'Wed 9', logged: 1100, target: 1650 },
        { date: '2026-12-10', label: 'Thu 10', logged: null, target: 1620 },
      ],
    },
  },
};

export const NO_WEIGH_INS = {
  note: 'No weigh-ins logged between Nov 6 and Dec 10. Last weigh-in: 68 kg on May 9.',
  unit: 'kg', periodStats: { change: null }, latestWeighIn: { date: '2026-05-09', weight: 68 }, goal: 64, series: [],
};

export const WEIGH_INS = {
  unit: 'kg', periodStats: { change: -0.6 }, latestWeighIn: { date: '2026-12-09', weight: 67.4 }, goal: 64,
  series: [{ date: '2026-12-05', weight: 68 }, { date: '2026-12-09', weight: 67.4 }],
};

export const NO_WELLBEING = {
  score: { current: null, coverageLabel: 'logged 0 of 7 days', series: [{ date: '2026-12-09', label: 'Wed 9', value: null }] },
};

export const WELLBEING = {
  score: {
    current: 72, coverageLabel: 'logged 2 of 7 days',
    series: [{ date: '2026-12-08', label: 'Tue 8', value: 70 }, { date: '2026-12-09', label: 'Wed 9', value: 74 }],
  },
};
```

### 5b. Make a new file `src/utils/trends.test.js` with exactly this code

```js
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
```

### 5c. Make a new file `src/services/trends.test.js` with exactly this code

```js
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
```

### 5d. Make a new file `tests/functional/trends.test.js` with exactly this code

```js
// Functional tests for the Trends card on This week: opening it, the charts' text, Week / Month, and empty data.
// Fuelin is faked; the screen, card and maths are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import WeekScreen from '../../src/screens/WeekScreen';
import { callTool } from '../../src/services/fuelin';
import { getAccessToken } from '../../src/services/fuelinAuth';
import { WEEK, fuelinOk } from './fixtures';
import { NUTRITION, NO_WEIGH_INS, WEIGH_INS, NO_WELLBEING, WELLBEING } from './trendsFixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/fuelinAuth', () => ({
  signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));

// Fakes Fuelin: the week, plus the given trend answers.
function fakeFuelin({ weight = NO_WEIGH_INS, wellbeing = NO_WELLBEING } = {}) {
  callTool.mockImplementation(async (name) => fuelinOk({
    get_week_summary: WEEK, get_nutrition_trends: NUTRITION, get_bodyweight_trend: weight, get_wellbeing_trend: wellbeing,
  }[name]));
}
const trendCalls = () => callTool.mock.calls.filter((c) => c[0] !== 'get_week_summary');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getAccessToken.mockResolvedValue('token');
  fakeFuelin();
});

test('Trends starts closed and reads nothing from Fuelin until opened', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText('📈  Trends', {}, { timeout: 5000 })).toBeTruthy(); // first test: give the screen time to load
  expect(screen.getByText('Show ▾')).toBeTruthy();
  expect(trendCalls()).toHaveLength(0);
});

test('opening Trends shows calories against target, macro averages, and notes when there is no data', async () => {
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  expect(await screen.findByText('Average 988 of 1,633 kcal on days you logged')).toBeTruthy();
  expect(screen.getByText('Protein a day')).toBeTruthy();
  expect(screen.getByText('95 / 135 g')).toBeTruthy();
  expect(screen.getByText('Carbs a day')).toBeTruthy();
  expect(screen.getByText('Fat a day')).toBeTruthy();
  expect(screen.getByText('Tue 8')).toBeTruthy();
  expect(screen.getByText(/^No weigh-ins logged between Nov 6 and Dec 10/)).toBeTruthy();
  expect(screen.getByText('No wellbeing check-ins this week. Add them in the Fuelin app to see them here.')).toBeTruthy();
  expect(callTool).toHaveBeenCalledWith('get_nutrition_trends', { period: 'week' });
  expect(await AsyncStorage.getItem('trends_open')).toBe('yes');
});

test('weigh-ins and wellbeing scores are shown when Fuelin has them', async () => {
  fakeFuelin({ weight: WEIGH_INS, wellbeing: WELLBEING });
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  expect(await screen.findByText('Latest 67.4 kg · -0.6 kg this week · goal 64 kg')).toBeTruthy();
  expect(screen.getByText('Daily score out of 100 · average 72')).toBeTruthy();
});

test('Month reads the last month instead', async () => {
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  await screen.findByText('Protein a day');
  await fireEvent.press(screen.getByText('Month'));
  await screen.findByText('No wellbeing check-ins this month. Add them in the Fuelin app to see them here.');
  expect(callTool).toHaveBeenCalledWith('get_bodyweight_trend', { period: 'month' });
});

test('Trends opens by itself if it was open last time, and Hide closes it', async () => {
  await AsyncStorage.setItem('trends_open', 'yes');
  await render(<WeekScreen />);
  expect(await screen.findByText('Protein a day')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide ▴'));
  expect(screen.queryByText('Protein a day')).toBeNull();
  expect(await AsyncStorage.getItem('trends_open')).toBe('no');
});
```

## 6. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 7. Finish

Don't commit yet. Tell Claire, in simple words, what to try on the phone:

1. Open **This week** and scroll to the bottom. Tap **📈 Trends**.
2. Check the calories chart against what you remember, and try **Month**.
3. Weight and wellbeing will say there's nothing yet until you log weigh-ins or wellbeing check-ins in the Fuelin app.

When she says it works, commit with the message "Add trends to This week" and push.
