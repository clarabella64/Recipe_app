# Step 41: speed targets and a stopwatch

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/41-speed-targets-and-stopwatch.md exactly."

Why: the app feels slow, and it never had speed rules (non-functional requirements, or NFRs). This step writes them down in `docs/speed-targets.md`, and adds a stopwatch so the app shows how long things take: "Ready in 34 seconds" under the Recipes button and "Answered in 12 seconds" under each Coach reply. Nothing gets faster yet. This step is so you can see the "before" times, then compare after steps 42 to 44.

Now the app:
- has a page of speed targets (`docs/speed-targets.md`),
- says how long a day's recipes took, and how long each Coach answer took.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Never add or commit `.env`.

### 1a. Create `docs/speed-targets.md` (or replace everything in it) with exactly this

```md
# Speed targets for the Recipe App

These are the app's speed rules (non-functional requirements, or NFRs). They say how long each thing should take on
Claire's phone, so we can tell if the app is quick enough and spot when a change makes it slower.

Measure on the phone, on normal home Wi-Fi or 4G. The app shows the time itself:
"Ready in … seconds" under the Recipes button, and "Answered in … seconds" under each Coach reply.
Take the middle of 3 tries.

## The targets

| What you do | Usually within | Never more than |
|---|---|---|
| Open the app or switch tab: numbers show (the last ones saved on the phone) | 1 second | 2 seconds |
| Pull down or tap Refresh on This week: fresh numbers from Fuelin | 3 seconds | 8 seconds |
| Recipes: "Suggest recipes for this day" | 30 seconds | 60 seconds |
| Coach: answer to a simple question, like "How am I doing this week?" | 20 seconds | 45 seconds |
| Saved meal: "Write the method with Claude" | 15 seconds | 30 seconds |

## Rules that go with them

1. Any wait over 2 seconds shows a message that says what is happening.
2. Faster must not mean worse: a day's recipes still add up to close to what's left to eat,
   and foods on the "never" list are never used.
3. Faster must not cost more: the Anthropic bill for a normal week stays the same or goes down.
4. If a target is missed 3 times in a row, it is a bug: write down which screen and how long it took.

## My timings

Fill this in before and after the speed steps (41 to 44).

| What | Before (step 41) | After (step 44) |
|---|---|---|
| Suggest recipes for a day |  |  |
| Coach: "How am I doing on my macros this week?" |  |  |
| Switch to This week and back |  |  |
```

### 1b. Create `src/utils/stopwatch.js` (or replace everything in it) with exactly this

```js
// A tiny stopwatch, so the app can show how long Claude or Fuelin took (for the speed targets in docs/speed-targets.md).
// Start one with startStopwatch(); calling what it gives back returns the whole seconds since then.
export function startStopwatch(now = Date.now) {
  const start = now();
  return () => Math.max(0, Math.round((now() - start) / 1000));
}

// "1 second", "34 seconds", "2 min 5 s".
export function sayTime(seconds) {
  if (seconds < 60) return `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}
```

### 1c. Create `src/utils/stopwatch.test.js` (or replace everything in it) with exactly this

```js
// Unit tests for the stopwatch (src/utils/stopwatch.js).
import { sayTime, startStopwatch } from './stopwatch';

test('counts whole seconds since it was started', () => {
  let t = 1000;
  const seconds = startStopwatch(() => t);
  expect(seconds()).toBe(0);
  t = 35_400;
  expect(seconds()).toBe(34);
});

test('says the time in plain words', () => {
  expect(sayTime(1)).toBe('1 second');
  expect(sayTime(34)).toBe('34 seconds');
  expect(sayTime(125)).toBe('2 min 5 s');
});
```

### 1d. Changes in `src/screens/RecipesScreen.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
import { canLog, recipeItems } from '../utils/fuelinItems';
```

Replace it with:

```js
import { canLog, recipeItems } from '../utils/fuelinItems';
import { sayTime, startStopwatch } from '../utils/stopwatch';
```

**Change 2.** Find:

```js
  async function suggest() {
    try {
```

Replace it with:

```js
  async function suggest() {
    const seconds = startStopwatch(); // how long the whole wait takes, shown when the recipes arrive
    try {
```

**Change 3.** Find:

```js
      AsyncStorage.setItem(SAVED, JSON.stringify(next));
    } catch (e) {
```

Replace it with:

```js
      AsyncStorage.setItem(SAVED, JSON.stringify(next));
      setStatus(`Ready in ${sayTime(seconds())}.`);
    } catch (e) {
```


### 1e. Changes in `src/screens/CoachScreen.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
import { AppButton, Card } from '../components/ui';
```

Replace it with:

```js
import { AppButton, Card } from '../components/ui';
import { sayTime, startStopwatch } from '../utils/stopwatch';
```

**Change 2.** Find:

```js
  // Errors are shown on screen but never sent to the coach.
  const forCoach = (list) => list.filter((m) => m.role !== 'error');
```

Replace it with:

```js
  // Errors are shown on screen but never sent to the coach. Only the role and text of each message are sent.
  const forCoach = (list) => list.filter((m) => m.role !== 'error').map(({ role, text }) => ({ role, text }));
```

**Change 3.** Find:

```js
    setBusy(true);
    try {
      const reply = await askCoach(next);
      setChat([...next, { role: 'assistant', text: reply }]);
```

Replace it with:

```js
    setBusy(true);
    const seconds = startStopwatch(); // how long the coach took, shown under the reply
    try {
      const reply = await askCoach(next);
      setChat([...next, { role: 'assistant', text: reply, seconds: seconds() }]);
```

**Change 4.** Find:

```js
{m.text}</Text>
          </View>
```

Replace it with:

```js
{m.text}</Text>
            {m.seconds != null && <Text style={styles.took}>Answered in {sayTime(m.seconds)}</Text>}
          </View>
```

**Change 5.** Find:

```js
  bubbleText: { ...type.body, fontSize: 15, lineHeight: 22 },
```

Replace it with:

```js
  bubbleText: { ...type.body, fontSize: 15, lineHeight: 22 },
  took: { ...type.small, fontSize: 12, marginTop: spacing.xs },
```


### 1f. Add this to the very end of `tests/functional/coach.test.js`

```js
test('speed: shows how long the coach took under its reply', async () => {
  askCoach.mockResolvedValue('Eat more rice.');
  await render(<CoachScreen />);
  await fireEvent.press(screen.getByText(STARTER));
  expect(await screen.findByText('Eat more rice.')).toBeTruthy();
  expect(screen.getByText(/^Answered in \d+ seconds?$/)).toBeTruthy();
});
```

### 1g. Add this to the very end of `tests/functional/recipes.test.js`

```js
test('speed: says how long the recipes took', async () => {
  await openRecipes();
  await suggest();
  expect(screen.getByText(/^Ready in \d+ seconds?\.$/)).toBeTruthy();
});
```

### 1h. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (268 tests: 4 new).
If anything fails, fix only what this step changed, then run it again.

### 1i. Commit

```bash
git add docs/speed-targets.md src/utils/stopwatch.js src/utils/stopwatch.test.js src/screens/RecipesScreen.js src/screens/CoachScreen.js tests/functional/coach.test.js tests/functional/recipes.test.js steps/41-speed-targets-and-stopwatch.md
git commit -m "Speed targets and a stopwatch"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2."

## Part 2 (Claire): time the app as it is now

1. In the Mac **Terminal** app (not the VS Code terminal):

   ```bash
   cd ~/Recipe_app
   npx expo start
   ```

   Scan the QR code with your phone. If the phone doesn't connect, close any other Terminal window that is running Expo, then scan again.

2. On the **Recipes** tab, tap **Suggest recipes for this day** (or **New ideas for this day**). When the recipes arrive, it says "Ready in … seconds". Do this 3 times and write down the middle number.
3. On the **Coach** tab, tap "How am I doing on my macros this week?". Under the answer it says "Answered in … seconds". Do this 3 times too (start a fresh chat each time by closing and opening the app).
4. Put the two numbers in the "Before" column at the bottom of `docs/speed-targets.md`, or just paste them in the Claude thread.

Each try asks Claude, so it costs a little from your Anthropic account, like normal use.

## Done when

- ☐ `npm run test:regression` passes (268 tests)
- ☐ Committed and pushed
- ☐ You have a "before" time for Recipes and for the Coach
