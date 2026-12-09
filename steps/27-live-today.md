# Step: today's calories update as Claire logs food in Fuelin

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire logs her food in the Fuelin app and wants the **This week** tab to keep up, with today coloured red, amber or green as she goes.

Fuelin has no way to tell this app "new food was logged", so the app has to ask Fuelin again. After this step it re-reads Fuelin:

1. every time the **This week** tab is opened,
2. every time Claire switches back to this app (for example straight after logging a meal in Fuelin),
3. whenever she **pulls the page down** (the usual phone "refresh" gesture).

A small line shows when it last updated, e.g. "Updated from Fuelin at 12:41 · pull down to refresh".

**Today** is now coloured against the whole day's calorie target, using the same 10% and 25% rules, and still says "so far". So in the morning it will usually be red ("70% under"), and it moves to amber and then green as she logs meals.

Steps 25 and 26 must be done first.

## 1. Colour today too, in `src/utils/macros.js`

### 1a.

Find this:

```js
// or 'none' when there's nothing to judge yet: a future day, a day with nothing logged,
// or today while it's still more than 10% under target (the day isn't over).
```

and replace it with:

```js
// or 'none' when there's nothing to judge yet: a future day or a day with nothing logged.
// Today is coloured against the full day's target, so it changes as food is logged.
```

### 1b.

Find this:

```js
  if (when === 'future' || actual === 0 || target === 0 || (when === 'today' && offBy < -0.1)) status = 'none';
```

and replace it with:

```js
  if (when === 'future' || actual === 0 || target === 0) status = 'none';
```

## 2. Update the test, in `src/utils/macros.test.js`

### 2a.

Find this:

```js
test('dayCalories: no colour for future days, empty days, or today while still under', () => {
```

and replace it with:

```js
test('dayCalories: no colour for future days or empty days; today is coloured against the full target', () => {
```

### 2b.

Find this:

```js
  expect(dayCalories({ ...d, date: '2026-12-09' }, '2026-12-09').status).toBe('none'); // today, 50% under so far
```

and replace it with:

```js
  expect(dayCalories({ ...d, date: '2026-12-09' }, '2026-12-09').status).toBe('red'); // today, 50% under so far
```

## 3. Re-read Fuelin, in `src/screens/WeekScreen.js`

### 3a. Imports

Find this:

```js
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
```

and replace it with:

```js
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
```

### 3b. Today always says "so far"

Find this:

```js
kcal{c.status === 'none' ? ' so far' : ''}
```

and replace it with:

```js
kcal{c.when === 'today' ? ' so far' : ''}
```

### 3c. Read Fuelin on opening the tab, on coming back to the app, and on pull-down

Find this:

```js
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setBusy(true);
      setStatus('');
      setWeek(await getWeeklyMacros());
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    getAccessToken().then((t) => { setSignedIn(!!t); if (t) load(); }).catch(() => {});
  }, []);
```

and replace it with:

```js
  const [busy, setBusy] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [updated, setUpdated] = useState(null); // when Fuelin was last read
  const loading = useRef(false); // stops two reads running at once

  // Reads the week from Fuelin.
  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      setBusy(true);
      setStatus('');
      setWeek(await getWeeklyMacros());
      setUpdated(new Date());
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }, []);

  // Reads Fuelin again if signed in.
  const refresh = useCallback(async () => {
    const t = await getAccessToken().catch(() => null);
    setSignedIn(!!t);
    if (t) await load();
  }, [load]);

  // Fuelin can't tell the app when food is logged, so the app asks again:
  // 1. every time this tab is opened,
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // 2. every time Claire comes back to the app (for example after logging food in the Fuelin app),
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  // 3. and when she pulls the page down.
  async function pullToRefresh() {
    setPulling(true);
    await load();
    setPulling(false);
  }
```

### 3d. Pull-down to refresh

Find this:

```js
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
```

and replace it with:

```js
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={signedIn
        ? <RefreshControl refreshing={pulling} onRefresh={pullToRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        : undefined}
    >
```

### 3e. Show when it last updated

Find this:

```js
      {!!status && <Text style={styles.error}>{status}</Text>}
```

and replace it with:

```js
      {!!status && <Text style={styles.error}>{status}</Text>}
      {week && updated && (
        <Text style={styles.status}>
          Updated from Fuelin at {updated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · pull down to refresh
        </Text>
      )}
```

## 4. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass.

Press `r` in the Terminal window where Expo is running. Then on the phone:

1. Open **This week**. Under the top card it says "Updated from Fuelin at …" with the time now.
2. Today's card has a coloured label straight away, e.g. "🔴 60% under", and "kcal so far".
3. Switch to the **Fuelin** app, log something, and switch back. Within a few seconds the time on the "Updated" line changes and today's calories go up.
4. Pull the page down: a green spinner shows and the numbers refresh.

## 5. Commit

```bash
git add src/utils/macros.js src/utils/macros.test.js src/screens/WeekScreen.js steps/27-live-today.md
git commit -m "Refresh from Fuelin on return and pull-down; colour today"
git push
```

Tell Claire: "This week now refreshes from Fuelin whenever you come back to the app, and today is coloured as you go."
