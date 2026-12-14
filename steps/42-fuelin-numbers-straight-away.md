# Step 42: Fuelin numbers show straight away

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/42-fuelin-numbers-straight-away.md exactly."

Why: every time you opened This week, the app asked Fuelin for the week again and waited for the answer. Recipes asked again when it opened, and again when you tapped Suggest. So switching tabs meant waiting for Fuelin over and over.

Now the app:
- keeps the last week it read on the phone, and shows it straight away when you open This week or Recipes, then updates it from Fuelin,
- uses a read from the last minute again instead of asking Fuelin, when you switch tabs,
- still always asks Fuelin when you pull down, tap Refresh, come back to the app, or log food,
- shows the date as well as the time when the numbers are from an earlier day,
- forgets the saved week when you sign out of Fuelin.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Never add or commit `.env`.

### 1a. Create `src/services/macros.js` (or replace everything in it) with exactly this

```js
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
```

### 1b. Create `src/services/macros.test.js` (or replace everything in it) with exactly this

```js
// Unit tests for reading the week from Fuelin (src/services/macros.js).
import { callTool } from './fuelin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FRESH_FOR, forgetWeek, getSavedWeek, getWeeklyMacros } from './macros';

// Mocks (Jest moves these above the imports).
jest.mock('./fuelin', () => ({ callTool: jest.fn() }));


test('reads get_week_summary and summarises it', async () => {
  const days = [{ date: '2000-01-01', protein: 10, carb: 20, fat: 5, proteinGoal: 100, carbGoal: 200, fatGoal: 50 }];
  callTool.mockResolvedValue({ isError: false, text: JSON.stringify({ days }) });
  const week = await getWeeklyMacros();
  expect(callTool).toHaveBeenCalledWith('get_week_summary', {});
  expect(week.days).toEqual(days);
  expect(week.eaten).toEqual({ protein: 10, carb: 20, fat: 5 });
  expect(week.goal).toEqual({ protein: 100, carb: 200, fat: 50 });
});

test('throws Fuelin\'s own message when the call fails', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Not signed in' });
  await expect(getWeeklyMacros()).rejects.toThrow('Not signed in');
});

test('throws a clear message when Fuelin fails without saying why', async () => {
  callTool.mockResolvedValue({ isError: true, text: '' });
  await expect(getWeeklyMacros()).rejects.toThrow('Fuelin could not load this week');
});

describe('so the app feels quick', () => {
  const days = [{ date: '2000-01-01', protein: 10, carb: 20, fat: 5, proteinGoal: 100, carbGoal: 200, fatGoal: 50 }];
  beforeEach(() => {
    callTool.mockReset();
    callTool.mockResolvedValue({ isError: false, text: JSON.stringify({ days }) });
  });
  afterEach(() => jest.useRealTimers());

  test('a read from the last minute is used again instead of asking Fuelin', async () => {
    const first = await getWeeklyMacros();
    expect(await getWeeklyMacros()).toBe(first);
    expect(callTool).toHaveBeenCalledTimes(1);
    expect(typeof first.readAt).toBe('number');
  });

  test('after a minute, or with fresh: true, Fuelin is asked again', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    await getWeeklyMacros();
    await getWeeklyMacros({ fresh: true });
    expect(callTool).toHaveBeenCalledTimes(2);
    jest.setSystemTime(1_000_000 + FRESH_FOR + 1);
    await getWeeklyMacros();
    expect(callTool).toHaveBeenCalledTimes(3);
  });

  test('two screens asking at the same time share one read', async () => {
    const [a, b] = await Promise.all([getWeeklyMacros({ fresh: true }), getWeeklyMacros({ fresh: true })]);
    expect(a).toBe(b);
    expect(callTool).toHaveBeenCalledTimes(1);
  });

  test('a failed read is not remembered', async () => {
    callTool.mockResolvedValueOnce({ isError: true, text: 'down' });
    await expect(getWeeklyMacros()).rejects.toThrow('down');
    expect((await getWeeklyMacros()).days).toEqual(days);
  });

  test('the last week read is kept on the phone, and forgotten on sign-out', async () => {
    expect(await getSavedWeek()).toBeNull();
    const week = await getWeeklyMacros();
    await new Promise((r) => setImmediate(r)); // saving happens in the background
    expect(await getSavedWeek()).toEqual(week);
    await forgetWeek();
    expect(await getSavedWeek()).toBeNull();
    await getWeeklyMacros();
    expect(callTool).toHaveBeenCalledTimes(2);
  });

  test('a broken saved week counts as none', async () => {
    await AsyncStorage.setItem('last_week_read', '{not json');
    expect(await getSavedWeek()).toBeNull();
  });
});
```

### 1c. Create `jest.after.js` (or replace everything in it) with exactly this

```js
// Runs before every app test, after Jest has started.
// The app remembers the last week read from Fuelin for a minute (src/services/macros.js),
// so each test starts with nothing remembered from the test before.
beforeEach(async () => {
  const macros = jest.requireActual('./src/services/macros');
  await macros.forgetWeek();
});
```

### 1d. Changes in `jest.config.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
  setupFiles: ['<rootDir>/jest.setup.js'],
```

Replace it with:

```js
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.after.js'],
```


### 1e. Changes in `eslint.config.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
files: ['**/*.test.js', 'tests/**/*.js', 'jest.setup.js'],
```

Replace it with:

```js
files: ['**/*.test.js', 'tests/**/*.js', 'jest.setup.js', 'jest.after.js'],
```


### 1f. Changes in `src/screens/WeekScreen.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
// It re-reads Fuelin when the tab opens, when the app comes back to the front, and on pull-down.
```

Replace it with:

```js
// It shows the last week read straight away, then reads Fuelin again when the tab opens (if the last read is over
// a minute old), when the app comes back to the front, and on pull-down or Refresh.
```

**Change 2.** Find:

```js
import { getWeeklyMacros } from '../services/macros';
```

Replace it with:

```js
import { forgetWeek, getSavedWeek, getWeeklyMacros } from '../services/macros';
```

**Change 3.** Find:

```js
  // Reads the week from Fuelin.
  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      setBusy(true);
      setStatus('');
      setWeek(await getWeeklyMacros());
      setUpdated(new Date());
```

Replace it with:

```js
  // Show the last week read straight away, while Fuelin is asked again.
  useEffect(() => {
    getSavedWeek().then((saved) => {
      if (!saved) return;
      setWeek((now) => now || saved);
      setUpdated((now) => now || new Date(saved.readAt));
    });
  }, []);

  // Reads the week from Fuelin. fresh: true always asks Fuelin; otherwise a read from the last minute is used.
  const load = useCallback(async (fresh = false) => {
    if (loading.current) return;
    loading.current = true;
    try {
      setBusy(true);
      setStatus('');
      const w = await getWeeklyMacros({ fresh });
      setWeek(w);
      setUpdated(new Date(w.readAt));
```

**Change 4.** Find:

```js
  const refresh = useCallback(async () => {
    const t = await getAccessToken().catch(() => null);
    setSignedIn(!!t);
    if (t) await load();
```

Replace it with:

```js
  const refresh = useCallback(async (fresh = false) => {
    const t = await getAccessToken().catch(() => null);
    setSignedIn(!!t);
    if (t) await load(fresh);
```

**Change 5.** Find:

```js
  // 1. every time this tab is opened,
```

Replace it with:

```js
  // 1. every time this tab is opened (unless it read Fuelin in the last minute),
```

**Change 6.** Find:

```js
if (s === 'active') refresh(); });
```

Replace it with:

```js
if (s === 'active') refresh(true); });
```

**Change 7.** Find:

```js
    setPulling(true);
    await load();
```

Replace it with:

```js
    setPulling(true);
    await load(true);
```

**Change 8.** Find:

```js
try { await signIn(); setSignedIn(true); load(); }
```

Replace it with:

```js
try { await signIn(); setSignedIn(true); load(true); }
```

**Change 9.** Find:

```js
          Updated from Fuelin at {updated.toLocaleTimeString(
```

Replace it with:

```js
          Updated from Fuelin {updated.toDateString() === new Date().toDateString() ? '' : `on ${updated.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} `}at {updated.toLocaleTimeString(
```

**Change 10.** Find:

```js
busy={busy} onPress={load} />
```

Replace it with:

```js
busy={busy} onPress={() => load(true)} />
```

**Change 11.** Find:

```js
await signOut(); setSignedIn(false); setWeek(null);
```

Replace it with:

```js
await signOut(); await forgetWeek(); setSignedIn(false); setWeek(null);
```


### 1g. Changes in `src/screens/RecipesScreen.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
import { getWeeklyMacros } from '../services/macros';
```

Replace it with:

```js
import { getSavedWeek, getWeeklyMacros } from '../services/macros';
```

**Change 2.** Find:

```js
    AsyncStorage.getItem(SAVED).then((raw) => raw && setByDay(JSON.parse(raw)));
    getWeeklyMacros()
```

Replace it with:

```js
    AsyncStorage.getItem(SAVED).then((raw) => raw && setByDay(JSON.parse(raw)));
    // Show the last week read straight away, then the one from Fuelin (re-used if read in the last minute).
    getSavedWeek().then((saved) => saved && setWeek((now) => now || saved));
    getWeeklyMacros()
```

**Change 3.** Find:

```js
      // Read Fuelin again so anything logged since opening the app counts.
```

Replace it with:

```js
      // Read Fuelin again if the last read is over a minute old, so anything logged since counts.
```

**Change 4.** Find:

```js
    getWeeklyMacros().then(setWeek).catch(() => {});
```

Replace it with:

```js
    getWeeklyMacros({ fresh: true }).then(setWeek).catch(() => {});
```


### 1h. Add this to the very end of `tests/functional/week.test.js`

```js
test('speed: the last week read shows straight away, with its date, while Fuelin is asked again', async () => {
  const saved = { ...summariseWeek(WEEK), readAt: new Date(2026, 11, 8, 18, 5).getTime() };
  await AsyncStorage.setItem('last_week_read', JSON.stringify(saved));
  callTool.mockReturnValue(new Promise(() => {})); // Fuelin never answers
  await render(<WeekScreen />);
  expect(await screen.findByText('Week so far')).toBeTruthy();
  expect(screen.getByText('Updated from Fuelin on Tue 8 Dec at 18:05 · pull down to refresh')).toBeTruthy();
});
```

### 1i. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (275 tests: 7 new).
If anything fails, fix only what this step changed, then run it again.

### 1j. Commit

```bash
git add src/services/macros.js src/services/macros.test.js jest.after.js jest.config.js eslint.config.js src/screens/WeekScreen.js src/screens/RecipesScreen.js tests/functional/week.test.js steps/42-fuelin-numbers-straight-away.md
git commit -m "Show Fuelin numbers straight away; read Fuelin once a minute at most"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2."

## Part 2 (Claire): try it

1. In the Mac **Terminal** app: `cd ~/Recipe_app` then `npx expo start`, and scan the QR code (close other Expo windows first if the phone doesn't connect).
2. Open **This week**. The numbers should be there straight away, with "Updated from Fuelin at …" above them.
3. Switch to **Recipes** and back to **This week** a few times, quickly. It should not say "Refreshing…" every time.
4. Pull **This week** down. It should read Fuelin again, and the time should change.

## Done when

- ☐ `npm run test:regression` passes (275 tests)
- ☐ Committed and pushed
- ☐ Switching tabs shows numbers straight away
