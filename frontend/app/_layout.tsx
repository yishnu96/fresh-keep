import React from 'react';
import { Stack } from 'expo-router';
import { AuthProvider } from '../src/context/AuthContext';
import { PaperProvider, MD3LightTheme } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';

const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#59C607',
    onPrimary: '#FFFFFF',
    primaryContainer: '#D3FDB9',
    onPrimaryContainer: '#1A4302',
    background: '#FDFDFD',
    onBackground: '#343737',
    surface: '#F4F5F0',
    onSurface: '#343737',
    surfaceVariant: '#E1E5D9',
    onSurfaceVariant: '#42483E',
    outline: '#73796E',
    error: '#F44336',
  },
};

export default function RootLayout() {
  return (
    <PaperProvider theme={paperTheme}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add-item" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="household" />
        </Stack>
      </AuthProvider>
    </PaperProvider>
  );
}
