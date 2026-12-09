// Shared test data and helpers for the functional (whole-screen) tests.
// Dates are worked out from today, so the tests keep passing whatever day they run.
import { todayISO } from '../../src/utils/macros';

// The date `offset` days from today as YYYY-MM-DD (e.g. -1 is yesterday).
export function isoFromToday(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return todayISO(d);
}

export const TODAY = todayISO();
export const YESTERDAY = isoFromToday(-1);
export const TWO_DAYS_AGO = isoFromToday(-2);
export const TOMORROW = isoFromToday(1);
export const IN_TWO_DAYS = isoFromToday(2);

// Goals of P100 C100 F20 make a 980 kcal target (100*4 + 100*4 + 20*9).
const goals = { proteinGoal: 100, carbGoal: 100, fatGoal: 20 };

// A Fuelin get_week_summary answer covering two past days, today and two future days.
export const WEEK = {
  days: [
    // 833 kcal of 980: 15% under, amber.
    { date: TWO_DAYS_AGO, protein: 85, carb: 85, fat: 17, ...goals, carbLevel: 'higher carb' },
    // Nothing logged.
    { date: YESTERDAY, protein: 0, carb: 0, fat: 0, ...goals, carbLevel: 'lower carb' },
    // 490 kcal of 980 so far: 50% under, red.
    { date: TODAY, protein: 50, carb: 50, fat: 10, ...goals, carbLevel: 'moderate carb' },
    // Future days: 1,185 kcal (P120 C120 F25) and 1,430 kcal (P150 C140 F30) targets.
    { date: TOMORROW, protein: 0, carb: 0, fat: 0, proteinGoal: 120, carbGoal: 120, fatGoal: 25, carbLevel: 'zero carb' },
    { date: IN_TWO_DAYS, protein: 0, carb: 0, fat: 0, proteinGoal: 150, carbGoal: 140, fatGoal: 30, carbLevel: 'moderate carb' },
  ],
};

// What the mocked Fuelin callTool returns for a successful read.
export const fuelinOk = (data) => ({ isError: false, text: JSON.stringify(data) });

// A recipe as the suggestRecipes function returns it.
export function recipe(name, meal, extra = {}) {
  return {
    name,
    meal,
    cuisine: 'British',
    servings: 1,
    minutes: 20,
    ingredients: [{ item: 'Onion', quantity: 1, unit: 'pcs', aisle: 'Fruit & veg' }],
    steps: ['Chop it.', 'Cook it.'],
    macrosPerServing: { calories: 500, protein_g: 30, carbs_g: 50, fat_g: 15 },
    ...extra,
  };
}

// One day's suggestions, deliberately out of order (the screen sorts them).
export const DAY_RECIPES = [
  recipe('Greek yoghurt pot', 'Snack'),
  recipe('Beef tacos', 'Dinner', { cuisine: 'Mexican' }),
  recipe('Overnight oats', 'Breakfast'),
  recipe('Paneer curry', 'Dinner', { cuisine: 'Indian' }),
  recipe('Chicken wrap', 'Lunch'),
  recipe('Teriyaki salmon', 'Dinner', { cuisine: 'Japanese' }),
];

// The full text of a rendered <Text>, including nested <Text> children.
export function textOf(el) {
  return [].concat(el.props.children).map((c) => (c && c.props ? textOf(c) : c ?? '')).join('');
}
