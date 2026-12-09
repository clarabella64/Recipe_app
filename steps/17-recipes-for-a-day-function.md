# Step: recipes for one chosen day, part 1 (the recipe function)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: until now, the recipe function gave 5 mixed recipes sized to an *average* day of what's left this week. Claire wants to pick a day (Monday, Tuesday…) and get a breakfast, lunch, dinner and snack that fit **that day's** Fuelin targets. This step teaches the function to do that, and adds two small helpers (with tests) that the app will use in step 18. The app screen changes in step 18.

The function still works the old way if no day is sent, so nothing breaks in between.

## 1. Add two helpers to the end of `src/utils/macros.js`

Add this code at the very end of the file. Don't change what's already there.

```js

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// What's still to eat on one day: that day's Fuelin goals minus anything already logged on it.
export function dayLeft(d) {
  const left = (key) => Math.max(0, (Number(d[key + 'Goal']) || 0) - (Number(d[key]) || 0));
  return { protein: left('protein'), carb: left('carb'), fat: left('fat') };
}

// "2026-12-14" becomes "Monday 14 Dec".
export function dayLabel(iso) {
  const d = new Date(iso + 'T12:00:00');
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
```

## 2. Add tests for them to `src/utils/macros.test.js`

Change the first line of the file from:

```js
import { summariseWeek, kcal, todayISO } from './macros';
```

to:

```js
import { summariseWeek, kcal, todayISO, dayLeft, dayLabel } from './macros';
```

Then add this at the very end of the file:

```js

test('dayLeft is the day\'s goal minus what was eaten, never below zero', () => {
  const d = { protein: 50, carb: 300, fat: 0, proteinGoal: 150, carbGoal: 200, fatGoal: 70 };
  expect(dayLeft(d)).toEqual({ protein: 100, carb: 0, fat: 70 });
});

test('dayLabel turns a date into a friendly day name', () => {
  expect(dayLabel('2026-12-14')).toBe('Monday 14 Dec');
});
```

## 3. Teach the recipe function about one day, in `functions/index.js`

Only change the `suggestRecipes` function. Leave `askCoach` and everything else alone.

### 3a. Add `day` and `carbLevel` to what it reads

Find this:

```js
    const {
      stillToEat = {},
      daysAhead = 1,
      include = [],
      exclude = [],
      dietaryPreference = 'omnivore',
      count = 5,
    } = request.data || {};
```

and replace it with:

```js
    const {
      stillToEat = {},
      daysAhead = 1,
      include = [],
      exclude = [],
      dietaryPreference = 'omnivore',
      count = 5,
      day = '', // e.g. "Monday 14 Dec". When set, plan that one day.
      carbLevel = '', // Fuelin's carb level for that day, e.g. "Low carb"
    } = request.data || {};

    const what = day
      ? `Plan one day of eating for ${day}: exactly 4 recipes, one each for Breakfast, Lunch, Dinner and Snack ` +
        '(put that word in "meal"), for an endurance athlete in the UK.\n' +
        `Still to eat that day: protein ${stillToEat.protein || 0} g, carbs ${stillToEat.carb || 0} g, ` +
        `fat ${stillToEat.fat || 0} g.${carbLevel ? ` Fuelin carb level: ${carbLevel}.` : ''} ` +
        'Size the recipes so that one serving of each, added together, comes close to those numbers.\n'
      : `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
        `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
        `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n`;
```

### 3b. Use it in the message to Claude

Find these three lines:

```js
          `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
          `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
          `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n` +
```

and replace them with this one line:

```js
          what +
```

The lines after it (Diet, foods to use, foods to never use, metric quantities and aisles) stay exactly as they are.

## 4. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors. `npm test` should pass, with 2 more tests than before.

## 5. Deploy the function

Do NOT run this yourself; Claire types it. Still in the Mac Terminal app:

```bash
cd ~/Recipe_app
firebase deploy --only functions:suggestRecipes
```

It should end with `Deploy complete!`. If it asks to log in, run `firebase login` and then the deploy line again.

The app doesn't use the new day mode yet, so the Recipes tab works as before.

## 6. Commit

```bash
git add src/utils/macros.js src/utils/macros.test.js functions/index.js steps/17-recipes-for-a-day-function.md
git commit -m "Recipe function can plan one chosen day"
git push
```

Tell Claire: "The recipe function can now plan a single day. Step 18 adds the day dropdown."
