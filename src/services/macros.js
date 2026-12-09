// Gets this week's numbers from Fuelin for the This week and Recipes tabs.
import { callTool } from './fuelin';
import { summariseWeek } from '../utils/macros';

// Reads this week from Fuelin (read-only) and works out the totals.
export async function getWeeklyMacros() {
  const r = await callTool('get_week_summary', {});
  if (r.isError) throw new Error(r.text || 'Fuelin could not load this week');
  return summariseWeek(JSON.parse(r.text));
}
