// Unit tests for the Ingredients / Method tabs (src/components/RecipeDetails.js).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipeDetails, { ingredientLine } from './RecipeDetails';

test('ingredientLine shows the amount, unit and food, and skips what is missing', () => {
  expect(ingredientLine({ quantity: 150, unit: 'g', item: 'Chicken breast' })).toBe('• 150 g Chicken breast');
  expect(ingredientLine({ quantity: 0.33333, unit: 'tsp', item: 'Salt' })).toBe('• 0.3 tsp Salt');
  expect(ingredientLine({ item: 'Creatine' })).toBe('• Creatine');
});

test('starts on Ingredients with its note, and Method shows numbered steps', async () => {
  await render(
    <RecipeDetails ingredients={[{ quantity: 1, unit: 'pcs', item: 'Onion' }]} steps={['Chop it.', 'Cook it.']} note="For 2 servings" />
  );
  expect(screen.getByRole('tab', { name: 'Ingredients', selected: true })).toBeTruthy();
  expect(screen.getByText('For 2 servings')).toBeTruthy();
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByRole('tab', { name: 'Method', selected: true })).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();
  expect(screen.getByText('Cook it.')).toBeTruthy();
  expect(screen.queryByText('• 1 pcs Onion')).toBeNull();
  await fireEvent.press(screen.getByText('Ingredients'));
  expect(screen.getByText('• 1 pcs Onion')).toBeTruthy();
});

test('says so when there are no ingredients or no method', async () => {
  await render(<RecipeDetails noMethod="No method saved." />);
  expect(screen.getByText('No ingredients listed.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('No method saved.')).toBeTruthy();
});

test('with onWriteMethod and no steps, Method offers a button, shows progress and any error', async () => {
  const onWrite = jest.fn();
  const view = await render(<RecipeDetails ingredients={[{ item: 'Oats' }]} noMethod="None yet." onWriteMethod={onWrite} />);
  await fireEvent.press(screen.getByText('Method'));
  await fireEvent.press(screen.getByText('✨  Write the method with Claude'));
  expect(onWrite).toHaveBeenCalled();
  await view.rerender(<RecipeDetails ingredients={[{ item: 'Oats' }]} onWriteMethod={onWrite} writing methodError="Out of credit." />);
  expect(screen.getByText('Writing the method…')).toBeTruthy();
  expect(screen.getByText('Out of credit.')).toBeTruthy();
});

test('steps with a methodNote show the note above them, and no button', async () => {
  await render(<RecipeDetails steps={['Mix.']} methodNote="Written by Claude." onWriteMethod={jest.fn()} />);
  await fireEvent.press(screen.getByText('Method'));
  expect(screen.getByText('Written by Claude.')).toBeTruthy();
  expect(screen.getByText('Mix.')).toBeTruthy();
  expect(screen.queryByText('✨  Write the method with Claude')).toBeNull();
});
