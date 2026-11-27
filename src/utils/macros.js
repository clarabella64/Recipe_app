// Pure maths for the weekly macros. No Fuelin calls in here, so it's easy to test.

export const kcal = (m) => Math.round(m.protein * 4 + m.carb * 4 + m.fat * 9);

// Today's date as YYYY-MM-DD in the phone's own time zone.
export function todayISO(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const total = (days, key) => days.reduce((t, d) => t + (Number(d[key]) || 0), 0);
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
