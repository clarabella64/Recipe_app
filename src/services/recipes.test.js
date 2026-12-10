// Unit tests for the app side of the recipe function call (src/services/recipes.js).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { getRecipes, writeMethodSteps } from './recipes';

// Mocks (Jest moves these above the imports).
const mockCall = jest.fn();
const mockAuth = { currentUser: null };
jest.mock('firebase/functions', () => ({
  getFunctions: jest.fn(() => 'fns'),
  httpsCallable: jest.fn(() => (...a) => mockCall(...a)),
}));
jest.mock('firebase/auth', () => ({ signInAnonymously: jest.fn(async () => { mockAuth.currentUser = { uid: 'anon' }; }) }));
jest.mock('./firebase', () => ({ app: 'app', get auth() { return mockAuth; } }));

const base = { stillToEat: { protein: 100, carb: 200, fat: 50 }, include: ['rice'], exclude: ['fish'], dietaryPreference: 'omnivore' };

beforeEach(() => {
  mockCall.mockReset().mockResolvedValue({ data: { recipes: [{ name: 'Chilli' }] } });
  signInAnonymously.mockClear();
  mockAuth.currentUser = null;
});

test('calls suggestRecipes in europe-west2 with a 5 minute timeout', () => {
  expect(getFunctions).toHaveBeenCalledWith('app', 'europe-west2');
  expect(httpsCallable).toHaveBeenCalledWith('fns', 'suggestRecipes', { timeout: 300000 });
});

test('signs in anonymously first when nobody is signed in', async () => {
  await getRecipes(base);
  expect(signInAnonymously).toHaveBeenCalledWith(mockAuth);
});

test('does not sign in again when already signed in', async () => {
  mockAuth.currentUser = { uid: 'x' };
  await getRecipes(base);
  expect(signInAnonymously).not.toHaveBeenCalled();
});

test('without a day, asks for 5 mixed recipes', async () => {
  await getRecipes({ ...base, daysAhead: 4 });
  expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({ daysAhead: 4, count: 5, dinnerOptions: 1 }));
});

test('with a day, sends the day settings and asks for 3 meals plus the dinners', async () => {
  await getRecipes({ ...base, day: 'Monday 14 Dec', carbLevel: 'low carb', cuisines: ['Mexican'], spice: 'hot', dinnerOptions: 3 });
  expect(mockCall).toHaveBeenCalledWith({
    ...base, daysAhead: undefined, day: 'Monday 14 Dec', carbLevel: 'low carb',
    cuisines: ['Mexican'], spice: 'hot', dinnerOptions: 3, count: 6,
  });
});

test('dinnerOptions defaults to 1, so a day asks for 4 recipes', async () => {
  await getRecipes({ ...base, day: 'Monday 14 Dec' });
  expect(mockCall.mock.calls[0][0].count).toBe(4);
});

test('returns the recipes list from the function', async () => {
  expect(await getRecipes(base)).toEqual([{ name: 'Chilli' }]);
});

test('writeMethodSteps calls writeMethod in europe-west2 with a 2 minute timeout and returns the steps', async () => {
  expect(httpsCallable).toHaveBeenCalledWith('fns', 'writeMethod', { timeout: 120000 });
  mockCall.mockResolvedValue({ data: { steps: ['Mix.'] } });
  const meal = { name: 'Bowl', servings: 1, ingredients: [{ item: 'Oats' }] };
  expect(await writeMethodSteps(meal)).toEqual(['Mix.']);
  expect(signInAnonymously).toHaveBeenCalled();
  expect(mockCall).toHaveBeenCalledWith(meal);
  mockCall.mockResolvedValue({ data: null });
  mockAuth.currentUser = { uid: 'anon' };
  signInAnonymously.mockClear();
  expect(await writeMethodSteps(meal)).toEqual([]);
  expect(signInAnonymously).not.toHaveBeenCalled();
});
