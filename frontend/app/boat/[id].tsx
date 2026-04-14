import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, FlatList, Dimensions, ActivityIndicator, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLanguage } from '../../src/contexts/LanguageContext';
import { api, getAccessToken } from '../../src/utils/api';
import { COLORS } from '../../src/theme';

const WIDTH = Dimensions.get('window').width;
const CONDITIONS: Record<string, string> = {
  new: 'New', used_very_good: 'Used - Very Good', used_good: 'Used - Good', used_bad: 'Used - Bad',
};

export default function BoatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [boat, setBoat] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [showReservation, setShowReservation] = useState(false);
  const [resMessage, setResMessage] = useState('');
  const [resDate, setResDate] = useState('');
  const [sending, setSending] = useState(false);

  const canManage = user?.role === 'super_admin' || user?.role === 'collaborator';

  useEffect(() => { if (id) loadBoat(); }, [id]);

  async function loadBoat() {
    try {
      const data = await api.getBoat(id!);
      setBoat(data.boat);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleReserve() {
    setSending(true);
    try {
      await api.createReservation({ boat_id: id, message: resMessage, preferred_date: resDate });
      Alert.alert(t('success'), t('request_sent'));
      setShowReservation(false);
      setResMessage('');
      setResDate('');
    } catch (e: any) {
      Alert.alert(t('error'), e.message);
    } finally {
      setSending(false);
    }
  }

  async function handleDelete() {
    Alert.alert(t('delete'), `Delete ${boat?.manufacturer} ${boat?.model}?`, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: async () => {
        try {
          await api.deleteBoat(id!);
          router.back();
        } catch (e: any) {
          Alert.alert(t('error'), e.message);
        }
      }},
    ]);
  }

  function handlePdf() {
    const token = getAccessToken();
    const url = api.getBoatPdfUrl(id!) + `?token=${token}`;
    Linking.openURL(url).catch(() => {});
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!boat) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><Text style={styles.errorText}>Boat not found</Text></View>
      </SafeAreaView>
    );
  }

  const photos = boat.photos || [];

  function SpecRow({ label, value, unit }: { label: string; value: any; unit?: string }) {
    if (!value && value !== 0) return null;
    return (
      <View style={styles.specRow}>
        <Text style={styles.specLabel}>{label}</Text>
        <Text style={styles.specValue}>{value}{unit ? ` ${unit}` : ''}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity testID="boat-detail-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{boat.manufacturer} {boat.model}</Text>
        <View style={styles.headerActions}>
          {canManage && (
            <>
              <TouchableOpacity testID="edit-boat-btn" onPress={() => router.push(`/add-boat?id=${id}`)} style={styles.iconBtn}>
                <Ionicons name="create-outline" size={20} color={COLORS.primary} />
              </TouchableOpacity>
              {user?.role === 'super_admin' && (
                <TouchableOpacity testID="delete-boat-btn" onPress={handleDelete} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={20} color={COLORS.error} />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Photo Gallery */}
        {photos.length > 0 ? (
          <View style={styles.gallery}>
            <FlatList
              data={photos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, i) => item.id || String(i)}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / (WIDTH - 40));
                setPhotoIdx(idx);
              }}
              renderItem={({ item }) => (
                <Image source={{ uri: item.data }} style={styles.galleryImage} />
              )}
            />
            {photos.length > 1 && (
              <View style={styles.dots}>
                {photos.map((_: any, i: number) => (
                  <View key={i} style={[styles.dot, i === photoIdx && styles.dotActive]} />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.noPhoto}>
            <Ionicons name="boat" size={64} color={COLORS.borderGoldSubtle} />
          </View>
        )}

        {/* Title & Price */}
        <View style={styles.titleSection}>
          <Text style={styles.boatTitle}>{boat.manufacturer} {boat.model}</Text>
          {boat.year ? <Text style={styles.boatYear}>{boat.year}</Text> : null}
          {boat.price ? <Text style={styles.boatPrice}>EUR {Number(boat.price).toLocaleString()}</Text> : null}
          {boat.condition && (
            <View style={styles.condBadge}>
              <Text style={styles.condText}>{CONDITIONS[boat.condition] || boat.condition}</Text>
            </View>
          )}
          {boat.location ? (
            <View style={styles.locRow}>
              <Ionicons name="location-outline" size={14} color={COLORS.textMuted} />
              <Text style={styles.locText}>{boat.location}</Text>
            </View>
          ) : null}
        </View>

        {/* Specs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('boat_details')}</Text>
          <View style={styles.specCard}>
            <SpecRow label={t('boat_type')} value={boat.boat_type} />
            <SpecRow label={t('manufacturer')} value={boat.manufacturer} />
            <SpecRow label={t('model')} value={boat.model} />
            <SpecRow label={t('year')} value={boat.year} />
            <SpecRow label={t('length')} value={boat.length_m} unit="m" />
            <SpecRow label={t('width')} value={boat.width_m} unit="m" />
            <SpecRow label={t('draft')} value={boat.draft_m} unit="m" />
            <SpecRow label={t('displacement')} value={boat.displacement_kg} unit="kg" />
            <SpecRow label={t('hull_material')} value={boat.hull_material} />
            <SpecRow label={t('cabins')} value={boat.cabins} />
            <SpecRow label={t('berths')} value={boat.berths} />
          </View>
        </View>

        {/* Engine */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('engine_details')}</Text>
          <View style={styles.specCard}>
            <SpecRow label={t('engine_type')} value={boat.engine_type} />
            <SpecRow label={t('engine_manufacturer')} value={boat.engine_manufacturer} />
            <SpecRow label={t('engine_ps')} value={boat.engine_ps} unit="PS" />
            <SpecRow label={t('engine_hours')} value={boat.engine_hours} unit="h" />
            <SpecRow label={t('fuel_type')} value={boat.fuel_type} />
            <SpecRow label={t('max_speed')} value={boat.max_speed_knots} unit="kn" />
            <SpecRow label={t('cruise_speed')} value={boat.cruise_speed_knots} unit="kn" />
            <SpecRow label={t('fuel_capacity')} value={boat.fuel_capacity_l} unit="L" />
            <SpecRow label={t('water_capacity')} value={boat.water_capacity_l} unit="L" />
          </View>
        </View>

        {/* Service */}
        {(boat.last_service_date || boat.last_service_details) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('last_service')}</Text>
            <View style={styles.specCard}>
              <SpecRow label={t('last_service_date')} value={boat.last_service_date} />
              {boat.last_service_details && <Text style={styles.descText}>{boat.last_service_details}</Text>}
            </View>
          </View>
        )}

        {/* Options */}
        {boat.options?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('options')}</Text>
            <View style={styles.tagList}>
              {boat.options.map((o: string, i: number) => (
                <View key={i} style={styles.optTag}><Text style={styles.optTagText}>{o}</Text></View>
              ))}
            </View>
          </View>
        )}

        {/* Inventory */}
        {boat.inventory?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('inventory')}</Text>
            <View style={styles.tagList}>
              {boat.inventory.map((item: string, i: number) => (
                <View key={i} style={styles.invTag}><Text style={styles.invTagText}>{item}</Text></View>
              ))}
            </View>
          </View>
        )}

        {/* Description */}
        {boat.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('description')}</Text>
            <Text style={styles.descText}>{boat.description}</Text>
          </View>
        )}

        {/* Video */}
        {boat.video_url && (
          <View style={styles.section}>
            <TouchableOpacity style={styles.videoBtn} onPress={() => Linking.openURL(boat.video_url)}>
              <Ionicons name="play-circle-outline" size={22} color={COLORS.primary} />
              <Text style={styles.videoBtnText}>{t('video')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity testID="download-pdf-btn" style={styles.pdfBtn} onPress={handlePdf}>
            <Ionicons name="document-outline" size={18} color={COLORS.primary} />
            <Text style={styles.pdfBtnText}>{t('download_pdf')}</Text>
          </TouchableOpacity>

          {user?.role === 'client' && (
            <TouchableOpacity testID="reserve-btn" style={styles.reserveBtn} onPress={() => setShowReservation(!showReservation)}>
              <Ionicons name="mail-outline" size={18} color={COLORS.primaryFg} />
              <Text style={styles.reserveBtnText}>{t('reserve')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Reservation Form */}
        {showReservation && (
          <View style={styles.resForm}>
            <Text style={styles.resFormTitle}>{t('reservation_request')}</Text>
            <View style={styles.resInput}>
              <Text style={styles.resLabel}>{t('your_message')}</Text>
              <View style={styles.textArea}>
                <Text style={styles.resInputField}
                  onPress={() => {}}
                >{resMessage || t('your_message') + '...'}</Text>
              </View>
            </View>
            <TouchableOpacity testID="send-reservation-btn" style={styles.sendBtn} onPress={handleReserve} disabled={sending}>
              {sending ? <ActivityIndicator color={COLORS.primaryFg} /> : <Text style={styles.sendBtnText}>{t('send_request')}</Text>}
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: COLORS.textMuted, fontSize: 16 },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: COLORS.textPrimary, marginHorizontal: 8 },
  headerActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surfaceElevated, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingBottom: 20 },
  gallery: { marginBottom: 16 },
  galleryImage: { width: WIDTH - 40, height: 240, marginHorizontal: 20, borderRadius: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.borderSubtle },
  dotActive: { backgroundColor: COLORS.primary, width: 20 },
  noPhoto: { height: 180, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface, marginHorizontal: 20, borderRadius: 16, marginBottom: 16 },
  titleSection: { paddingHorizontal: 20, marginBottom: 16 },
  boatTitle: { fontSize: 24, fontWeight: '700', color: COLORS.textPrimary },
  boatYear: { fontSize: 15, color: COLORS.primary, fontWeight: '600', marginTop: 4 },
  boatPrice: { fontSize: 22, fontWeight: '700', color: COLORS.primary, marginTop: 8 },
  condBadge: { backgroundColor: 'rgba(212,175,55,0.15)', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16, alignSelf: 'flex-start', marginTop: 8 },
  condText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  locText: { color: COLORS.textMuted, fontSize: 13 },
  section: { paddingHorizontal: 20, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginBottom: 10, letterSpacing: 0.5 },
  specCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.borderSubtle },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle },
  specLabel: { fontSize: 13, color: COLORS.textMuted },
  specValue: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '500' },
  tagList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  optTag: { backgroundColor: 'rgba(212,175,55,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: COLORS.borderGoldSubtle },
  optTagText: { color: COLORS.primary, fontSize: 12, fontWeight: '500' },
  invTag: { backgroundColor: COLORS.surfaceElevated, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: COLORS.borderSubtle },
  invTagText: { color: COLORS.textSecondary, fontSize: 12 },
  descText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  videoBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.borderGoldSubtle },
  videoBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
  actions: { paddingHorizontal: 20, gap: 10, marginTop: 8 },
  pdfBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14,
    borderRadius: 25, borderWidth: 1.5, borderColor: COLORS.primary, backgroundColor: 'transparent',
  },
  pdfBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  reserveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14,
    borderRadius: 25, backgroundColor: COLORS.primary,
  },
  reserveBtnText: { color: COLORS.primaryFg, fontSize: 15, fontWeight: '700' },
  resForm: { marginHorizontal: 20, marginTop: 16, backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.borderGoldSubtle },
  resFormTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 12 },
  resInput: { marginBottom: 12 },
  resLabel: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4 },
  textArea: { backgroundColor: COLORS.surfaceElevated, borderRadius: 10, padding: 12, minHeight: 60, borderWidth: 1, borderColor: COLORS.borderSubtle },
  resInputField: { color: COLORS.textMuted, fontSize: 14 },
  sendBtn: { backgroundColor: COLORS.primary, borderRadius: 20, padding: 14, alignItems: 'center' },
  sendBtnText: { color: COLORS.primaryFg, fontSize: 14, fontWeight: '700' },
});
