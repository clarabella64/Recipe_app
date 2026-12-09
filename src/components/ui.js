// Shared building blocks every screen uses: buttons, cards, labels, macro pills and the − / + stepper.
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, macro, radius, spacing } from '../theme';

// Colours for each AppButton variant.
const VARIANTS = {
  primary: { bg: colors.primary, border: colors.primary, text: '#FFFFFF' },
  secondary: { bg: colors.primarySoft, border: colors.primarySoft, text: colors.primaryDark },
  outline: { bg: 'transparent', border: colors.border, text: colors.text },
  danger: { bg: colors.dangerSoft, border: colors.dangerSoft, text: colors.danger },
};

// A rounded button in normal text. variant: 'primary' | 'secondary' | 'outline' | 'danger'.
// busy: shows a spinner and can't be pressed. small: a shorter button for rows.
export function AppButton({ title, onPress, variant = 'primary', disabled, busy, small, style }) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        off && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {busy && <ActivityIndicator color={v.text} style={{ marginRight: spacing.sm }} />}
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: v.text }]}>{title}</Text>
    </Pressable>
  );
}

// A white rounded box with a soft shadow.
export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// A small coloured label, e.g. "Breakfast".
export function Tag({ label, bg = colors.primarySoft, fg = colors.primaryDark }) {
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={[styles.tagText, { color: fg }]}>{label}</Text>
    </View>
  );
}

// A row of macro pills: "470 kcal" "P 39 g" "C 44 g" "F 14 g". Leave calories out to hide it.
export function MacroPills({ calories, protein, carbs, fat }) {
  return (
    <View style={styles.pills}>
      {calories != null && <Tag label={`${calories} kcal`} bg={macro.kcal.bg} fg={macro.kcal.fg} />}
      <Tag label={`P ${protein} g`} bg={macro.protein.bg} fg={macro.protein.fg} />
      <Tag label={`C ${carbs} g`} bg={macro.carbs.bg} fg={macro.carbs.fg} />
      <Tag label={`F ${fat} g`} bg={macro.fat.bg} fg={macro.fat.fg} />
    </View>
  );
}

// A − 2 + control for numbers like servings.
export function Stepper({ value, onChange, min = 1 }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepButton} onPress={() => onChange(Math.max(min, value - 1))} accessibilityLabel="Less">
        <Text style={styles.stepButtonText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable style={styles.stepButton} onPress={() => onChange(value + 1)} accessibilityLabel="More">
        <Text style={styles.stepButtonText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  buttonSmall: { minHeight: 40, paddingHorizontal: spacing.lg },
  buttonText: { fontSize: 16, fontWeight: '600' },
  buttonTextSmall: { fontSize: 15 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    boxShadow: '0px 2px 10px rgba(31, 42, 36, 0.07)',
  },
  tag: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10 },
  tagText: { fontSize: 13, fontWeight: '600' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
  },
  stepButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepButtonText: { fontSize: 20, fontWeight: '600', color: colors.primary },
  stepValue: { minWidth: 24, textAlign: 'center', fontSize: 16, fontWeight: '600', color: colors.text },
});
