import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Button, RadioButton, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';
import { api } from '../src/utils/api';
import { theme } from '../src/constants/theme';

const ONBOARDING_IMAGES = [
  'https://static.prod-images.emergentagent.com/jobs/388da4fe-5250-493a-adf4-91997cce32f4/images/1337e59b4a8bc81a7cc8128fa46c9f044e1b633512bc87b6102d2ee1b36a49e6.png',
  'https://static.prod-images.emergentagent.com/jobs/388da4fe-5250-493a-adf4-91997cce32f4/images/7398d0e3e64746e43e14b13bab14aa5d90192de537693b8c46425f0b75a2b2c0.png',
  'https://static.prod-images.emergentagent.com/jobs/388da4fe-5250-493a-adf4-91997cce32f4/images/79d3f5883d8acc509aeddb7604fa5b656843f982c98353db5ccfa0b2e721e58e.png',
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [dietary, setDietary] = useState('veg');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('India');
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');
  const [storage, setStorage] = useState('fridge');
  const [loading, setLoading] = useState(false);
  const [householdAction, setHouseholdAction] = useState<'create' | 'join'>('create');
  const [inviteCode, setInviteCode] = useState('');
  const router = useRouter();
  const { refreshUser } = useAuth();

  const handleComplete = async () => {
    setLoading(true);
    try {
      await api.completeOnboarding({
        dietary_preference: dietary,
        location_city: city || 'Mumbai',
        location_country: country,
        adults_count: parseInt(adults) || 2,
        children_count: parseInt(children) || 0,
        children_ages: [],
        veggie_storage: storage,
      });
      await refreshUser();
      router.replace('/(tabs)/home');
    } catch (e) {
      console.error(e);
    } finally { setLoading(false); }
  };

  const steps = [
    // Welcome
    <View key="welcome" style={styles.stepContainer}>
      <Image source={{ uri: ONBOARDING_IMAGES[0] }} style={styles.onboardImage} />
      <Text style={styles.stepTitle}>Welcome to FreshKeep</Text>
      <Text style={styles.stepDesc}>Track your pantry, reduce food waste, and never forget groceries again.</Text>
    </View>,
    // Dietary
    <View key="dietary" style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Dietary Preference</Text>
      <Text style={styles.stepDesc}>This helps us customize your experience</Text>
      <View style={styles.radioGroup}>
        <TouchableOpacity testID="dietary-veg" style={[styles.radioOption, dietary === 'veg' && styles.radioSelected]} onPress={() => setDietary('veg')}>
          <Text style={styles.radioEmoji}>🥬</Text>
          <Text style={[styles.radioLabel, dietary === 'veg' && styles.radioLabelSelected]}>Vegetarian</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="dietary-nonveg" style={[styles.radioOption, dietary === 'non-veg' && styles.radioSelected]} onPress={() => setDietary('non-veg')}>
          <Text style={styles.radioEmoji}>🍗</Text>
          <Text style={[styles.radioLabel, dietary === 'non-veg' && styles.radioLabelSelected]}>Non-Vegetarian</Text>
        </TouchableOpacity>
      </View>
    </View>,
    // Location
    <View key="location" style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Your Location</Text>
      <Text style={styles.stepDesc}>Helps estimate shelf life for your climate</Text>
      <TextInput testID="onboard-city" label="City" value={city} onChangeText={setCity} mode="outlined" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
      <TextInput testID="onboard-country" label="Country" value={country} onChangeText={setCountry} mode="outlined" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
    </View>,
    // Household
    <View key="household" style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Household Size</Text>
      <Text style={styles.stepDesc}>How many people in your home?</Text>
      <TextInput testID="onboard-adults" label="Adults" value={adults} onChangeText={setAdults} mode="outlined" keyboardType="numeric" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
      <TextInput testID="onboard-children" label="Children" value={children} onChangeText={setChildren} mode="outlined" keyboardType="numeric" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
    </View>,
    // Storage
    <View key="storage" style={styles.stepContainer}>
      <Image source={{ uri: ONBOARDING_IMAGES[2] }} style={styles.onboardImage} />
      <Text style={styles.stepTitle}>Storage Preference</Text>
      <Text style={styles.stepDesc}>Do you store vegetables and fruits in the fridge?</Text>
      <View style={styles.radioGroup}>
        <TouchableOpacity testID="storage-fridge" style={[styles.radioOption, storage === 'fridge' && styles.radioSelected]} onPress={() => setStorage('fridge')}>
          <Text style={styles.radioEmoji}>❄️</Text>
          <Text style={[styles.radioLabel, storage === 'fridge' && styles.radioLabelSelected]}>Yes, in fridge</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="storage-outside" style={[styles.radioOption, storage === 'outside' && styles.radioSelected]} onPress={() => setStorage('outside')}>
          <Text style={styles.radioEmoji}>🏠</Text>
          <Text style={[styles.radioLabel, storage === 'outside' && styles.radioLabelSelected]}>No, outside</Text>
        </TouchableOpacity>
      </View>
    </View>,
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.progress}>
          {steps.map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
          ))}
        </View>
        {steps[step]}
      </ScrollView>
      <View style={styles.footer}>
        {step > 0 && (
          <Button testID="onboard-back" mode="text" onPress={() => setStep(s => s - 1)} textColor={theme.colors.onSurfaceVariant}>Back</Button>
        )}
        <View style={{ flex: 1 }} />
        {step < steps.length - 1 ? (
          <Button testID="onboard-next" mode="contained" onPress={() => setStep(s => s + 1)} style={styles.nextButton} labelStyle={{ fontWeight: '600' }}>Next</Button>
        ) : (
          <Button testID="onboard-done" mode="contained" onPress={handleComplete} loading={loading} style={styles.nextButton} labelStyle={{ fontWeight: '600' }}>Get Started</Button>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flexGrow: 1, paddingHorizontal: 24 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 24 },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.surfaceVariant },
  progressDotActive: { backgroundColor: theme.colors.primary, width: 24 },
  stepContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 24 },
  onboardImage: { width: 240, height: 240, borderRadius: 24, marginBottom: 32 },
  stepTitle: { ...theme.typography.headlineMedium, color: theme.colors.onBackground, textAlign: 'center', marginBottom: 8 },
  stepDesc: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant, textAlign: 'center', marginBottom: 32 },
  radioGroup: { gap: 12, width: '100%' },
  radioOption: {
    flexDirection: 'row', alignItems: 'center', padding: 20,
    borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface,
    borderWidth: 2, borderColor: 'transparent',
  },
  radioSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryContainer },
  radioEmoji: { fontSize: 32, marginRight: 16 },
  radioLabel: { ...theme.typography.titleMedium, color: theme.colors.onSurface },
  radioLabelSelected: { color: theme.colors.onPrimaryContainer },
  input: { width: '100%', marginBottom: 12, backgroundColor: theme.colors.background },
  footer: { flexDirection: 'row', padding: 24, paddingBottom: 32, alignItems: 'center' },
  nextButton: { borderRadius: theme.radii.md, backgroundColor: theme.colors.primary },
});
