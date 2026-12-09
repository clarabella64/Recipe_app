# Step: a fresh look, part 1 (colours, buttons, cards, tab bar)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: the app uses the plain default look (bright blue buttons in CAPITALS, grey borders, white everywhere). This step adds one small "design system" that every screen will share: a colour palette, spacing, and ready-made buttons, cards and macro pills. It also gives the header and tab bar the new look. The screens themselves get their makeover in the next steps.

The look in one line: warm off-white background, white rounded cards with a soft shadow, herb-green buttons in normal text (not capitals), and a colour for each macro (protein coral, carbs amber, fat blue).

## 1. Create `src/theme.js` with exactly this code

```js
// One place for the app's colours, spacing and text sizes.
// Change a colour here and it changes everywhere.
export const colors = {
  bg: '#F7F5F0', // warm off-white page background
  card: '#FFFFFF',
  text: '#1F2A24',
  muted: '#6B7280',
  border: '#E7E3DA',
  primary: '#2E7D5B', // herb green
  primaryDark: '#1F5E43',
  primarySoft: '#E3F1EA',
  danger: '#C0392B',
  dangerSoft: '#FBEAEA',
};

// Each macro has a strong colour (bars), a soft colour (pill background) and a dark colour (pill text).
export const macro = {
  kcal: { bar: '#6B7280', bg: '#EFEDE6', fg: '#3F463F' },
  protein: { bar: '#E0565B', bg: '#FCE8E8', fg: '#A8323A' },
  carbs: { bar: '#E9A23B', bg: '#FDF1DC', fg: '#8A5A0F' },
  fat: { bar: '#4A8FD6', bg: '#E3EEFA', fg: '#245C9A' },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const type = {
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, color: colors.text },
  small: { fontSize: 13, color: colors.muted },
};
```

## 2. Create `src/components/ui.js` with exactly this code

Create the `src/components` folder first if it doesn't exist.

```js
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, macro, radius, spacing } from '../theme';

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
```

## 3. Give the header and tab bar the new look in `App.js`

Replace the whole of `App.js` with exactly this code. It keeps the same five tabs, in the same order, with the same emoji.

```js
import React from 'react';
import { Text } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import WeekScreen from './src/screens/WeekScreen';
import FoodsScreen from './src/screens/FoodsScreen';
import RecipesScreen from './src/screens/RecipesScreen';
import ShoppingScreen from './src/screens/ShoppingScreen';
import CoachScreen from './src/screens/CoachScreen';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator();

// The page background and colours every screen gets.
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.card,
    text: colors.text,
    border: colors.border,
  },
};

// Emoji tab icons, same idea as Championes.
const icon = (emoji) => {
  const TabIcon = ({ focused }) => <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  return TabIcon;
};

export default function App() {
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTitleAlign: 'left',
          headerTitleStyle: { fontSize: 26, fontWeight: '700', color: colors.text },
        }}
      >
        <Tab.Screen name="This week" component={WeekScreen} options={{ tabBarIcon: icon('📊') }} />
        <Tab.Screen name="My foods" component={FoodsScreen} options={{ tabBarIcon: icon('🥦') }} />
        <Tab.Screen name="Recipes" component={RecipesScreen} options={{ tabBarIcon: icon('🍳') }} />
        <Tab.Screen name="Shopping" component={ShoppingScreen} options={{ tabBarIcon: icon('🛒') }} />
        <Tab.Screen name="Coach" component={CoachScreen} options={{ tabBarIcon: icon('💬') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
```

## 4. Let the new background show on every screen

In each of these four files, find the `page` style near the bottom and delete only `, backgroundColor: '#fff'` from it. Change nothing else in these files.

- `src/screens/WeekScreen.js`
- `src/screens/FoodsScreen.js`
- `src/screens/RecipesScreen.js`
- `src/screens/ShoppingScreen.js`

For example, in `RecipesScreen.js`:

```js
  page: { flex: 1, padding: 16, backgroundColor: '#fff' },
```

becomes

```js
  page: { flex: 1, padding: 16 },
```

## 5. Check it

Claire runs these in the Mac **Terminal** app (not the VS Code terminal), from the project folder:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors. `npm test` should say all tests passed.

Then start the app:

```bash
npx expo start -c
```

On the phone, close Expo Go fully, open it again and scan the QR code. What Claire should see: a warm off-white background, bigger left-aligned screen titles with no grey line under them, and green tab names. The buttons still look old: that changes in step 16.

If the phone shows an old version or won't connect, press Ctrl+C in Terminal, run `npx kill-port 8081`, then `npx expo start -c` again and rescan.

## 6. Commit

```bash
git add App.js src/theme.js src/components/ui.js src/screens steps/15-look-and-feel-basics.md
git commit -m "Add theme and shared UI pieces"
git push
```

Tell Claire: "The new colours and building blocks are in. Next, step 16 gives the Recipes screen its makeover."
