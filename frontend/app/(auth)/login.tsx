import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Image } from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { theme } from '../../src/constants/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) { setError('Please fill all fields'); return; }
    setLoading(true);
    setError('');
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setError(e.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = `${BACKEND_URL}/google-callback`;
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    router.push(`/google-auth?url=${encodeURIComponent(authUrl)}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Text style={styles.logoIcon}>🥬</Text>
            </View>
            <Text style={styles.title}>FreshKeep</Text>
            <Text style={styles.subtitle}>Never waste food again</Text>
          </View>

          <View style={styles.form}>
            {error ? <Text style={styles.error} testID="login-error">{error}</Text> : null}
            <TextInput
              testID="login-email-input"
              label="Email"
              value={email}
              onChangeText={setEmail}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              outlineColor={theme.colors.outline}
              activeOutlineColor={theme.colors.primary}
              style={styles.input}
            />
            <TextInput
              testID="login-password-input"
              label="Password"
              value={password}
              onChangeText={setPassword}
              mode="outlined"
              secureTextEntry={!showPassword}
              outlineColor={theme.colors.outline}
              activeOutlineColor={theme.colors.primary}
              style={styles.input}
              right={<TextInput.Icon icon={showPassword ? 'eye-off' : 'eye'} onPress={() => setShowPassword(!showPassword)} />}
            />
            <Button
              testID="login-submit-button"
              mode="contained"
              onPress={handleLogin}
              loading={loading}
              disabled={loading}
              style={styles.button}
              contentStyle={styles.buttonContent}
              labelStyle={styles.buttonLabel}
            >
              Sign In
            </Button>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <Button
              testID="google-login-button"
              mode="outlined"
              onPress={handleGoogleLogin}
              style={styles.googleButton}
              contentStyle={styles.buttonContent}
              icon="google"
            >
              Continue with Google
            </Button>
          </View>

          <TouchableOpacity testID="go-to-register" onPress={() => router.push('/(auth)/register')} style={styles.switchAuth}>
            <Text style={styles.switchText}>Don't have an account? <Text style={styles.switchLink}>Sign Up</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  logoContainer: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: theme.colors.primaryContainer,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  logoIcon: { fontSize: 40 },
  title: { ...theme.typography.headlineMedium, color: theme.colors.onBackground },
  subtitle: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant, marginTop: 4 },
  form: { gap: 12 },
  input: { backgroundColor: theme.colors.background },
  button: { borderRadius: theme.radii.md, marginTop: 8, backgroundColor: theme.colors.primary },
  buttonContent: { height: 52 },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
  googleButton: { borderRadius: theme.radii.md, borderColor: theme.colors.outline },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: theme.colors.surfaceVariant },
  dividerText: { marginHorizontal: 16, color: theme.colors.onSurfaceVariant, ...theme.typography.bodyMedium },
  error: { color: theme.colors.error, textAlign: 'center', ...theme.typography.bodyMedium, marginBottom: 8 },
  switchAuth: { alignItems: 'center', marginTop: 24, paddingBottom: 32 },
  switchText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  switchLink: { color: theme.colors.primary, fontWeight: '600' },
});
