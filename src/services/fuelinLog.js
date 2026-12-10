// The only two Fuelin tools the app uses that change Fuelin. They run only after Claire taps "Yes, log it" or "Undo".
import { callTool } from './fuelin';

// Logs food into one meal on one day, e.g. logFood({ slot: 'Lunch', day: '2026-12-10', items }).
export async function logFood({ slot, day, items }) {
  const r = await callTool('log_food', { slot, day, items });
  if (r.isError) throw new Error(r.text || 'Fuelin could not log this');
  return r.text;
}

// Takes back the last food this app logged, and nothing else.
export async function undoLastLog() {
  const r = await callTool('undo_last_log', {});
  if (r.isError) throw new Error(r.text || 'Fuelin could not undo the log');
  return r.text;
}
