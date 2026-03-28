import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TextInput, Button, Checkbox } from 'react-native-paper';
import { ShoppingBag, Plus, Trash2 } from 'lucide-react-native';
import { api } from '../../src/utils/api';
import { theme } from '../../src/constants/theme';

export default function ShoppingScreen() {
  const [items, setItems] = useState<any[]>([]);
  const [newItem, setNewItem] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const data = await api.getShoppingList();
      setItems(data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);
  const onRefresh = async () => { setRefreshing(true); await loadItems(); setRefreshing(false); };

  const handleAdd = async () => {
    if (!newItem.trim()) return;
    await api.addShoppingItem({ name: newItem.trim(), quantity: 1, unit: 'pieces', category: 'Other' });
    setNewItem('');
    loadItems();
  };

  const handleToggle = async (item: any) => {
    await api.updateShoppingItem(item.shop_id, { is_checked: !item.is_checked });
    loadItems();
  };

  const handleDelete = async (item: any) => {
    await api.deleteShoppingItem(item.shop_id);
    loadItems();
  };

  const unchecked = items.filter(i => !i.is_checked);
  const checked = items.filter(i => i.is_checked);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <ShoppingBag size={28} color={theme.colors.primary} />
          <Text style={styles.title}>Shopping List</Text>
          <Text style={styles.subtitle}>{unchecked.length} items to buy</Text>
        </View>

        <View style={styles.addRow}>
          <TextInput
            testID="shopping-add-input"
            placeholder="Add item..."
            value={newItem}
            onChangeText={setNewItem}
            mode="outlined"
            style={styles.addInput}
            outlineColor={theme.colors.outline}
            activeOutlineColor={theme.colors.primary}
            onSubmitEditing={handleAdd}
            dense
          />
          <TouchableOpacity testID="shopping-add-button" style={styles.addBtn} onPress={handleAdd}>
            <Plus size={24} color={theme.colors.onPrimary} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={[...unchecked, ...checked]}
          keyExtractor={i => i.shop_id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ShoppingBag size={48} color={theme.colors.surfaceVariant} />
              <Text style={styles.emptyText}>Shopping list is empty</Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <View key={item.shop_id}>
              {index === unchecked.length && checked.length > 0 && (
                <Text style={styles.sectionLabel}>Checked Off ({checked.length})</Text>
              )}
              <View testID={`shopping-item-${item.shop_id}`} style={[styles.itemRow, item.is_checked && styles.itemChecked]}>
                <Checkbox
                  testID={`shopping-check-${item.shop_id}`}
                  status={item.is_checked ? 'checked' : 'unchecked'}
                  onPress={() => handleToggle(item)}
                  color={theme.colors.primary}
                />
                <View style={styles.itemContent}>
                  <Text style={[styles.itemName, item.is_checked && styles.itemNameChecked]}>{item.name}</Text>
                  <Text style={styles.itemMeta}>{item.quantity} {item.unit} · {item.source === 'auto_essential' ? 'Auto-added' : 'Manual'}</Text>
                </View>
                <TouchableOpacity testID={`shopping-delete-${item.shop_id}`} onPress={() => handleDelete(item)}>
                  <Trash2 size={18} color={theme.colors.outline} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8 },
  title: { ...theme.typography.headlineMedium, color: theme.colors.onBackground, marginTop: 8 },
  subtitle: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  addRow: { flexDirection: 'row', paddingHorizontal: 24, gap: 12, paddingBottom: 16, alignItems: 'center' },
  addInput: { flex: 1, backgroundColor: theme.colors.background, height: 44 },
  addBtn: { width: 48, height: 48, borderRadius: theme.radii.md, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  list: { paddingHorizontal: 24, paddingBottom: 100 },
  itemRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radii.md, padding: 12, marginBottom: 8 },
  itemChecked: { opacity: 0.5 },
  itemContent: { flex: 1, marginLeft: 4 },
  itemName: { ...theme.typography.bodyLarge, color: theme.colors.onSurface },
  itemNameChecked: { textDecorationLine: 'line-through', color: theme.colors.onSurfaceVariant },
  itemMeta: { ...theme.typography.labelSmall, color: theme.colors.outline },
  sectionLabel: { ...theme.typography.labelLarge, color: theme.colors.onSurfaceVariant, marginTop: 16, marginBottom: 8, textTransform: 'none' },
  empty: { padding: 48, alignItems: 'center', gap: 12, marginTop: 60 },
  emptyText: { ...theme.typography.bodyLarge, color: theme.colors.onSurfaceVariant },
});
