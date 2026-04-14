import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image, TextInput, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLanguage } from '../../src/contexts/LanguageContext';
import { api } from '../../src/utils/api';
import { COLORS } from '../../src/theme';

const CONDITIONS: Record<string, string> = {
  new: 'New', used_very_good: 'Very Good', used_good: 'Good', used_bad: 'Bad',
};

export default function BoatsScreen() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [boats, setBoats] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const canManage = user?.role === 'super_admin' || user?.role === 'collaborator';
  const isPending = user?.role === 'client' && user?.status === 'pending';

  useFocusEffect(useCallback(() => { loadBoats(); }, []));

  async function loadBoats() {
    try {
      const data = await api.getBoats();
      setBoats(data.boats || []);
    } catch (e: any) {
      if (e.message?.includes('not yet approved')) {
        setBoats([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  const filtered = boats.filter(b => {
    const q = search.toLowerCase();
    return !q || `${b.manufacturer} ${b.model} ${b.boat_type} ${b.location}`.toLowerCase().includes(q);
  });

  if (isPending) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.pendingContainer}>
          <Ionicons name="time-outline" size={64} color={COLORS.primary} />
          <Text style={styles.pendingTitle}>{t('pending_title')}</Text>
          <Text style={styles.pendingText}>{t('pending_message')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  function renderBoat({ item }: { item: any }) {
    return (
      <TouchableOpacity
        testID={`boat-card-${item.id}`}
        style={styles.card}
        onPress={() => router.push(`/boat/${item.id}`)}
        activeOpacity={0.8}
      >
        {item.cover_photo ? (
          <Image source={{ uri: item.cover_photo }} style={styles.cardImage} />
        ) : (
          <View style={styles.cardPlaceholder}>
            <Ionicons name="boat" size={48} color={COLORS.borderGoldSubtle} />
          </View>
        )}
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.manufacturer} {item.model}</Text>
            {item.year ? <Text style={styles.cardYear}>{item.year}</Text> : null}
          </View>
          <View style={styles.cardTags}>
            {item.condition ? (
              <View style={styles.tag}>
                <Text style={styles.tagText}>{CONDITIONS[item.condition] || item.condition}</Text>
              </View>
            ) : null}
            {item.boat_type ? (
              <View style={[styles.tag, styles.tagGhost]}>
                <Text style={styles.tagTextGhost}>{item.boat_type}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.cardFooter}>
            {item.price ? <Text style={styles.cardPrice}>EUR {Number(item.price).toLocaleString()}</Text> : null}
            <View style={styles.cardSpecs}>
              {item.length_m ? <Text style={styles.specText}>{item.length_m}m</Text> : null}
              {item.engine_ps ? <Text style={styles.specText}>{item.engine_ps} PS</Text> : null}
            </View>
          </View>
          {item.location ? (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={13} color={COLORS.textMuted} />
              <Text style={styles.locationText}>{item.location}</Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{t('available_boats')}</Text>
          <Text style={styles.headerCount}>{filtered.length} {t('boats').toLowerCase()}</Text>
        </View>
        {canManage && (
          <TouchableOpacity testID="add-boat-btn" style={styles.addBtn} onPress={() => router.push('/add-boat')}>
            <Ionicons name="add" size={22} color={COLORS.primaryFg} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
        <TextInput
          testID="search-boats-input"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder={t('search_boats')}
          placeholderTextColor={COLORS.textMuted}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          renderItem={renderBoat}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBoats(); }} tintColor={COLORS.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="boat-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>{t('no_boats')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  headerTitle: { fontSize: 24, fontWeight: '700', color: COLORS.textPrimary },
  headerCount: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  addBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 20,
    backgroundColor: COLORS.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 10, marginBottom: 12, borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  searchInput: { flex: 1, marginLeft: 8, color: COLORS.textPrimary, fontSize: 14 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 16, marginBottom: 16,
    borderWidth: 1, borderColor: COLORS.borderSubtle, overflow: 'hidden',
  },
  cardImage: { width: '100%', height: 180 },
  cardPlaceholder: {
    width: '100%', height: 140, backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center', alignItems: 'center',
  },
  cardBody: { padding: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary, flex: 1, marginRight: 8 },
  cardYear: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  cardTags: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  tag: { backgroundColor: 'rgba(212,175,55,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  tagText: { color: COLORS.primary, fontSize: 11, fontWeight: '600' },
  tagGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.borderGoldSubtle },
  tagTextGhost: { color: COLORS.textSecondary, fontSize: 11 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardPrice: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  cardSpecs: { flexDirection: 'row', gap: 10 },
  specText: { fontSize: 12, color: COLORS.textSecondary },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 4 },
  locationText: { fontSize: 12, color: COLORS.textMuted },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: COLORS.textMuted, fontSize: 15, marginTop: 12 },
  pendingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  pendingTitle: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary, marginTop: 16, marginBottom: 8 },
  pendingText: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22 },
});
