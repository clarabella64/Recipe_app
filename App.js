// The app's root: five bottom tabs (This week, My foods, Recipes, Shopping, Coach) in the app's own colours.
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

// Makes a tab-bar icon from an emoji: full strength on the open tab, faded on the others.
const icon = (emoji) => {
  const TabIcon = ({ focused }) => <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  return TabIcon;
};

// The navigation container and tab bar. Each tab's name is also its screen title.
export default function App() {
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          tabBarAllowFontScaling: false, // keeps "This week" from being cut off when the phone's text size is large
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
