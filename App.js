import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import WeekScreen from './src/screens/WeekScreen';
import FoodsScreen from './src/screens/FoodsScreen';
import RecipesScreen from './src/screens/RecipesScreen';
import ShoppingScreen from './src/screens/ShoppingScreen';
import CoachScreen from './src/screens/CoachScreen';

const Tab = createBottomTabNavigator();

// Emoji tab icons, same idea as Championes.
const icon = (emoji) => {
  const TabIcon = ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  return TabIcon;
};

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ tabBarActiveTintColor: '#2e7d32' }}>
        <Tab.Screen name="This week" component={WeekScreen} options={{ tabBarIcon: icon('📊') }} />
        <Tab.Screen name="My foods" component={FoodsScreen} options={{ tabBarIcon: icon('🥦') }} />
        <Tab.Screen name="Recipes" component={RecipesScreen} options={{ tabBarIcon: icon('🍳') }} />
        <Tab.Screen name="Shopping" component={ShoppingScreen} options={{ tabBarIcon: icon('🛒') }} />
        <Tab.Screen name="Coach" component={CoachScreen} options={{ tabBarIcon: icon('💬') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
