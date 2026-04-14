import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLanguage } from '../src/contexts/LanguageContext';
import { api } from '../src/utils/api';
import { COLORS } from '../src/theme';

const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'used_very_good', label: 'Very Good' },
  { value: 'used_good', label: 'Good' },
  { value: 'used_bad', label: 'Bad' },
];

export default function AddBoatScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!params.id;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [existingPhotos, setExistingPhotos] = useState<any[]>([]);
  const [optionInput, setOptionInput] = useState('');
  const [inventoryInput, setInventoryInput] = useState('');

  const [form, setForm] = useState({
    model: '', manufacturer: '', year: '', length_m: '', width_m: '', draft_m: '',
    displacement_kg: '', fuel_type: '', engine_type: '', engine_manufacturer: '',
    engine_ps: '', engine_hours: '', condition: 'used_good', options: [] as string[],
    inventory: [] as string[], last_service_date: '', last_service_details: '',
    description: '', price: '', location: '', video_url: '', cabins: '', berths: '',
    max_speed_knots: '', cruise_speed_knots: '', fuel_capacity_l: '', water_capacity_l: '',
    hull_material: '', boat_type: '',
  });

  useEffect(() => { if (isEditing) loadBoat(); }, []);

  async function loadBoat() {
    setLoading(true);
    try {
      const data = await api.getBoat(params.id!);
      const b = data.boat;
      setForm({
        model: b.model || '', manufacturer: b.manufacturer || '', year: String(b.year || ''),
        length_m: String(b.length_m || ''), width_m: String(b.width_m || ''),
        draft_m: String(b.draft_m || ''), displacement_kg: String(b.displacement_kg || ''),
        fuel_type: b.fuel_type || '', engine_type: b.engine_type || '',
        engine_manufacturer: b.engine_manufacturer || '', engine_ps: String(b.engine_ps || ''),
        engine_hours: String(b.engine_hours || ''), condition: b.condition || 'used_good',
        options: b.options || [], inventory: b.inventory || [],
        last_service_date: b.last_service_date || '', last_service_details: b.last_service_details || '',
        description: b.description || '', price: String(b.price || ''), location: b.location || '',
        video_url: b.video_url || '', cabins: String(b.cabins || ''), berths: String(b.berths || ''),
        max_speed_knots: String(b.max_speed_knots || ''), cruise_speed_knots: String(b.cruise_speed_knots || ''),
        fuel_capacity_l: String(b.fuel_capacity_l || ''), water_capacity_l: String(b.water_capacity_l || ''),
        hull_material: b.hull_material || '', boat_type: b.boat_type || '',
      });
      setExistingPhotos(b.photos || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  function update(key: string, val: string) { setForm(p => ({ ...p, [key]: val })); }

  async function pickPhotos() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled) {
      const newPhotos = result.assets.filter(a => a.base64).map(a => `data:image/jpeg;base64,${a.base64}`);
      const total = photos.length + existingPhotos.length + newPhotos.length;
      if (total > 15) {
        Alert.alert(t('error'), 'Maximum 15 photos');
        return;
      }
      setPhotos(prev => [...prev, ...newPhotos]);
    }
  }

  async function handleSave() {
    if (!form.model || !form.manufacturer) {
      Alert.alert(t('error'), 'Model and Manufacturer are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        year: form.year ? Number(form.year) : null,
        length_m: form.length_m ? Number(form.length_m) : null,
        width_m: form.width_m ? Number(form.width_m) : null,
        draft_m: form.draft_m ? Number(form.draft_m) : null,
        displacement_kg: form.displacement_kg ? Number(form.displacement_kg) : null,
        engine_ps: form.engine_ps ? Number(form.engine_ps) : null,
        engine_hours: form.engine_hours ? Number(form.engine_hours) : null,
        price: form.price ? Number(form.price) : null,
        cabins: form.cabins ? Number(form.cabins) : null,
        berths: form.berths ? Number(form.berths) : null,
        max_speed_knots: form.max_speed_knots ? Number(form.max_speed_knots) : null,
        cruise_speed_knots: form.cruise_speed_knots ? Number(form.cruise_speed_knots) : null,
        fuel_capacity_l: form.fuel_capacity_l ? Number(form.fuel_capacity_l) : null,
        water_capacity_l: form.water_capacity_l ? Number(form.water_capacity_l) : null,
      };

      let boatId: string;
      if (isEditing) {
        await api.updateBoat(params.id!, payload);
        boatId = params.id!;
      } else {
        const data = await api.createBoat(payload);
        boatId = data.boat.id;
      }

      if (photos.length > 0) {
        await api.uploadPhotos(boatId, photos);
      }

      router.back();
    } catch (e: any) {
      Alert.alert(t('error'), e.message);
    } finally {
      setSaving(false);
    }
  }

  function addOption() {
    if (optionInput.trim()) {
      setForm(p => ({ ...p, options: [...p.options, optionInput.trim()] }));
      setOptionInput('');
    }
  }

  function addInventory() {
    if (inventoryInput.trim()) {
      setForm(p => ({ ...p, inventory: [...p.inventory, inventoryInput.trim()] }));
      setInventoryInput('');
    }
  }

  if (loading) {
    return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View></SafeAreaView>;
  }

  function Field({ label, keyName, keyboard, multi }: { label: string; keyName: string; keyboard?: any; multi?: boolean }) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          testID={`boat-${keyName}-input`}
          style={[styles.input, multi && styles.multiInput]}
          value={(form as any)[keyName]}
          onChangeText={v => update(keyName, v)}
          placeholderTextColor={COLORS.textMuted}
          keyboardType={keyboard || 'default'}
          multiline={multi}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity testID="add-boat-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? t('edit_boat') : t('add_boat')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Basic */}
          <Text style={styles.sectionTitle}>General</Text>
          <Field label={`${t('manufacturer')} *`} keyName="manufacturer" />
          <Field label={`${t('model')} *`} keyName="model" />
          <Field label={t('boat_type')} keyName="boat_type" />
          <Field label={t('year')} keyName="year" keyboard="numeric" />
          <Field label={`${t('price')} (EUR)`} keyName="price" keyboard="numeric" />
          <Field label={t('location')} keyName="location" />

          {/* Condition */}
          <Text style={styles.label}>{t('condition')}</Text>
          <View style={styles.condRow}>
            {CONDITIONS.map(c => (
              <TouchableOpacity
                key={c.value}
                testID={`cond-${c.value}`}
                style={[styles.condBtn, form.condition === c.value && styles.condBtnActive]}
                onPress={() => update('condition', c.value)}
              >
                <Text style={[styles.condBtnText, form.condition === c.value && styles.condBtnTextActive]}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Dimensions */}
          <Text style={styles.sectionTitle}>Dimensions</Text>
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={`${t('length')} (m)`} keyName="length_m" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={`${t('width')} (m)`} keyName="width_m" keyboard="numeric" /></View>
          </View>
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={`${t('draft')} (m)`} keyName="draft_m" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={`${t('displacement')} (kg)`} keyName="displacement_kg" keyboard="numeric" /></View>
          </View>
          <Field label={t('hull_material')} keyName="hull_material" />
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={t('cabins')} keyName="cabins" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={t('berths')} keyName="berths" keyboard="numeric" /></View>
          </View>

          {/* Engine */}
          <Text style={styles.sectionTitle}>{t('engine_details')}</Text>
          <Field label={t('engine_type')} keyName="engine_type" />
          <Field label={t('engine_manufacturer')} keyName="engine_manufacturer" />
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={`${t('engine_ps')} (PS)`} keyName="engine_ps" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={`${t('engine_hours')} (h)`} keyName="engine_hours" keyboard="numeric" /></View>
          </View>
          <Field label={t('fuel_type')} keyName="fuel_type" />
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={`${t('max_speed')} (kn)`} keyName="max_speed_knots" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={`${t('cruise_speed')} (kn)`} keyName="cruise_speed_knots" keyboard="numeric" /></View>
          </View>
          <View style={styles.row}>
            <View style={styles.halfField}><Field label={`${t('fuel_capacity')} (L)`} keyName="fuel_capacity_l" keyboard="numeric" /></View>
            <View style={styles.halfField}><Field label={`${t('water_capacity')} (L)`} keyName="water_capacity_l" keyboard="numeric" /></View>
          </View>

          {/* Service */}
          <Text style={styles.sectionTitle}>{t('last_service')}</Text>
          <Field label={t('last_service_date')} keyName="last_service_date" />
          <Field label={t('last_service_details')} keyName="last_service_details" multi />

          {/* Options */}
          <Text style={styles.sectionTitle}>{t('options')}</Text>
          <View style={styles.listInputRow}>
            <TextInput
              testID="option-input"
              style={styles.listInput}
              value={optionInput}
              onChangeText={setOptionInput}
              placeholder={t('add_item')}
              placeholderTextColor={COLORS.textMuted}
              onSubmitEditing={addOption}
            />
            <TouchableOpacity testID="add-option-btn" style={styles.listAddBtn} onPress={addOption}>
              <Ionicons name="add" size={20} color={COLORS.primaryFg} />
            </TouchableOpacity>
          </View>
          <View style={styles.tagList}>
            {form.options.map((o, i) => (
              <TouchableOpacity key={i} style={styles.tag} onPress={() => setForm(p => ({ ...p, options: p.options.filter((_, j) => j !== i) }))}>
                <Text style={styles.tagText}>{o}</Text>
                <Ionicons name="close" size={14} color={COLORS.primary} />
              </TouchableOpacity>
            ))}
          </View>

          {/* Inventory */}
          <Text style={styles.sectionTitle}>{t('inventory')}</Text>
          <View style={styles.listInputRow}>
            <TextInput
              testID="inventory-input"
              style={styles.listInput}
              value={inventoryInput}
              onChangeText={setInventoryInput}
              placeholder={t('add_item')}
              placeholderTextColor={COLORS.textMuted}
              onSubmitEditing={addInventory}
            />
            <TouchableOpacity testID="add-inventory-btn" style={styles.listAddBtn} onPress={addInventory}>
              <Ionicons name="add" size={20} color={COLORS.primaryFg} />
            </TouchableOpacity>
          </View>
          <View style={styles.tagList}>
            {form.inventory.map((item, i) => (
              <TouchableOpacity key={i} style={styles.tag} onPress={() => setForm(p => ({ ...p, inventory: p.inventory.filter((_, j) => j !== i) }))}>
                <Text style={styles.tagText}>{item}</Text>
                <Ionicons name="close" size={14} color={COLORS.primary} />
              </TouchableOpacity>
            ))}
          </View>

          {/* Description */}
          <Text style={styles.sectionTitle}>{t('description')}</Text>
          <Field label="" keyName="description" multi />

          {/* Video */}
          <Field label={`${t('video')} URL`} keyName="video_url" />

          {/* Photos */}
          <Text style={styles.sectionTitle}>{t('photos')}</Text>
          <View style={styles.photoGrid}>
            {existingPhotos.map((p, i) => (
              <View key={p.id || i} style={styles.photoThumb}>
                <Image source={{ uri: p.data }} style={styles.photoImg} />
              </View>
            ))}
            {photos.map((p, i) => (
              <View key={`new-${i}`} style={styles.photoThumb}>
                <Image source={{ uri: p }} style={styles.photoImg} />
                <TouchableOpacity style={styles.photoRemove} onPress={() => setPhotos(prev => prev.filter((_, j) => j !== i))}>
                  <Ionicons name="close-circle" size={22} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity testID="pick-photos-btn" style={styles.addPhotoBtn} onPress={pickPhotos}>
              <Ionicons name="camera-outline" size={28} color={COLORS.primary} />
              <Text style={styles.addPhotoText}>{t('add_photos')}</Text>
            </TouchableOpacity>
          </View>

          {/* Save */}
          <TouchableOpacity testID="save-boat-btn" style={styles.saveBtn} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color={COLORS.primaryFg} /> : (
              <Text style={styles.saveBtnText}>{t('save')}</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  scroll: { padding: 20, paddingBottom: 40 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginTop: 16, marginBottom: 8, letterSpacing: 0.5 },
  field: { marginBottom: 10 },
  label: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4, fontWeight: '500' },
  input: {
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 10, padding: 11, color: COLORS.textPrimary, fontSize: 14,
  },
  multiInput: { minHeight: 70, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  condRow: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  condBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  condBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  condBtnText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  condBtnTextActive: { color: COLORS.primaryFg },
  listInputRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  listInput: {
    flex: 1, backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 10, padding: 10, color: COLORS.textPrimary, fontSize: 14,
  },
  listAddBtn: { width: 42, height: 42, borderRadius: 10, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  tagList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(212,175,55,0.1)',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: COLORS.borderGoldSubtle,
  },
  tagText: { color: COLORS.primary, fontSize: 12 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoThumb: { width: 90, height: 90, borderRadius: 10, overflow: 'hidden', position: 'relative' },
  photoImg: { width: '100%', height: '100%' },
  photoRemove: { position: 'absolute', top: 2, right: 2 },
  addPhotoBtn: {
    width: 90, height: 90, borderRadius: 10, borderWidth: 1.5, borderColor: COLORS.borderGoldSubtle,
    borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center',
  },
  addPhotoText: { color: COLORS.primary, fontSize: 10, marginTop: 2 },
  saveBtn: {
    backgroundColor: COLORS.primary, borderRadius: 25, padding: 16, alignItems: 'center',
    marginTop: 24, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  saveBtnText: { color: COLORS.primaryFg, fontSize: 16, fontWeight: '700' },
});
