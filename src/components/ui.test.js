// Unit tests for the shared building blocks every screen uses (src/components/ui.js).
import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppButton, Card, MacroPills, Stepper, Tag } from './ui';

// True if the rendered screen contains a host element of this type (e.g. the spinner).
const hasType = (type) => {
  const walk = (n) => !!n && (Array.isArray(n) ? n.some(walk) : n.type === type || (n.children || []).some(walk));
  return walk(screen.toJSON());
};

describe('AppButton', () => {
  test('shows its title and calls onPress when tapped', async () => {
    const onPress = jest.fn();
    await render(<AppButton title="Add to my week" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Add to my week'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('is announced as a button', async () => {
    await render(<AppButton title="Go" onPress={() => {}} />);
    expect(screen.getByRole('button')).toBeTruthy();
  });

  test('does nothing when disabled', async () => {
    const onPress = jest.fn();
    await render(<AppButton title="Add" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Add'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  test('when busy shows a spinner and cannot be pressed', async () => {
    const onPress = jest.fn();
    await render(<AppButton title="Finding recipes…" onPress={onPress} busy />);
    expect(hasType('ActivityIndicator')).toBe(true);
    await fireEvent.press(screen.getByText('Finding recipes…'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('shows no spinner when not busy', async () => {
    await render(<AppButton title="Go" onPress={() => {}} />);
    expect(hasType('ActivityIndicator')).toBe(false);
  });

  test('an unknown variant falls back to primary without crashing', async () => {
    await render(<AppButton title="Go" variant="nope" onPress={() => {}} />);
    expect(screen.getByText('Go')).toBeTruthy();
  });
});

test('Card shows what is inside it', async () => {
  await render(<Card><Text>Inside</Text></Card>);
  expect(screen.getByText('Inside')).toBeTruthy();
});

test('Tag shows its label', async () => {
  await render(<Tag label="Breakfast" />);
  expect(screen.getByText('Breakfast')).toBeTruthy();
});

describe('MacroPills', () => {
  test('shows kcal, protein, carbs and fat', async () => {
    await render(<MacroPills calories={470} protein={39} carbs={44} fat={14} />);
    for (const t of ['470 kcal', 'P 39 g', 'C 44 g', 'F 14 g']) expect(screen.getByText(t)).toBeTruthy();
  });

  test('leaves the kcal pill out when no calories are given', async () => {
    await render(<MacroPills protein={1} carbs={2} fat={3} />);
    expect(screen.queryByText(/kcal/)).toBeNull();
    expect(screen.getByText('P 1 g')).toBeTruthy();
  });

  test('shows a 0 kcal pill (0 is a real value)', async () => {
    await render(<MacroPills calories={0} protein={0} carbs={0} fat={0} />);
    expect(screen.getByText('0 kcal')).toBeTruthy();
  });
});

describe('Stepper', () => {
  test('shows the value; + adds one and − takes one away', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={2} onChange={onChange} />);
    expect(screen.getByText('2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('More'));
    expect(onChange).toHaveBeenLastCalledWith(3);
    await fireEvent.press(screen.getByLabelText('Less'));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  test('never goes below the minimum (1 by default)', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={1} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Less'));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  test('respects a custom minimum', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={3} onChange={onChange} min={3} />);
    await fireEvent.press(screen.getByLabelText('Less'));
    expect(onChange).toHaveBeenLastCalledWith(3);
  });
});
