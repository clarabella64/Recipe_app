# Step: target vs actual calories, with red / amber / green

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire wants each day on the **This week** tab to show the calories she was set against the calories she actually ate, coloured by how far off she is:

- **Green:** within 10% of the target
- **Amber:** 10% to 25% off
- **Red:** more than 25% off

"Off" counts both ways, so eating too little is flagged the same as eating too much. Fuelin only gives macro goals, not a calorie goal, so both numbers are worked out from the macros (4 kcal per gram of protein and of carbs, 9 per gram of fat). That's the same way the rest of the app works out calories.

To keep it fair:

- **Days still to come** show only the target, with no colour.
- **Days with nothing logged** say "Nothing logged" with no colour, instead of showing red.
- **Today** has no colour while it's still more than 10% under, because the day isn't over yet. It shows "so far". Once today is within 10%, or already over, it gets its colour.

The "Week so far" card also gets a **Calories** bar above Protein.

Step 25 must be done first.

## 1. The calorie maths, in `src/utils/macros.js`

Add this at the very end of the file. Don't change what's already there.

```js

// Calories for one day: the target from Fuelin's macro goals, the actual from what was logged (4/4/9 kcal per gram).
// status is 'green' (within 10% of target), 'amber' (10% to 25% off), 'red' (more than 25% off, over or under),
// or 'none' when there's nothing to judge yet: a future day, a day with nothing logged,
// or today while it's still more than 10% under target (the day isn't over).
export function dayCalories(d, today = todayISO()) {
  const n = (key) => Number(d[key]) || 0;
  const target = kcal({ protein: n('proteinGoal'), carb: n('carbGoal'), fat: n('fatGoal') });
  const actual = kcal({ protein: n('protein'), carb: n('carb'), fat: n('fat') });
  const offBy = target > 0 ? (actual - target) / target : 0; // -0.12 means 12% under, 0.3 means 30% over
  const when = d.date < today ? 'past' : d.date === today ? 'today' : 'future';
  const off = Math.abs(offBy);
  let status = off <= 0.1 ? 'green' : off <= 0.25 ? 'amber' : 'red';
  if (when === 'future' || actual === 0 || target === 0 || (when === 'today' && offBy < -0.1)) status = 'none';
  return { target, actual, offBy, status, when };
}
```

## 2. Tests, in `src/utils/macros.test.js`

Find this:

```js
import { summariseWeek, kcal, todayISO, dayLeft, dayLabel } from './macros';
```

and replace it with:

```js
import { summariseWeek, kcal, todayISO, dayLeft, dayLabel, dayCalories } from './macros';
```

Then add this at the very end of the file:

```js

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

test('dayCalories: no colour for future days, empty days, or today while still under', () => {
  const d = { protein: 50, carb: 50, fat: 10, proteinGoal: 100, carbGoal: 100, fatGoal: 20 };
  expect(dayCalories({ ...d, date: '2026-12-10' }, '2026-12-09').status).toBe('none'); // future
  expect(dayCalories({ ...d, date: '2026-12-09' }, '2026-12-09').status).toBe('none'); // today, 50% under so far
  expect(dayCalories({ ...d, date: '2026-12-09', protein: 130, carb: 130, fat: 26 }, '2026-12-09').status).toBe('red'); // today, already 30% over
  expect(dayCalories({ ...d, date: '2026-12-08', protein: 0, carb: 0, fat: 0 }, '2026-12-09').status).toBe('none'); // nothing logged
});
```

## 3. The This week screen, in `src/screens/WeekScreen.js`

### 3a. Import the new maths

Find this:

```js
import { dayLabel, kcal, todayISO } from '../utils/macros';
```

and replace it with:

```js
import { dayCalories, dayLabel, kcal, todayISO } from '../utils/macros';
```

### 3b. Add the colours and the calories line for each day

Find this:

```js
function Bar({ label, value, goal, colour }) {
```

and replace it with:

```js
// Red / amber / green colours for how close a day's calories are to target.
const STATUS = {
  green: { bg: '#E3F1EA', fg: '#1F5E43', dot: '#2E9E5B' },
  amber: { bg: '#FDF1DC', fg: '#8A5A0F', dot: '#E9A23B' },
  red: { bg: '#FBEAEA', fg: '#B42318', dot: '#D64545' },
};

// The calories line on a day card: "1,322 / 1,550 kcal" plus a coloured "15% under" label.
function DayCalories({ day, today }) {
  const c = dayCalories(day, today);
  const n = (x) => x.toLocaleString();
  if (c.when === 'future') return <Text style={styles.kcalLine}>Target {n(c.target)} kcal</Text>;
  if (c.actual === 0) return <Text style={styles.kcalLine}>Nothing logged · target {n(c.target)} kcal</Text>;
  const pct = Math.round(Math.abs(c.offBy) * 100);
  const label = pct === 0 ? 'On target' : `${pct}% ${c.offBy > 0 ? 'over' : 'under'}`;
  const s = STATUS[c.status];
  return (
    <View style={styles.kcalRow}>
      <Text style={[styles.kcalLine, { marginBottom: 0 }]}>
        <Text style={styles.kcalActual}>{n(c.actual)}</Text> / {n(c.target)} kcal{c.status === 'none' ? ' so far' : ''}
      </Text>
      {s && (
        <View style={[styles.badge, { backgroundColor: s.bg }]}>
          <View style={[styles.dot, { backgroundColor: s.dot }]} />
          <Text style={[styles.badgeText, { color: s.fg }]}>{label}</Text>
        </View>
      )}
    </View>
  );
}

function Bar({ label, value, goal, colour, unit = 'g' }) {
```

### 3c. Let the bars show kcal as well as grams

Find this:

```js
        <Text style={type.small}>{value} / {goal} g</Text>
```

and replace it with:

```js
        <Text style={type.small}>{value.toLocaleString()} / {goal.toLocaleString()} {unit}</Text>
```

### 3d. Add a Calories bar to "Week so far"

Find this:

```js
            <Bar label="Protein" value={week.eaten.protein} goal={week.goal.protein} colour={macro.protein.bar} />
```

and replace it with:

```js
            <Bar label="Calories" value={kcal(week.eaten)} goal={kcal(week.goal)} colour={macro.kcal.bar} unit="kcal" />
            <Bar label="Protein" value={week.eaten.protein} goal={week.goal.protein} colour={macro.protein.bar} />
```

### 3e. Show the calories line on each day card

Find this:

```js
              <View style={styles.miniRow}>
```

and replace it with:

```js
              <DayCalories day={d} today={today} />
              <View style={styles.miniRow}>
```

### 3f. Styles

Find this:

```js
  miniRow: { flexDirection: 'row', gap: spacing.md },
```

and replace it with:

```js
  miniRow: { flexDirection: 'row', gap: spacing.md },
  kcalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  kcalLine: { ...type.small, fontSize: 14, color: colors.text, marginBottom: spacing.md },
  kcalActual: { fontWeight: '700' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { fontSize: 13, fontWeight: '700' },
```

## 4. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass, with 2 more than before.

Press `r` in the Terminal window where Expo is running. On **This week**, Claire should see:

1. "Week so far" starts with a grey **Calories** bar, for example "6,100 / 14,200 kcal".
2. Each day before today shows something like "**1,322** / 1,550 kcal" with a coloured label such as "🟠 15% under". A day with nothing logged says "Nothing logged · target 1,550 kcal".
3. Today shows "… kcal so far" with no colour until she's within 10% of her target.
4. Days still to come show "Target 1,550 kcal".

## 5. Commit

```bash
git add src/utils/macros.js src/utils/macros.test.js src/screens/WeekScreen.js steps/26-calories-traffic-lights.md
git commit -m "Show target vs actual calories with red, amber, green"
git push
```

Tell Claire: "Each day now shows target vs actual calories, coloured red, amber or green."
