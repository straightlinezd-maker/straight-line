import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLanguage } from '../../src/contexts/LanguageContext';
import { api } from '../../src/utils/api';
import { COLORS } from '../../src/theme';
import { Language } from '../../src/i18n/translations';

const LANGS: { key: Language; label: string; flag: string }[] = [
  { key: 'en', label: 'English', flag: '🇬🇧' },
  { key: 'fr', label: 'Français', flag: '🇫🇷' },
  { key: 'hr', label: 'Hrvatski', flag: '🇭🇷' },
];

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useLanguage();
  const router = useRouter();
  const [reservations, setReservations] = useState<any[]>([]);
  const [showLang, setShowLang] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => {
    if (user?.role === 'client') loadReservations();
  }, []));

  async function loadReservations() {
    try {
      const data = await api.getMyReservations();
      setReservations(data.reservations || []);
    } catch (e) {}
    setRefreshing(false);
  }

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  const statusColors: Record<string, string> = {
    pending: COLORS.warning, accepted: COLORS.success, rejected: COLORS.error, completed: COLORS.primary,
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); if (user?.role === 'client') loadReservations(); else setRefreshing(false); }} tintColor={COLORS.primary} />
      }>
        {/* Profile header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(user?.first_name || 'U')[0]}{(user?.last_name || '')[0]}</Text>
          </View>
          <Text style={styles.profileName}>{user?.first_name} {user?.last_name}</Text>
          <Text style={styles.profileEmail}>{user?.email}</Text>
          <View style={styles.profileBadges}>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{t(user?.role || 'client')}</Text>
            </View>
          </View>
        </View>

        {/* Language Selector */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('language')}</Text>
          <View style={styles.langRow}>
            {LANGS.map(l => (
              <TouchableOpacity
                key={l.key}
                testID={`lang-${l.key}`}
                style={[styles.langBtn, lang === l.key && styles.langBtnActive]}
                onPress={() => setLang(l.key)}
              >
                <Text style={styles.langFlag}>{l.flag}</Text>
                <Text style={[styles.langLabel, lang === l.key && styles.langLabelActive]}>{l.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Account Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('account_info')}</Text>
          <View style={styles.infoCard}>
            {[
              { label: t('email'), value: user?.email },
              { label: t('phone'), value: user?.phone },
              { label: t('company'), value: user?.company },
              { label: t('role'), value: t(user?.role || '') },
              { label: t('status'), value: t(user?.status || '') },
            ].filter(i => i.value).map((i, idx) => (
              <View key={idx} style={styles.infoRow}>
                <Text style={styles.infoLabel}>{i.label}</Text>
                <Text style={styles.infoValue}>{i.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* My Reservations for clients */}
        {user?.role === 'client' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('my_reservations')}</Text>
            {reservations.length === 0 ? (
              <Text style={styles.noData}>{t('no_reservations')}</Text>
            ) : (
              reservations.map(r => (
                <View key={r.id} style={styles.resCard}>
                  <View style={styles.resHeader}>
                    <Text style={styles.resBoat}>{r.boat_manufacturer} {r.boat_model}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: (statusColors[r.status] || COLORS.textMuted) + '20' }]}>
                      <Text style={[styles.statusText, { color: statusColors[r.status] || COLORS.textMuted }]}>{t(r.status)}</Text>
                    </View>
                  </View>
                  {r.message ? <Text style={styles.resMsg}>{r.message}</Text> : null}
                  <Text style={styles.resDate}>{new Date(r.created_at).toLocaleDateString()}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Logout */}
        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.logoutText}>{t('logout')}</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>STRAIGHT LINE d.o.o.</Text>
        <Text style={styles.footerSub}>Posredovanje pri kupnji plovila</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  profileHeader: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.borderGoldSubtle,
    justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: COLORS.primary,
  },
  avatarText: { color: COLORS.primary, fontSize: 24, fontWeight: '700' },
  profileName: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary, marginTop: 12 },
  profileEmail: { fontSize: 14, color: COLORS.textMuted, marginTop: 2 },
  profileBadges: { flexDirection: 'row', marginTop: 8 },
  roleBadge: { backgroundColor: 'rgba(212,175,55,0.15)', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16 },
  roleBadgeText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 12 },
  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  langBtnActive: { borderColor: COLORS.primary, backgroundColor: 'rgba(212,175,55,0.1)' },
  langFlag: { fontSize: 18 },
  langLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  langLabelActive: { color: COLORS.primary },
  infoCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: COLORS.borderSubtle },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle },
  infoLabel: { fontSize: 13, color: COLORS.textMuted },
  infoValue: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '500' },
  noData: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', padding: 20 },
  resCard: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.borderSubtle },
  resHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  resBoat: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: '600' },
  resMsg: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
  resDate: { fontSize: 11, color: COLORS.textMuted },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    padding: 16, borderRadius: 14, backgroundColor: 'rgba(211,47,47,0.1)',
    borderWidth: 1, borderColor: 'rgba(211,47,47,0.2)', marginBottom: 24,
  },
  logoutText: { color: COLORS.error, fontSize: 15, fontWeight: '600' },
  footer: { textAlign: 'center', color: COLORS.primary, fontSize: 14, fontWeight: '600' },
  footerSub: { textAlign: 'center', color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
});
