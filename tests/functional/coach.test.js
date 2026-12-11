// Functional tests for the Coach tab: starter questions, sending, replies, errors and starting again.
// The askCoach Cloud Function call is faked; the chat screen is real.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import CoachScreen from '../../src/screens/CoachScreen';
import { askCoach } from '../../src/services/coach';

jest.mock('../../src/services/coach', () => ({ askCoach: jest.fn() }));

const STARTER = 'How am I doing on my macros this week?';
const BOX = 'Ask about your plan…';

beforeEach(() => {
  jest.clearAllMocks();
  askCoach.mockResolvedValue('You are 300 g of carbs behind. Add rice to dinner.');
});

test('opens with a welcome card and three starter questions', async () => {
  await render(<CoachScreen />);
  expect(screen.getByText('Your nutrition coach')).toBeTruthy();
  expect(screen.getByText(STARTER)).toBeTruthy();
  expect(screen.getByText('Plan my meals for tomorrow')).toBeTruthy();
  expect(screen.getByText('What should I eat before my next long session?')).toBeTruthy();
});

test('tapping a starter asks it and shows the reply under the question', async () => {
  await render(<CoachScreen />);
  await fireEvent.press(screen.getByText(STARTER));
  expect(await screen.findByText('You are 300 g of carbs behind. Add rice to dinner.')).toBeTruthy();
  expect(askCoach).toHaveBeenCalledWith([{ role: 'user', text: STARTER }]);
  expect(screen.getByText(STARTER)).toBeTruthy(); // now as Claire's chat bubble
  expect(screen.queryByText('Your nutrition coach')).toBeNull();
});

test('a typed question is sent with the ↑ button, along with the chat so far', async () => {
  await render(<CoachScreen />);
  await fireEvent.press(screen.getByText(STARTER));
  await screen.findByText(/carbs behind/);

  askCoach.mockResolvedValue('Try a bagel with honey.');
  await fireEvent.changeText(screen.getByPlaceholderText(BOX), '  What about breakfast?  ');
  await fireEvent.press(screen.getByLabelText('Send'));
  expect(await screen.findByText('Try a bagel with honey.')).toBeTruthy();
  expect(askCoach).toHaveBeenLastCalledWith([
    { role: 'user', text: STARTER },
    { role: 'assistant', text: 'You are 300 g of carbs behind. Add rice to dinner.' },
    { role: 'user', text: 'What about breakfast?' },
  ]);
  expect(screen.getByPlaceholderText(BOX).props.value).toBe('');
});

test('the send button is off until something is typed', async () => {
  await render(<CoachScreen />);
  expect(screen.getByLabelText('Send')).toBeDisabled();
  await fireEvent.press(screen.getByLabelText('Send'));
  expect(askCoach).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByPlaceholderText(BOX), 'Hi');
  expect(screen.getByLabelText('Send')).toBeEnabled();
});

test('an error is shown, the question goes back in the box, and the error is never sent to the coach', async () => {
  askCoach.mockRejectedValueOnce(new Error('Fuelin sign-in expired. Sign in again.'));
  await render(<CoachScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText(BOX), 'Plan tomorrow');
  await fireEvent.press(screen.getByLabelText('Send'));
  expect(await screen.findByText('Error: Fuelin sign-in expired. Sign in again.')).toBeTruthy();
  expect(screen.getByPlaceholderText(BOX).props.value).toBe('Plan tomorrow');

  await fireEvent.press(screen.getByLabelText('Send'));
  expect(await screen.findByText(/carbs behind/)).toBeTruthy();
  expect(askCoach).toHaveBeenLastCalledWith([{ role: 'user', text: 'Plan tomorrow' }]);
  expect(screen.queryByText(/^Error:/)).toBeNull();
});

test('Start a new chat clears the conversation and brings back the welcome card', async () => {
  await render(<CoachScreen />);
  await fireEvent.press(screen.getByText(STARTER));
  await screen.findByText(/carbs behind/);
  await fireEvent.press(screen.getByText('Start a new chat'));
  expect(screen.getByText('Your nutrition coach')).toBeTruthy();
  expect(screen.queryByText(/carbs behind/)).toBeNull();
});

test('speed: shows how long the coach took under its reply', async () => {
  askCoach.mockResolvedValue('Eat more rice.');
  await render(<CoachScreen />);
  await fireEvent.press(screen.getByText(STARTER));
  expect(await screen.findByText('Eat more rice.')).toBeTruthy();
  expect(screen.getByText(/^Answered in \d+ seconds?$/)).toBeTruthy();
});
