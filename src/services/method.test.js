// Unit tests for writing a saved meal's method and keeping it on the phone (src/services/method.js).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { writeMethodSteps } from './recipes';
import { loadMethods, methodError, methodKey, writeMethod } from './method';

jest.mock('./recipes', () => ({ writeMethodSteps: jest.fn() }));

const RECIPE = { name: 'Curry', servings: 2, ingredients: [{ item: 'Rice', quantity: 100, unit: 'g' }] };

beforeEach(async () => {
  writeMethodSteps.mockReset().mockResolvedValue(['Cook the rice.', 'Serve.']);
  await AsyncStorage.clear();
});

test('methodKey uses the Fuelin id, or the name when there is none', () => {
  expect(methodKey({ id: 'm1', name: 'Curry' })).toBe('m1');
  expect(methodKey({ name: 'Curry' })).toBe('Curry');
});

test('sends the meal, and keeps the steps on the phone', async () => {
  expect(await loadMethods()).toEqual({});
  expect(await writeMethod(RECIPE, 'm1')).toEqual(['Cook the rice.', 'Serve.']);
  expect(writeMethodSteps).toHaveBeenCalledWith({ name: 'Curry', servings: 2, ingredients: RECIPE.ingredients });
  expect(await loadMethods()).toEqual({ m1: ['Cook the rice.', 'Serve.'] });
  await writeMethod(RECIPE, 'm2');
  expect(Object.keys(await loadMethods())).toEqual(['m1', 'm2']);
});

test('an empty answer is an error and nothing is saved', async () => {
  writeMethodSteps.mockResolvedValue([]);
  await expect(writeMethod(RECIPE, 'm1')).rejects.toThrow('No method came back. Try again.');
  expect(await loadMethods()).toEqual({});
});

test('methodError explains a used-up Anthropic account in plain words', () => {
  expect(methodError(new Error('Your credit balance is too low'))).toMatch(/reached its monthly limit/);
  expect(methodError(new Error('resource-exhausted'))).toMatch(/reached its monthly limit/);
  expect(methodError({ code: 'functions/resource-exhausted', message: 'Your Anthropic account has reached its monthly limit.' })).toMatch(/reached its monthly limit/);
  expect(methodError(new Error('deadline-exceeded'))).toBe('Could not write the method: deadline-exceeded.');
  expect(methodError({})).toBe('Could not write the method: something went wrong.');
});
