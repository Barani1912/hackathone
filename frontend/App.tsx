import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { QueueScreen } from './src/screens/QueueScreen';
import { ConsultationScreen } from './src/screens/ConsultationScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { Colors } from './src/constants/colors';

export type RootStackParamList = {
  Queue: undefined;
  Consultation: undefined;
  Summary: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Stack.Navigator
          initialRouteName="Queue"
          screenOptions={{
            headerStyle: { backgroundColor: Colors.bgCard },
            headerTintColor: Colors.textPrimary,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: Colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen
            name="Queue"
            component={QueueScreen}
            options={{ title: 'VoiceBridge OPD', headerShown: false }}
          />
          <Stack.Screen
            name="Consultation"
            component={ConsultationScreen}
            options={{ title: 'Active Consultation', headerShown: false }}
          />
          <Stack.Screen
            name="Summary"
            component={SummaryScreen}
            options={{
              title: 'Clinical Summary',
              headerShown: false,
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
