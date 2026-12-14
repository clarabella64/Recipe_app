# Step 45: ingredients for the servings you choose

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/45-ingredients-for-your-servings.md exactly."

Why: on the Recipes tab, when you press + to make 2 servings (you and your husband), the Ingredients tab still showed the amounts for 1 serving. Now the amounts change with the servings: 150 g chicken for 1 becomes 300 g for 2. The Method was written for the recipe's own servings, so it now says to use the amounts on the Ingredients tab.

The Shopping list was already right: it uses the servings you added to your week. If you change the servings after adding a recipe, press **Update my week** so the Shopping list matches.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Never add or commit `.env`.

### 1a. Add to the end of `src/utils/shoppingList.js`

```js

// The ingredients for a different number of servings: if a recipe for 1 has 150 g chicken, 2 servings need 300 g.
// Amounts are rounded to 1 decimal place. Ingredients with no amount (like "salt to taste") stay as they are.
export function scaleIngredients(ingredients = [], from = 1, to = from) {
  const factor = to / (from || 1);
  return ingredients.map((i) => {
    const q = Number(i.quantity);
    if (i.quantity == null || i.quantity === '' || Number.isNaN(q)) return i;
    return { ...i, quantity: Math.round(q * factor * 10) / 10 };
  });
}
```

### 1b. Changes in `src/screens/RecipesScreen.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
import { canLog, recipeItems } from '../utils/fuelinItems';
```

Replace it with:

```js
import { canLog, recipeItems } from '../utils/fuelinItems';
import { scaleIngredients } from '../utils/shoppingList';
```

**Change 2.** Find:

```js
// One recipe card. Tap it to show the ingredients and method. The − / + sets servings, and the button adds it
// to that day in the plan, or updates the servings if it was already added.
```

Replace it with:

```js
// One recipe card. Tap it to show the ingredients and method. The − / + sets servings, and the ingredient amounts
// change to match. The button adds it to that day in the plan, or updates the servings if it was already added.
```

**Change 3.** Find:

```js
        <RecipeDetails
          ingredients={recipe.ingredients}
          steps={recipe.steps}
          note={`For ${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}`}
        />
```

Replace it with:

```js
        <RecipeDetails
          ingredients={scaleIngredients(recipe.ingredients, recipe.servings, servings)}
          steps={recipe.steps}
          note={`For ${servings} ${servings === 1 ? 'serving' : 'servings'}`}
          methodNote={servings === recipe.servings ? undefined
            : `The method was written for ${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}. Use the amounts on the Ingredients tab.`}
        />
```

### 1c. Changes in `src/utils/shoppingList.test.js`

**Change 1.** Find:

```js
import { buildShoppingList } from './shoppingList';
```

Replace it with:

```js
import { buildShoppingList, scaleIngredients } from './shoppingList';
```

**Change 2.** Add to the end of the file:

```js

test('scaleIngredients changes the amounts for the servings chosen', () => {
  const chicken = { item: 'Chicken breast', quantity: 150, unit: 'g', aisle: 'Meat' };
  expect(scaleIngredients([chicken], 1, 2)).toEqual([{ ...chicken, quantity: 300 }]);
  expect(scaleIngredients([chicken], 2, 1)).toEqual([{ ...chicken, quantity: 75 }]);
  expect(scaleIngredients([onion(1)], 3, 1)[0].quantity).toBe(0.3); // rounded to 1 decimal place
  expect(scaleIngredients([chicken], 1)).toEqual([chicken]); // no new servings: unchanged
});

test('scaleIngredients leaves foods with no amount alone, and treats a recipe with no serving count as 1', () => {
  const salt = { item: 'Salt to taste' };
  expect(scaleIngredients([salt], 1, 2)).toEqual([salt]);
  expect(scaleIngredients([onion(1)], undefined, 2)[0].quantity).toBe(2);
  expect(scaleIngredients(undefined, 1, 2)).toEqual([]);
});
```

### 1d. Change in `tests/functional/recipes.test.js`

Find:

```js
test('Add to my week saves the recipe for that day and says where it went', async () => {
```

Replace it with:

```js
test('choosing 2 servings doubles the ingredient amounts, and Method says to use those amounts', async () => {
  await openRecipes();
  await suggest();
  await fireEvent.press(screen.getAllByText('Show recipe ▾')[0]);
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  expect(screen.getByText('For 2 servings')).toBeTruthy();
  expect(screen.getByText('• 2 pcs Onion')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('The method was written for 1 serving. Use the amounts on the Ingredients tab.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Ingredients'));
  await fireEvent.press(screen.getAllByLabelText('Less')[0]);
  expect(screen.getByText('For 1 serving')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
});

test('Add to my week saves the recipe for that day and says where it went', async () => {
```

### 1e. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (282 tests: 3 new).
If anything fails, fix only what this step changed, then run it again.

### 1f. Commit

```bash
git add src/utils/shoppingList.js src/utils/shoppingList.test.js src/screens/RecipesScreen.js tests/functional/recipes.test.js steps/45-ingredients-for-your-servings.md
git commit -m "Recipes: ingredient amounts follow the servings chosen"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2."

## Part 2 (Claire): try it on your phone

1. In the Mac **Terminal** app:

   ```bash
   cd ~/Recipe_app
   npx expo start
   ```

   Scan the QR code with your phone.

2. On **Recipes**, open any recipe with **Show recipe ▾**. Press **+** to make 2 servings. The line above the ingredients should say "For 2 servings", and every amount should double.
3. Press **Add to my week**, then look at **Shopping**: the amounts there are for 2 servings too.
4. When you're happy, update the web app with `npm run web:deploy`, and the Android app with `eas build -p android --profile preview` (then install it as in step 37). No Firebase functions changed, so there's nothing to deploy for them.

## Done when

- ☐ `npm run test:regression` passes (282 tests)
- ☐ Committed and pushed
- ☐ On your phone, 2 servings shows double the amounts
