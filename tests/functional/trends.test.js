// Functional tests for the Trends card on This week: opening it, the charts' text, Week / Month, and empty data.
// Fuelin is faked; the screen, card and maths are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import WeekScreen from '../../src/screens/WeekScreen';
import { callTool } from '../../src/services/fuelin';
import { getAccessToken } from '../../src/services/fuelinAuth';
import { WEEK, fuelinOk } from './fixtures';
import { NUTRITION, NO_WEIGH_INS, WEIGH_INS, NO_WELLBEING, WELLBEING } from './trendsFixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/fuelinAuth', () => ({
  signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));
jest.setTimeout(15000); // the first test also loads the screen's code, which can be slow on a fresh run

// Fakes Fuelin: the week, plus the given trend answers.
function fakeFuelin({ weight = NO_WEIGH_INS, wellbeing = NO_WELLBEING } = {}) {
  callTool.mockImplementation(async (name) => fuelinOk({
    get_week_summary: WEEK, get_nutrition_trends: NUTRITION, get_bodyweight_trend: weight, get_wellbeing_trend: wellbeing,
  }[name]));
}
const trendCalls = () => callTool.mock.calls.filter((c) => c[0] !== 'get_week_summary');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getAccessToken.mockResolvedValue('token');
  fakeFuelin();
});

test('Trends starts closed and reads nothing from Fuelin until opened', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText('📈  Trends', {}, { timeout: 10000 })).toBeTruthy(); // first test: give the screen time to load
  expect(screen.getByText('Show ▾')).toBeTruthy();
  expect(trendCalls()).toHaveLength(0);
});

test('opening Trends shows calories against target, macro averages, and notes when there is no data', async () => {
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  expect(await screen.findByText('Average 988 of 1,633 kcal on days you logged')).toBeTruthy();
  expect(screen.getByText('Protein a day')).toBeTruthy();
  expect(screen.getByText('95 / 135 g')).toBeTruthy();
  expect(screen.getByText('Carbs a day')).toBeTruthy();
  expect(screen.getByText('Fat a day')).toBeTruthy();
  expect(screen.getByText('Tue 8')).toBeTruthy();
  expect(screen.getByText(/^No weigh-ins logged between Nov 6 and Dec 10/)).toBeTruthy();
  expect(screen.getByText('No wellbeing check-ins this week. Add them in the Fuelin app to see them here.')).toBeTruthy();
  expect(callTool).toHaveBeenCalledWith('get_nutrition_trends', { period: 'week' });
  expect(await AsyncStorage.getItem('trends_open')).toBe('yes');
});

test('weigh-ins and wellbeing scores are shown when Fuelin has them', async () => {
  fakeFuelin({ weight: WEIGH_INS, wellbeing: WELLBEING });
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  expect(await screen.findByText('Latest 67.4 kg · -0.6 kg this week · goal 64 kg')).toBeTruthy();
  expect(screen.getByText('Daily score out of 100 · average 72')).toBeTruthy();
});

test('Month reads the last month instead', async () => {
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('📈  Trends'));
  await screen.findByText('Protein a day');
  await fireEvent.press(screen.getByText('Month'));
  await screen.findByText('No wellbeing check-ins this month. Add them in the Fuelin app to see them here.');
  expect(callTool).toHaveBeenCalledWith('get_bodyweight_trend', { period: 'month' });
});

test('Trends opens by itself if it was open last time, and Hide closes it', async () => {
  await AsyncStorage.setItem('trends_open', 'yes');
  await render(<WeekScreen />);
  expect(await screen.findByText('Protein a day')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hide ▴'));
  expect(screen.queryByText('Protein a day')).toBeNull();
  expect(await AsyncStorage.getItem('trends_open')).toBe('no');
});
