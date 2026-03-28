import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { theme } from '../../src/constants/theme';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const { register } = useAuth();

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) { setError('Please fill all fields'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true); setError('');
    try {
      await register(name.trim(), email.trim(), password);
      router.replace('/onboarding');
    } catch (e: any) {
      setError(e.message || 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Text style={styles.logoIcon}>🥬</Text>
            </View>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join FreshKeep to manage your pantry</Text>
          </View>
          <View style={styles.form}>
            {error ? <Text style={styles.error} testID="register-error">{error}</Text> : null}
            <TextInput testID="register-name-input" label="Full Name" value={name} onChangeText={setName} mode="outlined" outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} style={styles.input} />
            <TextInput testID="register-email-input" label="Email" value={email} onChangeText={setEmail} mode="outlined" keyboardType="email-address" autoCapitalize="none" outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} style={styles.input} />
            <TextInput testID="register-password-input" label="Password" value={password} onChangeText={setPassword} mode="outlined" secureTextEntry outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} style={styles.input} />
            <Button testID="register-submit-button" mode="contained" onPress={handleRegister} loading={loading} disabled={loading} style={styles.button} contentStyle={styles.buttonContent} labelStyle={styles.buttonLabel}>Create Account</Button>
          </View>
          <TouchableOpacity testID="go-to-login" onPress={() => router.push('/(auth)/login')} style={styles.switchAuth}>
            <Text style={styles.switchText}>Already have an account? <Text style={styles.switchLink}>Sign In</Text></Text>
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
  logoContainer: { width: 80, height: 80, borderRadius: 24, backgroundColor: theme.colors.primaryContainer, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  logoIcon: { fontSize: 40 },
  title: { ...theme.typography.headlineMedium, color: theme.colors.onBackground },
  subtitle: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant, marginTop: 4, textAlign: 'center' },
  form: { gap: 12 },
  input: { backgroundColor: theme.colors.background },
  button: { borderRadius: theme.radii.md, marginTop: 8, backgroundColor: theme.colors.primary },
  buttonContent: { height: 52 },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
  error: { color: theme.colors.error, textAlign: 'center', ...theme.typography.bodyMedium, marginBottom: 8 },
  switchAuth: { alignItems: 'center', marginTop: 24, paddingBottom: 32 },
  switchText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  switchLink: { color: theme.colors.primary, fontWeight: '600' },
});
