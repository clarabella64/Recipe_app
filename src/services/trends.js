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
