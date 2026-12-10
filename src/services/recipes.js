// Asks the suggestRecipes Cloud Function for recipes.
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { app, auth } from './firebase';

// The recipe function runs in London (europe-west2) and can take up to a minute or two.
const suggest = httpsCallable(getFunctions(app, 'europe-west2'), 'suggestRecipes', { timeout: 300000 });

// With a day, the function plans that one day: a breakfast, lunch and snack plus dinnerOptions dinners to choose from.
// Without one, it suggests 5 mixed recipes for the rest of the week. Returns the list of recipes.
export async function getRecipes({
  stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, cuisines, spice, dinnerOptions = 1,
}) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await suggest({
    stillToEat, daysAhead, include, exclude, dietaryPreference, day, carbLevel, cuisines, spice, dinnerOptions,
    count: day ? 3 + dinnerOptions : 5,
  });
  return data.recipes;
}

// Asks the writeMethod Cloud Function (also in London) to write cooking steps for a meal from its ingredients.
const method = httpsCallable(getFunctions(app, 'europe-west2'), 'writeMethod', { timeout: 120000 });

// meal: { name, servings, ingredients: [{ quantity, unit, item }] }. Returns the steps, or [] if none came back.
export async function writeMethodSteps({ name, servings, ingredients }) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const { data } = await method({ name, servings, ingredients });
  return (data && data.steps) || [];
}
