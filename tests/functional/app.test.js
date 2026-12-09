// Functional test for the whole app: the five tabs exist and each one opens its screen.
// Uses the real navigation. Fuelin, the recipe function and the coach are faked; Claire is signed out.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import App from '../../App';
import { callTool } from '../../src/services/fuelin';
import { getAccessToken } from '../../src/services/fuelinAuth';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/fuelinAuth', () => ({
  signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(),
}));
jest.mock('../../src/services/recipes', () => ({ getRecipes: jest.fn() }));
jest.mock('../../src/services/coach', () => ({ askCoach: jest.fn() }));

const TABS = ['This week', 'My foods', 'Recipes', 'Shopping', 'Coach'];

beforeEach(async () => {
  await AsyncStorage.clear();
  getAccessToken.mockResolvedValue(null);
  callTool.mockRejectedValue(new Error('Not signed in to Fuelin'));
});

// Taps a tab in the tab bar (the tab button's accessible name starts with the tab's name).
async function openTab(name) {
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

test('the app opens on This week, with all five tabs in order', async () => {
  await render(<App />);
  expect(await screen.findByText('Connect your Fuelin account')).toBeTruthy();
  const all = screen.getAllByRole('button');
  const positions = TABS.map((t) => all.indexOf(screen.getByRole('button', { name: new RegExp(`^${t}`) })));
  expect(positions.every((p) => p >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions); // in this order along the tab bar
});

test('each tab opens its own screen', async () => {
  await render(<App />);
  await screen.findByText('Connect your Fuelin account');

  await openTab('My foods');
  expect(await screen.findByText('✅  Foods to include')).toBeTruthy();

  await openTab('Recipes');
  expect(await screen.findByText('Sign in to Fuelin on the This week tab first, then come back here.')).toBeTruthy();

  await openTab('Shopping');
  expect(await screen.findByText('Your list is empty')).toBeTruthy();

  await openTab('Coach');
  expect(await screen.findByText('Your nutrition coach')).toBeTruthy();

  await openTab('This week');
  expect(await screen.findByText('Connect your Fuelin account')).toBeTruthy();
});
