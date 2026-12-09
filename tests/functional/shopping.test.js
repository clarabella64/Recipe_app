// Functional tests for the Shopping tab: the week's meals, the merged list by aisle, ticks and resetting.
// Nothing is faked except phone storage (in-memory): the screen, plan service and list maths are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import ShoppingScreen from '../../src/screens/ShoppingScreen';
import { loadPlan, savePlan } from '../../src/services/plan';
import { dayLabel } from '../../src/utils/macros';
import { TODAY, TOMORROW, recipe } from './fixtures';

// Outside a navigator, run "on tab focus" work once when the screen mounts.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));

// A dinner for 2 that uses 1 onion and 200 ml milk, and a lunch for 1 that uses half an onion and 100 g rice.
const curry = recipe('Paneer curry', 'Dinner', {
  servings: 2,
  ingredients: [
    { item: 'Onion', quantity: 1, unit: 'pcs', aisle: 'Fruit & veg' },
    { item: 'Milk', quantity: 200, unit: 'ml', aisle: 'Dairy' },
  ],
});
const rice = recipe('Rice bowl', 'Lunch', {
  ingredients: [
    { item: 'onion', quantity: 0.5, unit: 'pcs', aisle: 'Fruit & veg' },
    { item: 'Rice', quantity: 100, unit: 'g', aisle: 'Dried goods' },
  ],
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

// Saves a plan, then opens the Shopping screen and waits for it to load.
async function openWith(plan) {
  await savePlan(plan);
  const view = await render(<ShoppingScreen />);
  if (plan.length) await screen.findByText("This week's meals");
  return view;
}

test('with nothing planned, explains how to fill the list', async () => {
  await render(<ShoppingScreen />);
  expect(await screen.findByText('Your list is empty')).toBeTruthy();
});

test("lists the week's meals in day order, each with its day, meal label and servings", async () => {
  await openWith([
    { recipe: curry, servings: 4, day: TOMORROW },
    { recipe: rice, servings: 1, day: TODAY },
  ]);
  const order = screen.getAllByText(/^(Paneer curry|Rice bowl)$/).map((el) => el.props.children);
  expect(order).toEqual(['Rice bowl', 'Paneer curry']);
  expect(screen.getByText(dayLabel(TODAY))).toBeTruthy();
  expect(screen.getByText(dayLabel(TOMORROW))).toBeTruthy();
  expect(screen.getByText('Lunch')).toBeTruthy();
  expect(screen.getByText('Dinner')).toBeTruthy();
  expect(screen.getByText('4 servings')).toBeTruthy();
  expect(screen.getByText('1 serving')).toBeTruthy();
});

test('merges the same ingredient across recipes, scaled to servings, grouped by aisle', async () => {
  await openWith([
    { recipe: curry, servings: 4, day: TOMORROW },
    { recipe: rice, servings: 1, day: TODAY },
  ]);
  expect(screen.getByText('🥕  Fruit & veg')).toBeTruthy();
  expect(screen.getByText('🧀  Dairy')).toBeTruthy();
  expect(screen.getByText('🌾  Dried goods')).toBeTruthy();
  expect(screen.getByText('2.5 pcs Onion')).toBeTruthy(); // 1 onion x 2 + half an onion
  expect(screen.getByText('400 ml Milk')).toBeTruthy(); // 200 ml for 2, made for 4
  expect(screen.getByText('100 g Rice')).toBeTruthy();
  expect(screen.getByText('0 of 3 ticked')).toBeTruthy();
});

test('tapping an item ticks it, updates the counter, and the tick is remembered', async () => {
  const first = await openWith([{ recipe: rice, servings: 1, day: TODAY }]);
  expect(screen.getByText('0 of 2 ticked')).toBeTruthy();
  await fireEvent.press(screen.getByText('100 g Rice'));
  expect(screen.getByText('1 of 2 ticked')).toBeTruthy();
  expect(screen.getByText('✓')).toBeTruthy();
  await first.unmount();

  await render(<ShoppingScreen />);
  expect(await screen.findByText('1 of 2 ticked')).toBeTruthy();
  await fireEvent.press(screen.getByText('100 g Rice'));
  expect(screen.getByText('0 of 2 ticked')).toBeTruthy();
});

test('Clear ticks unticks everything', async () => {
  await openWith([{ recipe: rice, servings: 1, day: TODAY }]);
  await fireEvent.press(screen.getByText('100 g Rice'));
  await fireEvent.press(screen.getByText('0.5 pcs onion'));
  expect(screen.getByText('2 of 2 ticked')).toBeTruthy();
  await fireEvent.press(screen.getByText('Clear ticks'));
  expect(screen.getByText('0 of 2 ticked')).toBeTruthy();
});

test('removing a recipe planned on two days removes only that day', async () => {
  await openWith([
    { recipe: rice, servings: 1, day: TODAY },
    { recipe: rice, servings: 2, day: TOMORROW },
  ]);
  const removes = screen.getAllByLabelText('Remove Rice bowl');
  expect(removes).toHaveLength(2);
  await fireEvent.press(removes[0]); // today's copy is first
  expect(screen.getAllByLabelText('Remove Rice bowl')).toHaveLength(1);
  expect(screen.queryByText(dayLabel(TODAY))).toBeNull();
  const plan = await loadPlan();
  expect(plan).toEqual([{ recipe: rice, servings: 2, day: TOMORROW }]);
});

test('Start a new week empties the plan and the ticks', async () => {
  await openWith([{ recipe: rice, servings: 1, day: TODAY }]);
  await fireEvent.press(screen.getByText('100 g Rice'));
  await fireEvent.press(screen.getByText('Start a new week (empty the plan)'));
  expect(await screen.findByText('Your list is empty')).toBeTruthy();
  expect(await loadPlan()).toEqual([]);
  expect(await AsyncStorage.getItem('shopping_ticks')).toBe('{}');
});
