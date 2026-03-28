import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Activity, Plus, Check, Trash2, ShoppingBag, Edit3 } from 'lucide-react-native';
import { api } from '../../src/utils/api';
import { theme } from '../../src/constants/theme';

const ACTION_ICONS: Record<string, any> = {
  added: { Icon: Plus, color: theme.colors.primary },
  edited: { Icon: Edit3, color: theme.colors.onSurfaceVariant },
  finished: { Icon: Check, color: theme.colors.status.finished },
  discarded: { Icon: Trash2, color: theme.colors.status.discarded },
  deleted: { Icon: Trash2, color: theme.colors.status.expired },
  shopping_list_add: { Icon: ShoppingBag, color: theme.colors.primary },
  shopping_list_check: { Icon: Check, color: theme.colors.primary },
};

const ACTION_LABELS: Record<string, string> = {
  added: 'added',
  edited: 'edited',
  finished: 'marked as finished',
  discarded: 'discarded',
  deleted: 'deleted',
  shopping_list_add: 'added to shopping list',
  shopping_list_check: 'checked off',
};

export default function LogsScreen() {
  const [logs, setLogs] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const data = await api.getLogs(100);
      setLogs(data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { loadLogs(); }, [loadLogs]);
  const onRefresh = async () => { setRefreshing(true); await loadLogs(); setRefreshing(false); };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return d.toLocaleDateString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Activity size={28} color={theme.colors.primary} />
        <Text style={styles.title}>Activity Log</Text>
        <Text style={styles.subtitle}>Household activity history</Text>
      </View>
      <FlatList
        data={logs}
        keyExtractor={(item, i) => item.log_id || String(i)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Activity size={48} color={theme.colors.surfaceVariant} />
            <Text style={styles.emptyText}>No activity yet</Text>
          </View>
        }
        renderItem={({ item }) => {
          const actionInfo = ACTION_ICONS[item.action] || { Icon: Activity, color: theme.colors.onSurfaceVariant };
          const IconComp = actionInfo.Icon;
          return (
            <View testID={`log-${item.log_id}`} style={styles.logItem}>
              <View style={[styles.iconCircle, { backgroundColor: actionInfo.color + '15' }]}>
                <IconComp size={16} color={actionInfo.color} />
              </View>
              <View style={styles.logContent}>
                <Text style={styles.logText}>
                  <Text style={styles.logUser}>{item.user_name}</Text>
                  {' '}{ACTION_LABELS[item.action] || item.action}{' '}
                  <Text style={styles.logItemName}>{item.item_name}</Text>
                </Text>
                <Text style={styles.logTime}>{formatTime(item.created_at)}</Text>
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
  logItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  iconCircle: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  logContent: { flex: 1 },
  logText: { ...theme.typography.bodyMedium, color: theme.colors.onSurface },
  logUser: { fontWeight: '600' },
  logItemName: { fontWeight: '600', color: theme.colors.primary },
  logTime: { ...theme.typography.labelSmall, color: theme.colors.outline, marginTop: 2 },
  empty: { padding: 48, alignItems: 'center', gap: 12, marginTop: 60 },
  emptyText: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant },
});
