// Pure maths for the weekly macros. No Fuelin calls in here, so it's easy to test.

// Calories from macros: 4 kcal per gram of protein and of carbs, 9 per gram of fat.
export const kcal = (m) => Math.round(m.protein * 4 + m.carb * 4 + m.fat * 9);

// Today's date as YYYY-MM-DD in the phone's own time zone.
export function todayISO(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// Adds up one field across days, e.g. total(days, 'protein'). Missing values count as 0.
const total = (days, key) => days.reduce((t, d) => t + (Number(d[key]) || 0), 0);
// Protein, carb and fat totals across days. With suffix 'Goal' it totals the goals instead of what was eaten.
const macrosOf = (days, suffix = '') => ({
  protein: total(days, 'protein' + suffix),
  carb: total(days, 'carb' + suffix),
  fat: total(days, 'fat' + suffix),
});

// summary = Fuelin's get_week_summary answer. Returns everything the screen needs.
export function summariseWeek(summary, today = todayISO()) {
  const days = (summary && summary.days) || [];
  const eaten = macrosOf(days);
  const goal = macrosOf(days, 'Goal');

  // What's still to eat from today to Sunday: those days' goals minus anything already logged on them.
  const ahead = days.filter((d) => d.date >= today);
  const aheadGoal = macrosOf(ahead, 'Goal');
  const aheadEaten = macrosOf(ahead);
  const stillToEat = {
    protein: Math.max(0, aheadGoal.protein - aheadEaten.protein),
    carb: Math.max(0, aheadGoal.carb - aheadEaten.carb),
    fat: Math.max(0, aheadGoal.fat - aheadEaten.fat),
  };

  return { days, eaten, goal, stillToEat, daysAhead: ahead.length };
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// What's still to eat on one day: that day's Fuelin goals minus anything already logged on it.
export function dayLeft(d) {
  const left = (key) => Math.max(0, (Number(d[key + 'Goal']) || 0) - (Number(d[key]) || 0));
  return { protein: left('protein'), carb: left('carb'), fat: left('fat') };
}

// "2026-12-14" becomes "Monday 14 Dec".
export function dayLabel(iso) {
  const d = new Date(iso + 'T12:00:00');
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

// Calories for one day: the target from Fuelin's macro goals, the actual from what was logged (4/4/9 kcal per gram).
// status is 'green' (within 10% of target), 'amber' (10% to 25% off), 'red' (more than 25% off, over or under),
// or 'none' when there's nothing to judge yet: a future day or a day with nothing logged.
// Today is coloured against the full day's target, so it changes as food is logged.
export function dayCalories(d, today = todayISO()) {
  const n = (key) => Number(d[key]) || 0;
  const target = kcal({ protein: n('proteinGoal'), carb: n('carbGoal'), fat: n('fatGoal') });
  const actual = kcal({ protein: n('protein'), carb: n('carb'), fat: n('fat') });
  const offBy = target > 0 ? (actual - target) / target : 0; // -0.12 means 12% under, 0.3 means 30% over
  const when = d.date < today ? 'past' : d.date === today ? 'today' : 'future';
  const off = Math.abs(offBy);
  let status = off <= 0.1 ? 'green' : off <= 0.25 ? 'amber' : 'red';
  if (when === 'future' || actual === 0 || target === 0) status = 'none';
  return { target, actual, offBy, status, when };
}
