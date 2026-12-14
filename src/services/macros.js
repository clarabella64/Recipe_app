// Gets this week's numbers from Fuelin for the This week and Recipes tabs.
// So the app feels quick:
// - a read from the last minute is used again instead of asking Fuelin again (unless fresh: true),
// - two screens that ask at the same time share one read, and
// - the last week read is kept on the phone, so it can be shown straight away while Fuelin is asked again.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { callTool } from './fuelin';
import { summariseWeek } from '../utils/macros';

const SAVED_WEEK = 'last_week_read'; // the last week read from Fuelin, kept on the phone
export const FRESH_FOR = 60 * 1000; // a read stays good for 1 minute

let last = null; // the last week read, with readAt (when it was read, in milliseconds)
let reading = null; // the read in progress, so two screens never ask Fuelin twice at once

// Reads this week from Fuelin (read-only) and works out the totals. The answer has readAt: when it was read.
// fresh: true always asks Fuelin (pull-down, after logging, coming back to the app).
export async function getWeeklyMacros({ fresh = false } = {}) {
  if (!fresh && last && Date.now() - last.readAt < FRESH_FOR) return last;
  if (!reading) {
    reading = (async () => {
      const r = await callTool('get_week_summary', {});
      if (r.isError) throw new Error(r.text || 'Fuelin could not load this week');
      last = { ...summariseWeek(JSON.parse(r.text)), readAt: Date.now() };
      AsyncStorage.setItem(SAVED_WEEK, JSON.stringify(last)).catch(() => {});
      return last;
    })().finally(() => { reading = null; });
  }
  return reading;
}

// The last week read, kept on the phone, or null. Shown straight away while Fuelin is asked again.
export async function getSavedWeek() {
  try {
    const raw = await AsyncStorage.getItem(SAVED_WEEK);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Forgets the week (on sign-out), so the next read always asks Fuelin.
export async function forgetWeek() {
  last = null;
  reading = null;
  await AsyncStorage.removeItem(SAVED_WEEK);
}
