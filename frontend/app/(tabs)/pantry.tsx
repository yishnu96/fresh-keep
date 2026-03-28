import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Chip, Searchbar } from 'react-native-paper';
import { Plus, Trash2, Check, ShoppingBag, Star } from 'lucide-react-native';
import { api } from '../../src/utils/api';
import { theme, STATUS_COLORS, STATUS_LABELS, CATEGORIES } from '../../src/constants/theme';

export default function PantryScreen() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [filteredItems, setFilteredItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showFinished, setShowFinished] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const data = await api.getPantry(selectedCategory || undefined);
      setItems(data);
    } catch (e) { console.error(e); }
  }, [selectedCategory]);

  useEffect(() => { loadItems(); }, [loadItems]);

  useEffect(() => {
    let filtered = items;
    if (search) {
      filtered = filtered.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));
    }
    if (!showFinished) {
      filtered = filtered.filter(i => !['finished', 'discarded'].includes(i.status));
    }
    setFilteredItems(filtered);
  }, [items, search, showFinished]);

  const onRefresh = async () => { setRefreshing(true); await loadItems(); setRefreshing(false); };

  const handleFinish = async (item: any) => {
    try {
      const result = await api.finishItem(item.item_id);
      if (!result.is_essential) {
        Alert.alert('Item Finished', `Add ${item.name} to shopping list?`, [
          { text: 'No', style: 'cancel' },
          { text: 'Yes', onPress: () => api.addToShopping(item.item_id) },
        ]);
      }
      loadItems();
    } catch (e) { console.error(e); }
  };

  const handleDiscard = async (item: any) => {
    Alert.alert('Discard Item', `Are you sure you want to discard ${item.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: async () => { await api.discardItem(item.item_id); loadItems(); } },
    ]);
  };

  const renderItem = ({ item }: { item: any }) => {
    const statusColor = STATUS_COLORS[item.status] || theme.colors.primary;
    return (
      <View testID={`pantry-item-${item.item_id}`} style={styles.itemCard}>
        <View style={[styles.statusStrip, { backgroundColor: statusColor }]} />
        <View style={styles.itemContent}>
          <View style={styles.itemHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.itemName}>{item.name}</Text>
                {item.is_essential && <Star size={14} color={theme.colors.primary} fill={theme.colors.primary} />}
              </View>
              <Text style={styles.itemMeta}>{item.quantity} {item.unit} · {item.category}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>{STATUS_LABELS[item.status] || item.status}</Text>
            </View>
          </View>
          {item.expiry_date && (
            <Text style={styles.expiryText}>Expires: {new Date(item.expiry_date).toLocaleDateString()}</Text>
          )}
          <Text style={styles.addedBy}>Added by {item.added_by_name} · {new Date(item.created_at).toLocaleDateString()}</Text>
          {!['finished', 'discarded'].includes(item.status) && (
            <View style={styles.actions}>
              <TouchableOpacity testID={`finish-${item.item_id}`} style={styles.actionBtn} onPress={() => handleFinish(item)}>
                <Check size={16} color={theme.colors.status.finished} />
                <Text style={styles.actionText}>Finish</Text>
              </TouchableOpacity>
              <TouchableOpacity testID={`discard-${item.item_id}`} style={styles.actionBtn} onPress={() => handleDiscard(item)}>
                <Trash2 size={16} color={theme.colors.status.expired} />
                <Text style={[styles.actionText, { color: theme.colors.status.expired }]}>Discard</Text>
              </TouchableOpacity>
              <TouchableOpacity testID={`to-shopping-${item.item_id}`} style={styles.actionBtn} onPress={() => { api.addToShopping(item.item_id); Alert.alert('Added to shopping list'); }}>
                <ShoppingBag size={16} color={theme.colors.primary} />
                <Text style={[styles.actionText, { color: theme.colors.primary }]}>Buy Again</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pantry</Text>
        <Text style={styles.subtitle}>{filteredItems.length} items</Text>
      </View>
      <View style={styles.searchRow}>
        <Searchbar testID="pantry-search" placeholder="Search items..." value={search} onChangeText={setSearch} style={styles.searchbar} inputStyle={styles.searchInput} />
      </View>
      <View style={styles.filters}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={['All', ...CATEGORIES]}
          keyExtractor={i => i}
          contentContainerStyle={styles.chipList}
          renderItem={({ item: cat }) => (
            <Chip
              testID={`filter-${cat}`}
              selected={cat === 'All' ? !selectedCategory : selectedCategory === cat}
              onPress={() => setSelectedCategory(cat === 'All' ? null : cat)}
              style={[styles.chip, (cat === 'All' ? !selectedCategory : selectedCategory === cat) && styles.chipSelected]}
              textStyle={(cat === 'All' ? !selectedCategory : selectedCategory === cat) ? styles.chipTextSelected : styles.chipText}
            >
              {cat}
            </Chip>
          )}
        />
      </View>
      <TouchableOpacity testID="toggle-finished" style={styles.toggleFinished} onPress={() => setShowFinished(!showFinished)}>
        <Text style={styles.toggleText}>{showFinished ? 'Hide' : 'Show'} finished/discarded</Text>
      </TouchableOpacity>
      <FlatList
        data={filteredItems}
        keyExtractor={i => i.item_id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyText}>No items in pantry. Add some!</Text></View>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { paddingHorizontal: 24, paddingTop: 8 },
  title: { ...theme.typography.headlineMedium, color: theme.colors.onBackground },
  subtitle: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  searchRow: { paddingHorizontal: 24, paddingTop: 16 },
  searchbar: { backgroundColor: theme.colors.surface, borderRadius: theme.radii.lg, elevation: 0 },
  searchInput: { fontSize: 14 },
  filters: { paddingTop: 12 },
  chipList: { paddingHorizontal: 24, gap: 8 },
  chip: { backgroundColor: theme.colors.surface },
  chipSelected: { backgroundColor: theme.colors.primaryContainer },
  chipText: { color: theme.colors.onSurfaceVariant },
  chipTextSelected: { color: theme.colors.onPrimaryContainer },
  toggleFinished: { paddingHorizontal: 24, paddingVertical: 8 },
  toggleText: { ...theme.typography.labelLarge, color: theme.colors.primary, textTransform: 'none' },
  list: { paddingHorizontal: 24, paddingBottom: 100 },
  itemCard: { flexDirection: 'row', backgroundColor: theme.colors.surface, borderRadius: theme.radii.lg, marginBottom: 12, overflow: 'hidden' },
  statusStrip: { width: 6 },
  itemContent: { flex: 1, padding: 16 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemName: { ...theme.typography.titleMedium, color: theme.colors.onSurface },
  itemMeta: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: theme.radii.full },
  statusText: { ...theme.typography.labelSmall, fontWeight: '600' },
  expiryText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, marginTop: 8 },
  addedBy: { ...theme.typography.labelSmall, color: theme.colors.outline, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.surfaceVariant },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { ...theme.typography.labelSmall, color: theme.colors.onSurfaceVariant },
  empty: { padding: 48, alignItems: 'center' },
  emptyText: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant },
});
