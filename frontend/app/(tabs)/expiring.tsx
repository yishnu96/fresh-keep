import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, Check, Trash2, Clock } from 'lucide-react-native';
import { api } from '../../src/utils/api';
import { theme, STATUS_COLORS } from '../../src/constants/theme';

export default function ExpiringScreen() {
  const [items, setItems] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const all = await api.getPantry();
      const expiring = all.filter((i: any) => ['expiring_soon', 'expired'].includes(i.status));
      setItems(expiring);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);
  const onRefresh = async () => { setRefreshing(true); await loadItems(); setRefreshing(false); };

  const handleFinish = async (item: any) => {
    await api.finishItem(item.item_id);
    loadItems();
  };

  const handleDiscard = async (item: any) => {
    Alert.alert('Discard', `Throw away ${item.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: async () => { await api.discardItem(item.item_id); loadItems(); } },
    ]);
  };

  const getDaysLeft = (expiryDate: string) => {
    const diff = new Date(expiryDate).getTime() - Date.now();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days < 0) return `${Math.abs(days)} days overdue`;
    if (days === 0) return 'Expires today';
    return `${days} day${days > 1 ? 's' : ''} left`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <AlertTriangle size={28} color={theme.colors.status.expiring_soon} />
        <Text style={styles.title}>Expiring Soon</Text>
        <Text style={styles.subtitle}>{items.length} items need attention</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={i => i.item_id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Check size={48} color={theme.colors.primary} />
            <Text style={styles.emptyTitle}>All Fresh!</Text>
            <Text style={styles.emptyText}>No items expiring soon</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isExpired = item.status === 'expired';
          const statusColor = isExpired ? theme.colors.status.expired : theme.colors.status.expiring_soon;
          return (
            <View testID={`expiring-item-${item.item_id}`} style={[styles.card, { borderLeftColor: statusColor }]}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemMeta}>{item.quantity} {item.unit} · {item.category}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: statusColor + '20' }]}>
                  <Clock size={12} color={statusColor} />
                  <Text style={[styles.badgeText, { color: statusColor }]}>
                    {item.expiry_date ? getDaysLeft(item.expiry_date) : 'No expiry set'}
                  </Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity testID={`exp-finish-${item.item_id}`} style={[styles.actionBtn, { backgroundColor: theme.colors.primaryContainer }]} onPress={() => handleFinish(item)}>
                  <Check size={16} color={theme.colors.onPrimaryContainer} />
                  <Text style={[styles.actionLabel, { color: theme.colors.onPrimaryContainer }]}>Used It</Text>
                </TouchableOpacity>
                <TouchableOpacity testID={`exp-discard-${item.item_id}`} style={[styles.actionBtn, { backgroundColor: theme.colors.errorContainer }]} onPress={() => handleDiscard(item)}>
                  <Trash2 size={16} color={theme.colors.error} />
                  <Text style={[styles.actionLabel, { color: theme.colors.error }]}>Discard</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  title: { ...theme.typography.headlineMedium, color: theme.colors.onBackground, marginTop: 8 },
  subtitle: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  list: { paddingHorizontal: 24, paddingBottom: 100 },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radii.lg, padding: 16, marginBottom: 12, borderLeftWidth: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  itemName: { ...theme.typography.titleMedium, color: theme.colors.onSurface },
  itemMeta: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, marginTop: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: theme.radii.full },
  badgeText: { ...theme.typography.labelSmall, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: theme.radii.md },
  actionLabel: { ...theme.typography.labelLarge, textTransform: 'none' },
  empty: { padding: 48, alignItems: 'center', gap: 12, marginTop: 60 },
  emptyTitle: { ...theme.typography.titleLarge, color: theme.colors.primary },
  emptyText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
});
