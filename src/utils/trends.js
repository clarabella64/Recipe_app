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
