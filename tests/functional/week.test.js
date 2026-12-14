// Functional tests for the This week tab: sign-in, the week's numbers, calorie colours and refreshing.
// Fuelin is faked at the edges (sign-in and tool calls); the maths and screen are real.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent } from '@testing-library/react-native';
import WeekScreen from '../../src/screens/WeekScreen';
import { callTool } from '../../src/services/fuelin';
import { signIn, signOut, getAccessToken } from '../../src/services/fuelinAuth';
import { dayLabel, kcal, summariseWeek } from '../../src/utils/macros';
import { WEEK, TODAY, TWO_DAYS_AGO, YESTERDAY, TOMORROW, fuelinOk } from './fixtures';

jest.mock('../../src/services/fuelin', () => ({ callTool: jest.fn() }));
jest.mock('../../src/services/fuelinAuth', () => ({
  signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(),
}));
// Outside a navigator, run "on tab focus" work once when the screen mounts.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
}));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getAccessToken.mockResolvedValue('token');
  callTool.mockResolvedValue(fuelinOk(WEEK));
});

test('when signed out, shows a card to connect Fuelin, and signing in loads the week', async () => {
  getAccessToken.mockResolvedValue(null);
  signIn.mockResolvedValue();
  await render(<WeekScreen />);
  expect(await screen.findByText('Connect your Fuelin account')).toBeTruthy();
  expect(callTool).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByText('Sign in to Fuelin'));
  expect(signIn).toHaveBeenCalled();
  expect(await screen.findByText('Week so far')).toBeTruthy();
  expect(callTool).toHaveBeenCalledWith('get_week_summary', {});
  expect(screen.queryByText('Connect your Fuelin account')).toBeNull();
});

test('shows what is still to eat until Sunday, with a Calories bar first in Week so far', async () => {
  await render(<WeekScreen />);
  const week = summariseWeek(WEEK);
  expect(await screen.findByText(`${kcal(week.stillToEat).toLocaleString()} kcal`)).toBeTruthy();
  expect(screen.getByText(`Still to eat, today to Sunday (${week.daysAhead} days)`)).toBeTruthy();
  expect(screen.getByText('Calories')).toBeTruthy();
  expect(screen.getByText(`${kcal(week.eaten).toLocaleString()} / ${kcal(week.goal).toLocaleString()} kcal`)).toBeTruthy();
  expect(screen.getByText('Protein')).toBeTruthy();
});

test('each day card shows its name, the carb level on its own line with a capital, and Today on today', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText(dayLabel(TODAY))).toBeTruthy();
  expect(screen.getByText('Today')).toBeTruthy();
  expect(screen.getAllByText('Moderate carb').length).toBe(2);
  expect(screen.getByText('Higher carb')).toBeTruthy();
  expect(screen.queryByText('moderate carb')).toBeNull();
});

test('past days are coloured by how far off target they were; empty days say Nothing logged', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText(dayLabel(TWO_DAYS_AGO))).toBeTruthy();
  expect(screen.getByText('833 / 980 kcal')).toBeTruthy();
  expect(screen.getByText('15% under')).toBeTruthy();
  expect(screen.getByText(dayLabel(YESTERDAY))).toBeTruthy();
  expect(screen.getByText('Nothing logged · target 980 kcal')).toBeTruthy();
});

test('today says "so far" and is already coloured against the full day target', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText('490 / 980 kcal so far')).toBeTruthy();
  expect(screen.getByText('50% under')).toBeTruthy();
});

test('future days show only the target, with no colour', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText(dayLabel(TOMORROW))).toBeTruthy();
  expect(screen.getByText('Target 1,185 kcal')).toBeTruthy();
  expect(screen.getByText('Target 1,430 kcal')).toBeTruthy();
  // Only the two days with food logged have a coloured label.
  expect(screen.queryAllByText(/% (under|over)$|^On target$/)).toHaveLength(2);
});

test('shows when Fuelin was last read', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText(/^Updated from Fuelin at \d\d:\d\d · pull down to refresh$/)).toBeTruthy();
});

test('Refresh reads Fuelin again and shows the new numbers', async () => {
  await render(<WeekScreen />);
  expect(await screen.findByText('490 / 980 kcal so far')).toBeTruthy();
  const more = { days: WEEK.days.map((d) => (d.date === TODAY ? { ...d, protein: 100, carb: 100, fat: 20 } : d)) };
  callTool.mockResolvedValue(fuelinOk(more));

  await fireEvent.press(screen.getByText('↻  Refresh'));
  expect(await screen.findByText('980 / 980 kcal so far')).toBeTruthy();
  expect(screen.getByText('On target')).toBeTruthy();
  expect(callTool).toHaveBeenCalledTimes(2);
});

test('Sign out returns to the connect card', async () => {
  signOut.mockResolvedValue();
  await render(<WeekScreen />);
  await fireEvent.press(await screen.findByText('Sign out of Fuelin'));
  expect(signOut).toHaveBeenCalled();
  expect(await screen.findByText('Connect your Fuelin account')).toBeTruthy();
  expect(screen.queryByText('Week so far')).toBeNull();
});

test('a Fuelin error is shown on screen', async () => {
  callTool.mockResolvedValue({ isError: true, text: 'Fuelin is down' });
  await render(<WeekScreen />);
  expect(await screen.findByText('Error: Fuelin is down')).toBeTruthy();
});

test('speed: the last week read shows straight away, with its date, while Fuelin is asked again', async () => {
  const saved = { ...summariseWeek(WEEK), readAt: new Date(2026, 11, 8, 18, 5).getTime() };
  await AsyncStorage.setItem('last_week_read', JSON.stringify(saved));
  callTool.mockReturnValue(new Promise(() => {})); // Fuelin never answers
  await render(<WeekScreen />);
  expect(await screen.findByText('Week so far')).toBeTruthy();
  expect(screen.getByText('Updated from Fuelin on Tue 8 Dec at 18:05 · pull down to refresh')).toBeTruthy();
});
