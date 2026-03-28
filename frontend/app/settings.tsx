import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button, TextInput } from 'react-native-paper';
import { ArrowLeft, User, Users, Bell, MapPin, LogOut, ChevronRight } from 'lucide-react-native';
import { useAuth } from '../src/context/AuthContext';
import { api } from '../src/utils/api';
import { theme } from '../src/constants/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const [household, setHousehold] = useState<any>(null);

  useEffect(() => {
    api.getHousehold().then(setHousehold).catch(() => {});
  }, []);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity testID="settings-back" onPress={() => router.back()}>
          <ArrowLeft size={24} color={theme.colors.onBackground} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile</Text>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user?.name?.charAt(0)?.toUpperCase() || 'U'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{user?.name || 'User'}</Text>
              <Text style={styles.profileEmail}>{user?.email || ''}</Text>
              <Text style={styles.profilePref}>
                {user?.dietary_preference === 'veg' ? '🥬 Vegetarian' : '🍗 Non-Vegetarian'}
              </Text>
            </View>
          </View>
        </View>

        {/* Household */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Household</Text>
          <TouchableOpacity testID="household-settings" style={styles.settingRow} onPress={() => router.push('/household')}>
            <Users size={20} color={theme.colors.onSurfaceVariant} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>{household?.name || 'My Home'}</Text>
              <Text style={styles.settingHint}>{household?.member_details?.length || 1} member(s) · Code: {household?.invite_code || 'N/A'}</Text>
            </View>
            <ChevronRight size={20} color={theme.colors.outline} />
          </TouchableOpacity>
        </View>

        {/* Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.settingRow}>
            <MapPin size={20} color={theme.colors.onSurfaceVariant} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Location</Text>
              <Text style={styles.settingHint}>{user?.location_city || 'Not set'}</Text>
            </View>
          </View>
          <View style={styles.settingRow}>
            <Bell size={20} color={theme.colors.onSurfaceVariant} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Notifications</Text>
              <Text style={styles.settingHint}>Daily summary at {household?.notification_time || '9:00 AM'}</Text>
            </View>
          </View>
        </View>

        {/* Logout */}
        <Button testID="logout-button" mode="outlined" onPress={handleLogout} style={styles.logoutBtn} textColor={theme.colors.error} icon="logout">
          Sign Out
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16 },
  title: { ...theme.typography.titleLarge, color: theme.colors.onBackground },
  scroll: { paddingHorizontal: 24, paddingBottom: 40 },
  section: { marginBottom: 32 },
  sectionTitle: { ...theme.typography.labelLarge, color: theme.colors.onSurfaceVariant, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 1 },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radii.lg, padding: 20, gap: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: theme.colors.primaryContainer, justifyContent: 'center', alignItems: 'center' },
  avatarText: { ...theme.typography.headlineMedium, color: theme.colors.onPrimaryContainer },
  profileName: { ...theme.typography.titleMedium, color: theme.colors.onSurface },
  profileEmail: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  profilePref: { ...theme.typography.bodyMedium, marginTop: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: theme.colors.surface, borderRadius: theme.radii.md, padding: 16, marginBottom: 8 },
  settingLabel: { ...theme.typography.bodyLarge, color: theme.colors.onSurface },
  settingHint: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  logoutBtn: { borderColor: theme.colors.error, borderRadius: theme.radii.md, marginTop: 16 },
});
