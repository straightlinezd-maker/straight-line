import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, FlatList, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLanguage } from '../../src/contexts/LanguageContext';
import { api } from '../../src/utils/api';
import { COLORS } from '../../src/theme';

type Tab = 'stats' | 'users' | 'reservations';

export default function AdminScreen() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isAdmin = user?.role === 'super_admin';
  const [tab, setTab] = useState<Tab>('stats');
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => { loadData(); }, [tab]));

  async function loadData() {
    setLoading(true);
    try {
      if (isAdmin) {
        if (tab === 'stats') {
          const data = await api.getStats();
          setStats(data);
        } else if (tab === 'users') {
          const data = await api.getUsers();
          setUsers(data.users || []);
        } else if (tab === 'reservations') {
          const data = await api.getReservations();
          setReservations(data.reservations || []);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleUserAction(userId: string, action: string, value: string) {
    try {
      if (action === 'status') {
        await api.updateUserStatus(userId, value);
      } else if (action === 'role') {
        await api.updateUserRole(userId, value);
      } else if (action === 'delete') {
        await api.deleteUser(userId);
      }
      loadData();
    } catch (e: any) {
      Alert.alert(t('error'), e.message);
    }
  }

  async function handleReservationStatus(resId: string, status: string) {
    try {
      await api.updateReservationStatus(resId, status);
      loadData();
    } catch (e: any) {
      Alert.alert(t('error'), e.message);
    }
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Ionicons name="lock-closed" size={48} color={COLORS.textMuted} />
          <Text style={styles.noAccess}>Super Admin access only</Text>
        </View>
      </SafeAreaView>
    );
  }

  const tabItems: { key: Tab; label: string; icon: any }[] = [
    { key: 'stats', label: 'Dashboard', icon: 'grid-outline' },
    { key: 'users', label: t('manage_users'), icon: 'people-outline' },
    { key: 'reservations', label: t('reservation_requests'), icon: 'mail-outline' },
  ];

  const statusColors: Record<string, string> = {
    pending: COLORS.warning, approved: COLORS.success, rejected: COLORS.error,
    accepted: COLORS.success, completed: COLORS.primary,
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.pageTitle}>{t('admin_panel')}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
        {tabItems.map(ti => (
          <TouchableOpacity
            key={ti.key}
            testID={`admin-tab-${ti.key}`}
            style={[styles.tabItem, tab === ti.key && styles.tabItemActive]}
            onPress={() => setTab(ti.key)}
          >
            <Ionicons name={ti.icon} size={16} color={tab === ti.key ? COLORS.primaryFg : COLORS.textSecondary} />
            <Text style={[styles.tabText, tab === ti.key && styles.tabTextActive]}>{ti.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : tab === 'stats' ? (
        <ScrollView contentContainerStyle={styles.content} refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.primary} />
        }>
          {stats && (
            <View style={styles.statsGrid}>
              {[
                { label: t('total_boats'), value: stats.total_boats, icon: 'boat-outline', color: COLORS.primary },
                { label: t('total_users'), value: stats.total_users, icon: 'people-outline', color: '#4FC3F7' },
                { label: t('pending_approvals'), value: stats.pending_users, icon: 'time-outline', color: COLORS.warning },
                { label: t('total_requests'), value: stats.total_reservations, icon: 'mail-outline', color: '#AB47BC' },
              ].map((s, i) => (
                <View key={i} style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: s.color + '20' }]}>
                    <Ionicons name={s.icon as any} size={22} color={s.color} />
                  </View>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : tab === 'users' ? (
        <FlatList
          data={users}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.primary} />}
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <View style={styles.userHeader}>
                <View style={styles.userAvatar}>
                  <Text style={styles.userInitial}>{(item.first_name || 'U')[0]}</Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{item.first_name} {item.last_name}</Text>
                  <Text style={styles.userEmail}>{item.email}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: (statusColors[item.status] || COLORS.textMuted) + '20' }]}>
                  <Text style={[styles.statusText, { color: statusColors[item.status] || COLORS.textMuted }]}>
                    {t(item.status)}
                  </Text>
                </View>
              </View>
              <View style={styles.userMeta}>
                <Text style={styles.roleBadge}>{t(item.role)}</Text>
                {item.phone ? <Text style={styles.userPhone}>{item.phone}</Text> : null}
              </View>
              {item.role !== 'super_admin' && (
                <View style={styles.userActions}>
                  {item.status === 'pending' && (
                    <>
                      <TouchableOpacity testID={`approve-user-${item.id}`} style={[styles.actionBtn, styles.approveBtn]} onPress={() => handleUserAction(item.id, 'status', 'approved')}>
                        <Text style={styles.approveBtnText}>{t('approve')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity testID={`reject-user-${item.id}`} style={[styles.actionBtn, styles.rejectBtn]} onPress={() => handleUserAction(item.id, 'status', 'rejected')}>
                        <Text style={styles.rejectBtnText}>{t('reject')}</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {item.status === 'approved' && item.role === 'client' && (
                    <TouchableOpacity testID={`promote-user-${item.id}`} style={[styles.actionBtn, styles.promoteBtn]} onPress={() => handleUserAction(item.id, 'role', 'collaborator')}>
                      <Text style={styles.promoteBtnText}>Make Collaborator</Text>
                    </TouchableOpacity>
                  )}
                  {item.status === 'approved' && item.role === 'collaborator' && (
                    <TouchableOpacity style={[styles.actionBtn, styles.promoteBtn]} onPress={() => handleUserAction(item.id, 'role', 'client')}>
                      <Text style={styles.promoteBtnText}>Make Client</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity testID={`delete-user-${item.id}`} style={[styles.actionBtn, styles.deleteBtn]} onPress={() => {
                    Alert.alert(t('delete_user'), `${item.first_name} ${item.last_name}?`, [
                      { text: t('cancel'), style: 'cancel' },
                      { text: t('delete'), style: 'destructive', onPress: () => handleUserAction(item.id, 'delete', '') },
                    ]);
                  }}>
                    <Ionicons name="trash-outline" size={16} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        />
      ) : (
        <FlatList
          data={reservations}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}><Text style={styles.emptyText}>{t('no_reservations')}</Text></View>
          }
          renderItem={({ item }) => (
            <View style={styles.resCard}>
              <View style={styles.resHeader}>
                <View>
                  <Text style={styles.resBoat}>{item.boat_manufacturer} {item.boat_model}</Text>
                  <Text style={styles.resUser}>{item.user_name} - {item.user_email}</Text>
                  {item.user_phone ? <Text style={styles.resPhone}>{item.user_phone}</Text> : null}
                </View>
                <View style={[styles.statusBadge, { backgroundColor: (statusColors[item.status] || COLORS.textMuted) + '20' }]}>
                  <Text style={[styles.statusText, { color: statusColors[item.status] || COLORS.textMuted }]}>{t(item.status)}</Text>
                </View>
              </View>
              {item.message ? <Text style={styles.resMessage}>{item.message}</Text> : null}
              {item.preferred_date ? <Text style={styles.resDate}>Preferred: {item.preferred_date}</Text> : null}
              <Text style={styles.resCreated}>{new Date(item.created_at).toLocaleDateString()}</Text>
              {item.status === 'pending' && (
                <View style={styles.resActions}>
                  <TouchableOpacity testID={`accept-res-${item.id}`} style={[styles.actionBtn, styles.approveBtn]} onPress={() => handleReservationStatus(item.id, 'accepted')}>
                    <Text style={styles.approveBtnText}>{t('approve')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`reject-res-${item.id}`} style={[styles.actionBtn, styles.rejectBtn]} onPress={() => handleReservationStatus(item.id, 'rejected')}>
                    <Text style={styles.rejectBtnText}>{t('reject')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  pageTitle: { fontSize: 24, fontWeight: '700', color: COLORS.textPrimary, paddingHorizontal: 20, paddingTop: 8, marginBottom: 12 },
  tabBar: { paddingHorizontal: 16, gap: 8, paddingBottom: 12, height: 48 },
  tabItem: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  tabItemActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  tabTextActive: { color: COLORS.primaryFg, fontWeight: '600' },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  noAccess: { color: COLORS.textMuted, fontSize: 16, marginTop: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    width: '47%', backgroundColor: COLORS.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  statIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue: { fontSize: 28, fontWeight: '700', color: COLORS.textPrimary },
  statLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  userCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.borderSubtle },
  userHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  userAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.borderGoldSubtle, justifyContent: 'center', alignItems: 'center' },
  userInitial: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  userInfo: { flex: 1, marginLeft: 10 },
  userName: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  userEmail: { fontSize: 12, color: COLORS.textMuted },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '600' },
  userMeta: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  roleBadge: { fontSize: 11, color: COLORS.primary, fontWeight: '600', backgroundColor: 'rgba(212,175,55,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  userPhone: { fontSize: 11, color: COLORS.textMuted },
  userActions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  approveBtn: { backgroundColor: 'rgba(46,125,50,0.15)' },
  approveBtnText: { color: COLORS.success, fontSize: 12, fontWeight: '600' },
  rejectBtn: { backgroundColor: 'rgba(211,47,47,0.15)' },
  rejectBtnText: { color: COLORS.error, fontSize: 12, fontWeight: '600' },
  promoteBtn: { backgroundColor: 'rgba(212,175,55,0.15)' },
  promoteBtnText: { color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  deleteBtn: { backgroundColor: 'rgba(211,47,47,0.1)', paddingHorizontal: 8, marginLeft: 'auto' },
  resCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.borderSubtle },
  resHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  resBoat: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  resUser: { fontSize: 12, color: COLORS.primary, marginTop: 2 },
  resPhone: { fontSize: 12, color: COLORS.textMuted },
  resMessage: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 6, lineHeight: 18 },
  resDate: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4 },
  resCreated: { fontSize: 11, color: COLORS.textMuted },
  resActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  empty: { alignItems: 'center', paddingTop: 40 },
  emptyText: { color: COLORS.textMuted, fontSize: 15 },
});
