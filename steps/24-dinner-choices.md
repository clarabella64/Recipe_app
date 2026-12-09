# Step: a choice of dinners, in your styles and spice level

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire wants more than one dinner to choose from each day, and wants recipes to follow the dinner styles and spice level she set on My foods (step 23 must be done first). After this step, "Suggest recipes for this day" gives a breakfast, a lunch, a snack and **3 dinners to choose between**. Each recipe shows its style (e.g. Mexican), and the dinners sit together under "Dinner: choose one of 3".

## 1. The recipe function, in `functions/index.js`

Only change the `suggestRecipes` function and the `Recipe` shape above it. Leave `askCoach` alone.

### 1a. Each recipe says its style

Find this:

```js
  meal: z.string(),
```

and replace it with:

```js
  meal: z.string(),
  cuisine: z.string(),
```

### 1b. Read the new settings and build the request

Find this:

```js
      carbLevel = '', // Fuelin's carb level for that day, e.g. "Low carb"
    } = request.data || {};

    const what = day
      ? `Plan one day of eating for ${day}: exactly 4 recipes, one each for Breakfast, Lunch, Dinner and Snack ` +
        '(put that word in "meal"), for an endurance athlete in the UK.\n' +
        `Still to eat that day: protein ${stillToEat.protein || 0} g, carbs ${stillToEat.carb || 0} g, ` +
        `fat ${stillToEat.fat || 0} g.${carbLevel ? ` Fuelin carb level: ${carbLevel}.` : ''} ` +
        'Size the recipes so that one serving of each, added together, comes close to those numbers.\n'
```

and replace it with:

```js
      carbLevel = '', // Fuelin's carb level for that day, e.g. "Low carb"
      cuisines = [], // dinner styles, e.g. ['Mexican', 'Indian']. Empty means any style.
      spice = 'mild', // 'none' | 'mild' | 'medium' | 'hot'
      dinnerOptions = 1, // how many dinners to choose between
    } = request.data || {};

    const dinners = Math.max(1, Math.min(4, Number(dinnerOptions) || 1));
    const SPICE = {
      none: 'no chilli heat at all',
      mild: 'mild (a little warmth at most)',
      medium: 'medium spicy',
      hot: 'hot and spicy',
    };
    const extras =
      `Spice level for every recipe: ${SPICE[spice] || SPICE.mild}.\n` +
      (cuisines.length
        ? `Dinner styles to use: ${cuisines.join(', ')}. Make each Dinner a different one of these styles where possible.\n`
        : 'Any dinner style is fine.\n') +
      'Put the cuisine style of each recipe (for example Mexican, Italian or British) in "cuisine".\n';

    const what = day
      ? `Plan one day of eating for ${day}: exactly ${3 + dinners} recipes: one Breakfast, one Lunch, one Snack and ` +
        (dinners > 1 ? `${dinners} different Dinner options to choose between` : 'one Dinner') +
        ' (put that word in "meal"), for an endurance athlete in the UK.\n' +
        `Still to eat that day: protein ${stillToEat.protein || 0} g, carbs ${stillToEat.carb || 0} g, ` +
        `fat ${stillToEat.fat || 0} g.${carbLevel ? ` Fuelin carb level: ${carbLevel}.` : ''} ` +
        (dinners > 1
          ? 'Only one Dinner will be eaten, so size them so that Breakfast + Lunch + Snack + any one Dinner comes close to those numbers.\n'
          : 'Size the recipes so that one serving of each, added together, comes close to those numbers.\n')
```

The old-style part right after it (the line starting with a colon and "Suggest ${count} different recipes") stays exactly as it is.

### 1c. Send the style and spice to Claude

Find this:

```js
          `Diet: ${dietaryPreference}.\n` +
```

and replace it with:

```js
          `Diet: ${dietaryPreference}.\n` +
          extras +
```

## 2. Send the settings from the app, in `src/services/recipes.js`

Find this:

```js
export async function getRecipes({ stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel }) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await suggest({
    stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, count: day ? 4 : 5,
  });
```

and replace it with:

```js
export async function getRecipes({
  stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, cuisines, spice, dinnerOptions = 1,
}) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await suggest({
    stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, cuisines, spice, dinnerOptions,
    count: day ? 3 + dinnerOptions : 5,
  });
```

## 3. Show the dinner choices, in `src/screens/RecipesScreen.js`

Make each of these changes. Change nothing else in this file.

### 3a. How many dinners, and the order meals are shown in

Find this:

```js
const SAVED = 'recipes_by_day'; // { '2026-12-14': [recipes], ... } kept on the phone
```

and replace it with:

```js
const SAVED = 'recipes_by_day'; // { '2026-12-14': [recipes], ... } kept on the phone
const DINNER_CHOICES = 3; // how many dinners to choose between each day
const MEAL_ORDER = { Breakfast: 0, Lunch: 1, Dinner: 2, Snack: 3 };
```

### 3b. Show the style on each recipe card

Find this:

```js
          <Tag label={recipe.meal} />
          <Text style={type.small}>⏱ {recipe.minutes} min · serves {recipe.servings}</Text>
```

and replace it with:

```js
          <Tag label={recipe.meal} />
          {!!recipe.cuisine && <Tag label={recipe.cuisine} bg={colors.bg} fg={colors.muted} />}
          <Text style={type.small}>⏱ {recipe.minutes} min · serves {recipe.servings}</Text>
```

### 3c. Sort the recipes and count the dinners

Find this:

```js
  const recipes = byDay[date] || [];
```

and replace it with:

```js
  const recipes = [...(byDay[date] || [])].sort((a, b) => (MEAL_ORDER[a.meal] ?? 9) - (MEAL_ORDER[b.meal] ?? 9));
  const dinnerCount = recipes.filter((r) => r.meal === 'Dinner').length;
```

### 3d. Send dinner styles, spice and the number of dinners

Find this:

```js
        dietaryPreference: prefs.dietaryPreference,
```

and replace it with:

```js
        dietaryPreference: prefs.dietaryPreference,
        cuisines: prefs.cuisines,
        spice: prefs.spice,
        dinnerOptions: DINNER_CHOICES,
```

### 3e. Update the waiting message

Find `Asking Claude for a breakfast, lunch, dinner and snack. This can take a minute…` and change it to:

```
Asking Claude for a breakfast, lunch, snack and a choice of dinners. This can take a minute…
```

### 3f. Update the empty card's text

Find `Tap the button above to get a breakfast, lunch, dinner and snack that fit this day, using your foods to include and avoid.` and change it to:

```
Tap the button above to get a breakfast, lunch, snack and a choice of dinners that fit this day, using your foods, dinner styles and spice level from My foods.
```

### 3g. Put a "choose one" heading above the dinners

Find this:

```js
      {recipes.map((r) => <RecipeCard key={date + r.name} recipe={r} day={date} />)}
```

and replace it with:

```js
      {recipes.map((r, n) => (
        <React.Fragment key={date + r.name}>
          {r.meal === 'Dinner' && dinnerCount > 1 && (n === 0 || recipes[n - 1].meal !== 'Dinner') && (
            <Text style={styles.groupTitle}>🍽️  Dinner: choose one of {dinnerCount}</Text>
          )}
          <RecipeCard recipe={r} day={date} />
        </React.Fragment>
      ))}
```

### 3h. Styles

Find this:

```js
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
```

and replace it with:

```js
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  groupTitle: { ...type.heading, marginTop: spacing.sm },
```

## 4. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass.

## 5. Deploy the function

Do NOT run this yourself; Claire types it. In the Mac Terminal app:

```bash
cd ~/Recipe_app
firebase deploy --only functions:suggestRecipes
```

It should end with `Deploy complete!`. If it asks to log in, run `firebase login` and then the deploy line again.

## 6. Try it on the phone

Press `r` in the Terminal window where Expo is running (or `npx expo start -c` and rescan). Then:

1. On **My foods**, pick a couple of dinner styles (e.g. Mexican and Indian) and a spice level.
2. On **Recipes**, choose a day and tap "Suggest recipes for this day" (or "New ideas for this day"). It can take a minute or two now, as there are 6 recipes.
3. Claire should see Breakfast, Lunch, then a heading "🍽️ Dinner: choose one of 3" with three dinner cards in her styles, then the Snack. Each card shows a grey style label next to the meal.
4. Add one dinner to the week. The Shopping tab only gets the ingredients of the dinner she added.

Recipes saved before this step won't have a style label. Tap "New ideas for this day" to get fresh ones.

## 7. Commit

```bash
git add functions/index.js src/services/recipes.js src/screens/RecipesScreen.js steps/24-dinner-choices.md
git commit -m "Choice of dinners in my styles and spice level"
git push
```

Tell Claire: "You now get 3 dinners to choose from each day, in your styles and spice level."
