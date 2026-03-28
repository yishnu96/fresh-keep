import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Settings, Plus, AlertTriangle, ShoppingBag, Package, TrendingDown } from 'lucide-react-native';
import { FAB } from 'react-native-paper';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/utils/api';
import { theme } from '../../src/constants/theme';

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [dashboard, setDashboard] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Redirect to onboarding if not completed
  useEffect(() => {
    if (user && !user.onboarding_complete) {
      router.replace('/onboarding');
    }
  }, [user]);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await api.getDashboard();
      setDashboard(data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const onRefresh = async () => { setRefreshing(true); await loadDashboard(); setRefreshing(false); };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting()}</Text>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
        </View>
        <TouchableOpacity testID="settings-button" onPress={() => router.push('/settings')} style={styles.settingsBtn}>
          <Settings size={24} color={theme.colors.onSurfaceVariant} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {/* Alert Banner */}
        {(dashboard?.expired || 0) > 0 && (
          <TouchableOpacity testID="expired-alert-banner" style={styles.alertBanner} onPress={() => router.push('/(tabs)/expiring')}>
            <AlertTriangle size={20} color="#FFFFFF" />
            <Text style={styles.alertText}>{dashboard.expired} item{dashboard.expired > 1 ? 's' : ''} expired! Tap to review</Text>
          </TouchableOpacity>
        )}

        {/* Bento Grid */}
        <View style={styles.bentoGrid}>
          <TouchableOpacity testID="pantry-card" style={[styles.bentoCard, styles.bentoLarge]} onPress={() => router.push('/(tabs)/pantry')}>
            <Package size={28} color={theme.colors.primary} />
            <Text style={styles.bentoNumber}>{dashboard?.total_items ?? 0}</Text>
            <Text style={styles.bentoLabel}>Items in Pantry</Text>
          </TouchableOpacity>

          <View style={styles.bentoRow}>
            <TouchableOpacity testID="expiring-card" style={[styles.bentoCard, styles.bentoSmall, { backgroundColor: '#FFF3E0' }]} onPress={() => router.push('/(tabs)/expiring')}>
              <AlertTriangle size={24} color={theme.colors.status.expiring_soon} />
              <Text style={[styles.bentoNumber, { color: theme.colors.status.expiring_soon }]}>{dashboard?.expiring_soon ?? 0}</Text>
              <Text style={styles.bentoLabel}>Expiring Soon</Text>
            </TouchableOpacity>

            <TouchableOpacity testID="shopping-card" style={[styles.bentoCard, styles.bentoSmall]} onPress={() => router.push('/(tabs)/shopping')}>
              <ShoppingBag size={24} color={theme.colors.primary} />
              <Text style={styles.bentoNumber}>{dashboard?.shopping_count ?? 0}</Text>
              <Text style={styles.bentoLabel}>To Buy</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {(dashboard?.recent_activity || []).length === 0 ? (
            <View style={styles.emptyActivity}>
              <Text style={styles.emptyText}>No activity yet. Start adding items!</Text>
            </View>
          ) : (
            dashboard.recent_activity.map((log: any, i: number) => (
              <View key={log.log_id || i} style={styles.activityItem}>
                <View style={styles.activityDot} />
                <View style={styles.activityContent}>
                  <Text style={styles.activityAction}>
                    <Text style={styles.activityUser}>{log.user_name}</Text> {log.action} <Text style={styles.activityItemName}>{log.item_name}</Text>
                  </Text>
                  <Text style={styles.activityTime}>{new Date(log.created_at).toLocaleDateString()}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <FAB
        testID="add-item-fab"
        icon="plus"
        style={styles.fab}
        color={theme.colors.onPrimary}
        onPress={() => router.push('/add-item')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  greeting: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  userName: { ...theme.typography.headlineMedium, color: theme.colors.onBackground },
  settingsBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingHorizontal: 24, paddingBottom: 100 },
  alertBanner: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.status.expired, marginBottom: 24, gap: 12,
  },
  alertText: { color: '#FFF', ...theme.typography.bodyMedium, fontWeight: '600', flex: 1 },
  bentoGrid: { gap: 16, marginBottom: 32 },
  bentoCard: {
    borderRadius: theme.radii.lg, padding: 24,
    backgroundColor: theme.colors.primaryContainer,
  },
  bentoLarge: { width: '100%' },
  bentoRow: { flexDirection: 'row', gap: 16 },
  bentoSmall: { flex: 1, backgroundColor: theme.colors.surface },
  bentoNumber: { ...theme.typography.displayLarge, color: theme.colors.onPrimaryContainer, fontSize: 42, lineHeight: 50, marginTop: 8 },
  bentoLabel: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, marginTop: 4 },
  section: { marginBottom: 24 },
  sectionTitle: { ...theme.typography.titleLarge, color: theme.colors.onBackground, marginBottom: 16 },
  emptyActivity: { padding: 32, borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface, alignItems: 'center' },
  emptyText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  activityItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16, gap: 12 },
  activityDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary, marginTop: 6 },
  activityContent: { flex: 1 },
  activityAction: { ...theme.typography.bodyMedium, color: theme.colors.onSurface },
  activityUser: { fontWeight: '600' },
  activityItemName: { fontWeight: '600', color: theme.colors.primary },
  activityTime: { ...theme.typography.labelSmall, color: theme.colors.onSurfaceVariant, marginTop: 2 },
  fab: { position: 'absolute', right: 24, bottom: 100, backgroundColor: theme.colors.primary, borderRadius: 20 },
});
