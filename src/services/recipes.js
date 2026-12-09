import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { app, auth } from './firebase';

// The recipe function runs in London (europe-west2) and can take up to a minute or two.
const suggest = httpsCallable(getFunctions(app, 'europe-west2'), 'suggestRecipes', { timeout: 300000 });

// With a day, the function plans that one day (breakfast, lunch, dinner and snack).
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
