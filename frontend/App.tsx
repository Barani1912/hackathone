import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { enableScreens } from 'react-native-screens';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ConsultationScreen } from './src/screens/ConsultationScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { SplashIntro } from './src/components/SplashIntro';
import { Colors } from './src/constants/colors';

// Ensure react-native-screens is enabled for native stack navigation on Android
enableScreens(true);

// Keep native splash screen visible until React tree & fonts are ready to eliminate launch blink
SplashScreen.preventAutoHideAsync().catch(() => {});

export type RootStackParamList = {
  Consultation: undefined;
  Summary: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Unhandled App Error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMsg}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={this.handleReset}>
            <Text style={styles.retryBtnText}>Reload App</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  // Preload vector icon fonts silently while SplashIntro holds on screen
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
  });

  const isAppReady = Boolean(fontsLoaded || fontError);

  useEffect(() => {
    if (isAppReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isAppReady]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <SafeAreaProvider>
          {isAppReady && (
            <NavigationContainer>
              <StatusBar style="dark" />
              <Stack.Navigator
                initialRouteName="Consultation"
                screenOptions={{
                  headerStyle: { backgroundColor: Colors.bgCard },
                  headerTintColor: Colors.textPrimary,
                  headerTitleStyle: { fontWeight: '700' },
                  contentStyle: { backgroundColor: Colors.bg },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen
                  name="Consultation"
                  component={ConsultationScreen}
                  options={{ title: 'Nalampesu', headerShown: false }}
                />
                <Stack.Screen
                  name="Summary"
                  component={SummaryScreen}
                  options={{ title: 'Clinical Summary', headerShown: false }}
                />
              </Stack.Navigator>
            </NavigationContainer>
          )}
          {showSplash && (
            <SplashIntro
              ready={isAppReady}
              onFinish={() => setShowSplash(false)}
            />
          )}
        </SafeAreaProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  errorMsg: {
    fontSize: 13,
    color: Colors.danger,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  retryBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
