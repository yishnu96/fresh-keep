import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { theme } from '../src/constants/theme';

export default function GoogleAuthScreen() {
  const { url } = useLocalSearchParams<{ url: string }>();
  const router = useRouter();
  const { loginWithGoogle } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    // For web, open in same window
    if (url && typeof window !== 'undefined') {
      window.location.href = url;
    }
  }, [url]);

  // Handle callback with session_id in hash
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash && hash.includes('session_id=') && !processed.current) {
      processed.current = true;
      const sessionId = hash.split('session_id=')[1]?.split('&')[0];
      if (sessionId) {
        loginWithGoogle(sessionId).then(() => {
          router.replace('/(tabs)/home');
        }).catch(() => {
          router.replace('/(auth)/login');
        });
      }
    }
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.text}>Connecting to Google...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  text: { marginTop: 16, ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant },
});
