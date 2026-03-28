import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { theme } from '../src/constants/theme';

export default function GoogleCallbackScreen() {
  const router = useRouter();
  const { loginWithGoogle } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (processed.current) return;
    const hash = window.location.hash;
    if (hash && hash.includes('session_id=')) {
      processed.current = true;
      const sessionId = hash.split('session_id=')[1]?.split('&')[0];
      if (sessionId) {
        loginWithGoogle(sessionId).then((data: any) => {
          // Check if user needs onboarding
          router.replace('/');
        }).catch(() => {
          router.replace('/(auth)/login');
        });
      }
    } else {
      router.replace('/(auth)/login');
    }
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.text}>Signing you in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  text: { marginTop: 16, ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant },
});
