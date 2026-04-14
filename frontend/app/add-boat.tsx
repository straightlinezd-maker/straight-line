import React, { useState, useEffect, useCallback, memo, useRef } from 'react';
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

// Each field manages its OWN local state - parent never re-renders during typing
const FormField = memo(function FormField({ label, fieldKey, initialValue, onBlurUpdate, testID, keyboard, multi }: {
  label: string; fieldKey: string; initialValue: string; onBlurUpdate: (key: string, val: string) => void;
  testID: string; keyboard?: any; multi?: boolean;
}) {
  const [localValue, setLocalValue] = useState(initialValue);
  
  // Sync if parent resets the form (e.g. loading edit data)
  useEffect(() => {
    setLocalValue(initialValue);
  }, [initialValue]);

  return (
    <View style={fieldStyles.field}>
      {label ? <Text style={fieldStyles.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        style={[fieldStyles.input, multi && fieldStyles.multiInput]}
        value={localValue}
        onChangeText={setLocalValue}
        onBlur={() => onBlurUpdate(fieldKey, localValue)}
        onEndEditing={() => onBlurUpdate(fieldKey, localValue)}
        placeholderTextColor={COLORS.textMuted}
        keyboardType={keyboard || 'default'}
        multiline={multi}
        blurOnSubmit={false}
      />
    </View>
  );
});

const fieldStyles = StyleSheet.create({
  field: { marginBottom: 10 },
  label: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4, fontWeight: '500' },
  input: {
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 10, padding: 11, color: COLORS.textPrimary, fontSize: 14,
  },
  multiInput: { minHeight: 70, textAlignVertical: 'top' },
});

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

  const update = useCallback((key: string, val: string) => {
    setForm(p => ({ ...p, [key]: val }));
  }, []);

  // Stable ref for update function to prevent child re-renders
  const updateRef = useRef(update);
  updateRef.current = update;
  const stableUpdate = useCallback((key: string, val: string) => {
    updateRef.current(key, val);
  }, []);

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
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="always" keyboardDismissMode="none">
          {/* Basic */}
          <Text style={styles.sectionTitle}>General</Text>
          <FormField label={`${t('manufacturer')} *`} fieldKey="manufacturer" initialValue={form.manufacturer} onBlurUpdate={stableUpdate} testID="boat-manufacturer-input" />
          <FormField label={`${t('model')} *`} fieldKey="model" initialValue={form.model} onBlurUpdate={stableUpdate} testID="boat-model-input" />
          <FormField label={t('boat_type')} fieldKey="boat_type" initialValue={form.boat_type} onBlurUpdate={stableUpdate} testID="boat-boat_type-input" />
          <FormField label={t('year')} fieldKey="year" initialValue={form.year} onBlurUpdate={stableUpdate} testID="boat-year-input" keyboard="numeric" />
          <FormField label={`${t('price')} (EUR)`} fieldKey="price" initialValue={form.price} onBlurUpdate={stableUpdate} testID="boat-price-input" keyboard="numeric" />
          <FormField label={t('location')} fieldKey="location" initialValue={form.location} onBlurUpdate={stableUpdate} testID="boat-location-input" />

          {/* Condition */}
          <Text style={fieldStyles.label}>{t('condition')}</Text>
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
            <View style={styles.halfField}>
              <FormField label={`${t('length')} (m)`} fieldKey="length_m" initialValue={form.length_m} onBlurUpdate={stableUpdate} testID="boat-length_m-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={`${t('width')} (m)`} fieldKey="width_m" initialValue={form.width_m} onBlurUpdate={stableUpdate} testID="boat-width_m-input" keyboard="numeric" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormField label={`${t('draft')} (m)`} fieldKey="draft_m" initialValue={form.draft_m} onBlurUpdate={stableUpdate} testID="boat-draft_m-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={`${t('displacement')} (kg)`} fieldKey="displacement_kg" initialValue={form.displacement_kg} onBlurUpdate={stableUpdate} testID="boat-displacement_kg-input" keyboard="numeric" />
            </View>
          </View>
          <FormField label={t('hull_material')} fieldKey="hull_material" initialValue={form.hull_material} onBlurUpdate={stableUpdate} testID="boat-hull_material-input" />
          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormField label={t('cabins')} fieldKey="cabins" initialValue={form.cabins} onBlurUpdate={stableUpdate} testID="boat-cabins-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={t('berths')} fieldKey="berths" initialValue={form.berths} onBlurUpdate={stableUpdate} testID="boat-berths-input" keyboard="numeric" />
            </View>
          </View>

          {/* Engine */}
          <Text style={styles.sectionTitle}>{t('engine_details')}</Text>
          <FormField label={t('engine_type')} fieldKey="engine_type" initialValue={form.engine_type} onBlurUpdate={stableUpdate} testID="boat-engine_type-input" />
          <FormField label={t('engine_manufacturer')} fieldKey="engine_manufacturer" initialValue={form.engine_manufacturer} onBlurUpdate={stableUpdate} testID="boat-engine_manufacturer-input" />
          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormField label={`${t('engine_ps')} (PS)`} fieldKey="engine_ps" initialValue={form.engine_ps} onBlurUpdate={stableUpdate} testID="boat-engine_ps-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={`${t('engine_hours')} (h)`} fieldKey="engine_hours" initialValue={form.engine_hours} onBlurUpdate={stableUpdate} testID="boat-engine_hours-input" keyboard="numeric" />
            </View>
          </View>
          <FormField label={t('fuel_type')} fieldKey="fuel_type" initialValue={form.fuel_type} onBlurUpdate={stableUpdate} testID="boat-fuel_type-input" />
          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormField label={`${t('max_speed')} (kn)`} fieldKey="max_speed_knots" initialValue={form.max_speed_knots} onBlurUpdate={stableUpdate} testID="boat-max_speed_knots-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={`${t('cruise_speed')} (kn)`} fieldKey="cruise_speed_knots" initialValue={form.cruise_speed_knots} onBlurUpdate={stableUpdate} testID="boat-cruise_speed_knots-input" keyboard="numeric" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormField label={`${t('fuel_capacity')} (L)`} fieldKey="fuel_capacity_l" initialValue={form.fuel_capacity_l} onBlurUpdate={stableUpdate} testID="boat-fuel_capacity_l-input" keyboard="numeric" />
            </View>
            <View style={styles.halfField}>
              <FormField label={`${t('water_capacity')} (L)`} fieldKey="water_capacity_l" initialValue={form.water_capacity_l} onBlurUpdate={stableUpdate} testID="boat-water_capacity_l-input" keyboard="numeric" />
            </View>
          </View>

          {/* Service */}
          <Text style={styles.sectionTitle}>{t('last_service')}</Text>
          <FormField label={t('last_service_date')} fieldKey="last_service_date" initialValue={form.last_service_date} onBlurUpdate={stableUpdate} testID="boat-last_service_date-input" />
          <FormField label={t('last_service_details')} fieldKey="last_service_details" initialValue={form.last_service_details} onBlurUpdate={stableUpdate} testID="boat-last_service_details-input" multi />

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
          <FormField label="" fieldKey="description" initialValue={form.description} onBlurUpdate={stableUpdate} testID="boat-description-input" multi />

          {/* Video */}
          <FormField label={`${t('video')} URL`} fieldKey="video_url" initialValue={form.video_url} onBlurUpdate={stableUpdate} testID="boat-video_url-input" />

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
    marginTop: 24,
  },
  saveBtnText: { color: COLORS.primaryFg, fontSize: 16, fontWeight: '700' },
});
