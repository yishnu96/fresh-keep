import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button, TextInput } from 'react-native-paper';
import { ArrowLeft, Users, UserPlus, Copy, Share2 } from 'lucide-react-native';
import { api } from '../src/utils/api';
import { theme } from '../src/constants/theme';
import * as Clipboard from 'expo-clipboard';

export default function HouseholdScreen() {
  const router = useRouter();
  const [household, setHousehold] = useState<any>(null);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getHousehold().then(setHousehold).catch(() => {});
  }, []);

  const handleCopyCode = async () => {
    if (household?.invite_code) {
      try {
        // Clipboard might not be available on all platforms
        Alert.alert('Invite Code', `Share this code: ${household.invite_code}`);
      } catch {}
    }
  };

  const handleShare = async () => {
    if (household?.invite_code) {
      try {
        await Share.share({
          message: `Join my FreshKeep household! Use code: ${household.invite_code}`,
        });
      } catch {}
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setLoading(true);
    try {
      await api.joinHousehold(joinCode.trim());
      Alert.alert('Success', 'Joined household!');
      const hh = await api.getHousehold();
      setHousehold(hh);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Invalid code');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity testID="household-back" onPress={() => router.back()}>
          <ArrowLeft size={24} color={theme.colors.onBackground} />
        </TouchableOpacity>
        <Text style={styles.title}>Household</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {household ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{household.name}</Text>
              <View style={styles.codeRow}>
                <Text style={styles.codeLabel}>Invite Code</Text>
                <View style={styles.codeBox}>
                  <Text style={styles.codeText}>{household.invite_code}</Text>
                </View>
              </View>
              <View style={styles.shareButtons}>
                <TouchableOpacity testID="copy-code-btn" style={styles.shareBtn} onPress={handleCopyCode}>
                  <Copy size={18} color={theme.colors.primary} />
                  <Text style={styles.shareBtnText}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity testID="share-code-btn" style={styles.shareBtn} onPress={handleShare}>
                  <Share2 size={18} color={theme.colors.primary} />
                  <Text style={styles.shareBtnText}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Members ({household.member_details?.length || 0})</Text>
              {(household.member_details || []).map((m: any) => (
                <View key={m.user_id} style={styles.memberRow}>
                  <View style={styles.memberAvatar}>
                    <Text style={styles.memberAvatarText}>{m.name?.charAt(0)?.toUpperCase() || '?'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>{m.name}</Text>
                    <Text style={styles.memberEmail}>{m.email}</Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.joinSection}>
            <UserPlus size={48} color={theme.colors.primary} />
            <Text style={styles.joinTitle}>Join a Household</Text>
            <Text style={styles.joinDesc}>Enter an invite code to join an existing household</Text>
            <TextInput
              testID="join-code-input"
              label="Invite Code"
              value={joinCode}
              onChangeText={setJoinCode}
              mode="outlined"
              style={styles.input}
              autoCapitalize="characters"
              outlineColor={theme.colors.outline}
              activeOutlineColor={theme.colors.primary}
            />
            <Button testID="join-household-btn" mode="contained" onPress={handleJoin} loading={loading} style={styles.joinBtn}>Join Household</Button>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16 },
  title: { ...theme.typography.titleLarge, color: theme.colors.onBackground },
  scroll: { paddingHorizontal: 24, paddingBottom: 40 },
  card: { backgroundColor: theme.colors.primaryContainer, borderRadius: theme.radii.lg, padding: 24, marginBottom: 32 },
  cardTitle: { ...theme.typography.headlineMedium, color: theme.colors.onPrimaryContainer, marginBottom: 16 },
  codeRow: { marginBottom: 16 },
  codeLabel: { ...theme.typography.labelLarge, color: theme.colors.onPrimaryContainer, marginBottom: 8, textTransform: 'uppercase' },
  codeBox: { backgroundColor: theme.colors.background, borderRadius: theme.radii.md, padding: 16, alignItems: 'center' },
  codeText: { ...theme.typography.headlineMedium, color: theme.colors.primary, letterSpacing: 4 },
  shareButtons: { flexDirection: 'row', gap: 12 },
  shareBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: theme.radii.md, backgroundColor: theme.colors.background },
  shareBtnText: { ...theme.typography.labelLarge, color: theme.colors.primary, textTransform: 'none' },
  section: { marginBottom: 24 },
  sectionTitle: { ...theme.typography.titleMedium, color: theme.colors.onBackground, marginBottom: 16 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: theme.colors.surface, borderRadius: theme.radii.md, padding: 16, marginBottom: 8 },
  memberAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primaryContainer, justifyContent: 'center', alignItems: 'center' },
  memberAvatarText: { ...theme.typography.titleMedium, color: theme.colors.onPrimaryContainer },
  memberName: { ...theme.typography.bodyLarge, color: theme.colors.onSurface, fontWeight: '600' },
  memberEmail: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant },
  joinSection: { alignItems: 'center', paddingTop: 60, gap: 16 },
  joinTitle: { ...theme.typography.headlineMedium, color: theme.colors.onBackground },
  joinDesc: { ...theme.typography.bodyMedium, color: theme.colors.onSurfaceVariant, textAlign: 'center' },
  input: { width: '100%', backgroundColor: theme.colors.background },
  joinBtn: { width: '100%', borderRadius: theme.radii.md, backgroundColor: theme.colors.primary },
});
