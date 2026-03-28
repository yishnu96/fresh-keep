import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { TextInput, Button, Switch, SegmentedButtons } from 'react-native-paper';
import { Camera, Mic, Type, X, ChevronDown } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import { api } from '../src/utils/api';
import { theme, CATEGORIES, UNITS, STORAGE_LOCATIONS } from '../src/constants/theme';

type InputMode = 'text' | 'camera' | 'voice';

export default function AddItemScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<InputMode>('text');
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pieces');
  const [category, setCategory] = useState('Other');
  const [storageLocation, setStorageLocation] = useState('pantry');
  const [expiryDate, setExpiryDate] = useState('');
  const [isEssential, setIsEssential] = useState(false);
  const [notes, setNotes] = useState('');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState('');
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const handleCameraCapture = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera access is required');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.7,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      if (result.assets[0].base64) {
        analyzeImage(result.assets[0].base64);
      }
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Gallery access is required');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      base64: true,
      quality: 0.7,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setImageUri(result.assets[0].uri);
      analyzeImage(result.assets[0].base64);
    }
  };

  const analyzeImage = async (base64: string) => {
    setLoading(true);
    try {
      const result = await api.analyzeImage(base64);
      if (result.name) setName(result.name);
      if (result.quantity) setQuantity(String(result.quantity));
      if (result.unit) setUnit(result.unit);
      if (result.category) setCategory(result.category);
      if (result.expiry_date) setExpiryDate(result.expiry_date);
      if (result.storage_suggestion) setStorageLocation(result.storage_suggestion);
      setMode('text'); // Switch to text mode for review
      Alert.alert('Item Detected', `Identified: ${result.name || 'Unknown'}. Please review and save.`);
    } catch (e: any) {
      Alert.alert('Analysis Failed', e.message || 'Could not analyze image');
    } finally { setLoading(false); }
  };

  const startRecording = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) { Alert.alert('Permission needed'); return; }
      audioRecorder.record();
      setIsRecording(true);
    } catch (e) {
      console.error('Recording error:', e);
      Alert.alert('Error', 'Could not start recording');
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    setLoading(true);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (uri) {
        const result = await api.transcribeAudio(uri);
        setTranscription(result.transcription || '');
        if (result.parsed) {
          if (result.parsed.name) setName(result.parsed.name);
          if (result.parsed.quantity) setQuantity(String(result.parsed.quantity));
          if (result.parsed.unit) setUnit(result.parsed.unit);
          if (result.parsed.category) setCategory(result.parsed.category);
          setMode('text');
        }
      }
    } catch (e: any) {
      Alert.alert('Transcription Failed', e.message || 'Could not process audio');
    } finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Please enter item name'); return; }
    setLoading(true);
    try {
      // Check for duplicates
      const dup = await api.checkDuplicate(name);
      if (dup.exists) {
        Alert.alert(
          'Duplicate Item',
          `You already have ${dup.item.name} (${dup.item.quantity} ${dup.item.unit}). Add as separate?`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setLoading(false) },
            { text: 'Add New', onPress: () => saveItem() },
          ]
        );
        return;
      }
      await saveItem();
    } catch (e) {
      setLoading(false);
      Alert.alert('Error', 'Failed to add item');
    }
  };

  const saveItem = async () => {
    try {
      await api.addPantryItem({
        name: name.trim(),
        quantity: parseFloat(quantity) || 1,
        unit,
        category,
        storage_location: storageLocation,
        expiry_date: expiryDate || null,
        is_essential: isEssential,
        notes: notes || null,
      });
      Alert.alert('Success', `${name} added to pantry!`, [
        { text: 'Add More', onPress: resetForm },
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      const msg = e.message || 'Failed to save item';
      if (msg.includes('onboarding') || msg.includes('household')) {
        Alert.alert('Complete Setup First', 'You need to complete onboarding before adding items.', [
          { text: 'Go to Setup', onPress: () => router.replace('/onboarding') },
        ]);
      } else {
        Alert.alert('Error', msg);
      }
    } finally { setLoading(false); }
  };

  const resetForm = () => {
    setName(''); setQuantity('1'); setUnit('pieces'); setCategory('Other');
    setStorageLocation('pantry'); setExpiryDate(''); setIsEssential(false);
    setNotes(''); setImageUri(null); setTranscription('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity testID="close-add-item" onPress={() => router.back()}>
          <X size={24} color={theme.colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Item</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Mode Selector */}
      <View style={styles.modeSelector}>
        <TouchableOpacity testID="mode-text" style={[styles.modeBtn, mode === 'text' && styles.modeBtnActive]} onPress={() => setMode('text')}>
          <Type size={20} color={mode === 'text' ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} />
          <Text style={[styles.modeLabel, mode === 'text' && styles.modeLabelActive]}>Text</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="mode-camera" style={[styles.modeBtn, mode === 'camera' && styles.modeBtnActive]} onPress={() => setMode('camera')}>
          <Camera size={20} color={mode === 'camera' ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} />
          <Text style={[styles.modeLabel, mode === 'camera' && styles.modeLabelActive]}>Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="mode-voice" style={[styles.modeBtn, mode === 'voice' && styles.modeBtnActive]} onPress={() => setMode('voice')}>
          <Mic size={20} color={mode === 'voice' ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} />
          <Text style={[styles.modeLabel, mode === 'voice' && styles.modeLabelActive]}>Voice</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.loadingText}>Processing...</Text>
            </View>
          )}

          {/* Camera Mode */}
          {mode === 'camera' && (
            <View style={styles.cameraSection}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.cameraPlaceholder}>
                  <Camera size={48} color={theme.colors.outline} />
                  <Text style={styles.placeholderText}>Take a photo of your grocery item</Text>
                </View>
              )}
              <View style={styles.cameraButtons}>
                <Button testID="take-photo-btn" mode="contained" onPress={handleCameraCapture} style={styles.cameraBtn} icon="camera">Take Photo</Button>
                <Button testID="pick-image-btn" mode="outlined" onPress={handlePickImage} style={styles.cameraBtn} icon="image">Gallery</Button>
              </View>
            </View>
          )}

          {/* Voice Mode */}
          {mode === 'voice' && (
            <View style={styles.voiceSection}>
              <TouchableOpacity
                testID="voice-record-btn"
                style={[styles.recordBtn, isRecording && styles.recordBtnActive]}
                onPress={isRecording ? stopRecording : startRecording}
              >
                <Mic size={40} color={isRecording ? '#FFF' : theme.colors.primary} />
              </TouchableOpacity>
              <Text style={styles.voiceInstructions}>
                {isRecording ? 'Recording... Tap to stop' : 'Tap to start recording'}
              </Text>
              <Text style={styles.voiceHint}>
                Try: "Masoor dal 1 kg, December 2026 tak chalega"
              </Text>
              {transcription ? (
                <View style={styles.transcriptionBox}>
                  <Text style={styles.transcriptionLabel}>Transcription:</Text>
                  <Text style={styles.transcriptionText}>{transcription}</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Text Form (always visible for camera/voice after detection) */}
          {(mode === 'text' || name) && (
            <View style={styles.form}>
              <Text style={styles.sectionTitle}>Item Details</Text>
              <TextInput testID="item-name-input" label="Item Name *" value={name} onChangeText={setName} mode="outlined" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
              <View style={styles.row}>
                <TextInput testID="item-quantity-input" label="Quantity" value={quantity} onChangeText={setQuantity} mode="outlined" keyboardType="numeric" style={[styles.input, { flex: 1 }]} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} />
                <TouchableOpacity testID="unit-picker" style={styles.pickerBtn} onPress={() => setShowUnitPicker(!showUnitPicker)}>
                  <Text style={styles.pickerValue}>{unit}</Text>
                  <ChevronDown size={16} color={theme.colors.onSurfaceVariant} />
                </TouchableOpacity>
              </View>
              {showUnitPicker && (
                <View style={styles.pickerDropdown}>
                  {UNITS.map(u => (
                    <TouchableOpacity key={u} style={styles.pickerOption} onPress={() => { setUnit(u); setShowUnitPicker(false); }}>
                      <Text style={[styles.pickerOptionText, u === unit && { color: theme.colors.primary, fontWeight: '600' }]}>{u}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity testID="category-picker" style={styles.pickerBtn} onPress={() => setShowCategoryPicker(!showCategoryPicker)}>
                <Text style={styles.pickerLabel}>Category</Text>
                <Text style={styles.pickerValue}>{category}</Text>
                <ChevronDown size={16} color={theme.colors.onSurfaceVariant} />
              </TouchableOpacity>
              {showCategoryPicker && (
                <View style={styles.pickerDropdown}>
                  {CATEGORIES.map(c => (
                    <TouchableOpacity key={c} style={styles.pickerOption} onPress={() => { setCategory(c); setShowCategoryPicker(false); }}>
                      <Text style={[styles.pickerOptionText, c === category && { color: theme.colors.primary, fontWeight: '600' }]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <View style={styles.storageRow}>
                {STORAGE_LOCATIONS.map(loc => (
                  <TouchableOpacity
                    key={loc}
                    testID={`storage-${loc}`}
                    style={[styles.storageChip, storageLocation === loc && styles.storageChipActive]}
                    onPress={() => setStorageLocation(loc)}
                  >
                    <Text style={[styles.storageChipText, storageLocation === loc && styles.storageChipTextActive]}>
                      {loc === 'fridge' ? '❄️' : loc === 'freezer' ? '🧊' : '🏠'} {loc.charAt(0).toUpperCase() + loc.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput testID="expiry-date-input" label="Expiry Date (YYYY-MM-DD)" value={expiryDate} onChangeText={setExpiryDate} mode="outlined" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} placeholder="e.g. 2026-12-31" />
              <TextInput testID="item-notes-input" label="Notes (optional)" value={notes} onChangeText={setNotes} mode="outlined" style={styles.input} outlineColor={theme.colors.outline} activeOutlineColor={theme.colors.primary} multiline />

              <View style={styles.essentialRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.essentialLabel}>Mark as Essential</Text>
                  <Text style={styles.essentialHint}>Auto-adds to shopping list when finished</Text>
                </View>
                <Switch testID="essential-toggle" value={isEssential} onValueChange={setIsEssential} color={theme.colors.primary} />
              </View>

              <Button testID="save-item-button" mode="contained" onPress={handleSave} loading={loading} disabled={loading || !name.trim()} style={styles.saveBtn} contentStyle={styles.saveBtnContent} labelStyle={{ fontWeight: '600', fontSize: 16 }}>
                Add to Pantry
              </Button>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16 },
  headerTitle: { ...theme.typography.titleLarge, color: theme.colors.onBackground },
  modeSelector: { flexDirection: 'row', marginHorizontal: 24, borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface, padding: 4 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: theme.radii.md },
  modeBtnActive: { backgroundColor: theme.colors.primary },
  modeLabel: { ...theme.typography.labelLarge, color: theme.colors.onSurfaceVariant, textTransform: 'none' },
  modeLabelActive: { color: theme.colors.onPrimary },
  scroll: { paddingHorizontal: 24, paddingBottom: 40 },
  loadingOverlay: { padding: 32, alignItems: 'center', gap: 12 },
  loadingText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  cameraSection: { paddingTop: 24, gap: 16 },
  previewImage: { width: '100%', height: 250, borderRadius: theme.radii.lg },
  cameraPlaceholder: { height: 200, borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center', gap: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: theme.colors.outline },
  placeholderText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  cameraButtons: { flexDirection: 'row', gap: 12 },
  cameraBtn: { flex: 1, borderRadius: theme.radii.md },
  voiceSection: { paddingTop: 48, alignItems: 'center', gap: 16 },
  recordBtn: { width: 100, height: 100, borderRadius: 50, backgroundColor: theme.colors.primaryContainer, justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: theme.colors.primary },
  recordBtnActive: { backgroundColor: theme.colors.status.expired, borderColor: theme.colors.status.expired },
  voiceInstructions: { ...theme.typography.titleMedium, color: theme.colors.onBackground },
  voiceHint: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, textAlign: 'center', paddingHorizontal: 32 },
  transcriptionBox: { backgroundColor: theme.colors.surface, padding: 16, borderRadius: theme.radii.md, width: '100%', marginTop: 16 },
  transcriptionLabel: { ...theme.typography.labelLarge, color: theme.colors.onSurfaceVariant, marginBottom: 4, textTransform: 'none' },
  transcriptionText: { ...theme.typography.bodyLarge, color: theme.colors.onSurface },
  form: { paddingTop: 24, gap: 12 },
  sectionTitle: { ...theme.typography.titleMedium, color: theme.colors.onBackground, marginBottom: 4 },
  input: { backgroundColor: theme.colors.background },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  pickerBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderRadius: theme.radii.md, borderWidth: 1, borderColor: theme.colors.outline },
  pickerLabel: { ...theme.typography.labelSmall, color: theme.colors.onSurfaceVariant, marginRight: 8 },
  pickerValue: { ...theme.typography.bodyLarge, color: theme.colors.onSurface, flex: 1 },
  pickerDropdown: { backgroundColor: theme.colors.surface, borderRadius: theme.radii.md, borderWidth: 1, borderColor: theme.colors.outline, maxHeight: 200 },
  pickerOption: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.surfaceVariant },
  pickerOptionText: { ...theme.typography.bodyMedium, color: theme.colors.onSurface },
  storageRow: { flexDirection: 'row', gap: 8 },
  storageChip: { flex: 1, paddingVertical: 12, borderRadius: theme.radii.md, backgroundColor: theme.colors.surface, alignItems: 'center' },
  storageChipActive: { backgroundColor: theme.colors.primaryContainer, borderWidth: 2, borderColor: theme.colors.primary },
  storageChipText: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  storageChipTextActive: { color: theme.colors.onPrimaryContainer, fontWeight: '600' },
  essentialRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, padding: 16, borderRadius: theme.radii.md },
  essentialLabel: { ...theme.typography.bodyLarge, color: theme.colors.onSurface },
  essentialHint: { ...theme.typography.labelSmall, color: theme.colors.onSurfaceVariant },
  saveBtn: { borderRadius: theme.radii.md, marginTop: 8, backgroundColor: theme.colors.primary },
  saveBtnContent: { height: 52 },
});
