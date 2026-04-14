import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Image, Keyboard } from 'react-native';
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

  // Use a ref to store form data - NO state re-renders during typing
  const formRef = useRef({
    model: '', manufacturer: '', year: '', length_m: '', width_m: '', draft_m: '',
    displacement_kg: '', fuel_type: '', engine_type: '', engine_manufacturer: '',
    engine_ps: '', engine_hours: '', condition: 'used_good', options: [] as string[],
    inventory: [] as string[], last_service_date: '', last_service_details: '',
    description: '', price: '', location: '', video_url: '', cabins: '', berths: '',
    max_speed_knots: '', cruise_speed_knots: '', fuel_capacity_l: '', water_capacity_l: '',
    hull_material: '', boat_type: '',
  });

  // Only used for condition buttons and tags (need re-render)
  const [condition, setCondition] = useState('used_good');
  const [options, setOptions] = useState<string[]>([]);
  const [inventory, setInventory] = useState<string[]>([]);

  useEffect(() => { if (isEditing) loadBoat(); }, []);

  async function loadBoat() {
    setLoading(true);
    try {
      const data = await api.getBoat(params.id!);
      const b = data.boat;
      formRef.current = {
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
      };
      setCondition(b.condition || 'used_good');
      setOptions(b.options || []);
      setInventory(b.inventory || []);
      setExistingPhotos(b.photos || []);
      // Force re-render to show loaded data
      setLoading(false);
    } catch (e) { console.error(e); setLoading(false); }
  }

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
    Keyboard.dismiss();
    const form = formRef.current;
    form.condition = condition;
    form.options = options;
    form.inventory = inventory;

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
      const newOpts = [...options, optionInput.trim()];
      setOptions(newOpts);
      formRef.current.options = newOpts;
      setOptionInput('');
    }
  }

  function addInventoryItem() {
    if (inventoryInput.trim()) {
      const newInv = [...inventory, inventoryInput.trim()];
      setInventory(newInv);
      formRef.current.inventory = newInv;
      setInventoryInput('');
    }
  }

  if (loading) {
    return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View></SafeAreaView>;
  }

  // Simple input that writes directly to ref - ZERO re-renders
  const F = (label: string, key: string, kb?: string, multi?: boolean) => (
    <View style={s.field} key={key}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        testID={`boat-${key}-input`}
        style={[s.input, multi && s.multiInput]}
        defaultValue={formRef.current[key as keyof typeof formRef.current] as string}
        onChangeText={(v) => { (formRef.current as any)[key] = v; }}
        placeholderTextColor={COLORS.textMuted}
        keyboardType={kb as any || 'default'}
        multiline={multi}
        blurOnSubmit={false}
      />
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="add-boat-back" onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{isEditing ? t('edit_boat') : t('add_boat')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="always" keyboardDismissMode="none">
        {/* General */}
        <Text style={s.section}>General</Text>
        {F(`${t('manufacturer')} *`, 'manufacturer')}
        {F(`${t('model')} *`, 'model')}
        {F(t('boat_type'), 'boat_type')}
        {F(t('year'), 'year', 'numeric')}
        {F(`${t('price')} (EUR)`, 'price', 'numeric')}
        {F(t('location'), 'location')}

        {/* Condition */}
        <Text style={s.label}>{t('condition')}</Text>
        <View style={s.condRow}>
          {CONDITIONS.map(c => (
            <TouchableOpacity
              key={c.value}
              testID={`cond-${c.value}`}
              style={[s.condBtn, condition === c.value && s.condBtnActive]}
              onPress={() => { setCondition(c.value); formRef.current.condition = c.value; }}
            >
              <Text style={[s.condBtnText, condition === c.value && s.condBtnTextActive]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dimensions */}
        <Text style={s.section}>Dimensions</Text>
        <View style={s.row}>
          <View style={s.half}>{F(`${t('length')} (m)`, 'length_m', 'numeric')}</View>
          <View style={s.half}>{F(`${t('width')} (m)`, 'width_m', 'numeric')}</View>
        </View>
        <View style={s.row}>
          <View style={s.half}>{F(`${t('draft')} (m)`, 'draft_m', 'numeric')}</View>
          <View style={s.half}>{F(`${t('displacement')} (kg)`, 'displacement_kg', 'numeric')}</View>
        </View>
        {F(t('hull_material'), 'hull_material')}
        <View style={s.row}>
          <View style={s.half}>{F(t('cabins'), 'cabins', 'numeric')}</View>
          <View style={s.half}>{F(t('berths'), 'berths', 'numeric')}</View>
        </View>

        {/* Engine */}
        <Text style={s.section}>{t('engine_details')}</Text>
        {F(t('engine_type'), 'engine_type')}
        {F(t('engine_manufacturer'), 'engine_manufacturer')}
        <View style={s.row}>
          <View style={s.half}>{F(`${t('engine_ps')} (PS)`, 'engine_ps', 'numeric')}</View>
          <View style={s.half}>{F(`${t('engine_hours')} (h)`, 'engine_hours', 'numeric')}</View>
        </View>
        {F(t('fuel_type'), 'fuel_type')}
        <View style={s.row}>
          <View style={s.half}>{F(`${t('max_speed')} (kn)`, 'max_speed_knots', 'numeric')}</View>
          <View style={s.half}>{F(`${t('cruise_speed')} (kn)`, 'cruise_speed_knots', 'numeric')}</View>
        </View>
        <View style={s.row}>
          <View style={s.half}>{F(`${t('fuel_capacity')} (L)`, 'fuel_capacity_l', 'numeric')}</View>
          <View style={s.half}>{F(`${t('water_capacity')} (L)`, 'water_capacity_l', 'numeric')}</View>
        </View>

        {/* Service */}
        <Text style={s.section}>{t('last_service')}</Text>
        {F(t('last_service_date'), 'last_service_date')}
        {F(t('last_service_details'), 'last_service_details', undefined, true)}

        {/* Options */}
        <Text style={s.section}>{t('options')}</Text>
        <View style={s.listRow}>
          <TextInput
            testID="option-input"
            style={s.listInput}
            value={optionInput}
            onChangeText={setOptionInput}
            placeholder={t('add_item')}
            placeholderTextColor={COLORS.textMuted}
            onSubmitEditing={addOption}
            blurOnSubmit={false}
          />
          <TouchableOpacity testID="add-option-btn" style={s.listAddBtn} onPress={addOption}>
            <Ionicons name="add" size={20} color={COLORS.primaryFg} />
          </TouchableOpacity>
        </View>
        <View style={s.tagList}>
          {options.map((o, i) => (
            <TouchableOpacity key={`${o}-${i}`} style={s.tag} onPress={() => {
              const newOpts = options.filter((_, j) => j !== i);
              setOptions(newOpts);
              formRef.current.options = newOpts;
            }}>
              <Text style={s.tagText}>{o}</Text>
              <Ionicons name="close" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Inventory */}
        <Text style={s.section}>{t('inventory')}</Text>
        <View style={s.listRow}>
          <TextInput
            testID="inventory-input"
            style={s.listInput}
            value={inventoryInput}
            onChangeText={setInventoryInput}
            placeholder={t('add_item')}
            placeholderTextColor={COLORS.textMuted}
            onSubmitEditing={addInventoryItem}
            blurOnSubmit={false}
          />
          <TouchableOpacity testID="add-inventory-btn" style={s.listAddBtn} onPress={addInventoryItem}>
            <Ionicons name="add" size={20} color={COLORS.primaryFg} />
          </TouchableOpacity>
        </View>
        <View style={s.tagList}>
          {inventory.map((item, i) => (
            <TouchableOpacity key={`${item}-${i}`} style={s.tag} onPress={() => {
              const newInv = inventory.filter((_, j) => j !== i);
              setInventory(newInv);
              formRef.current.inventory = newInv;
            }}>
              <Text style={s.tagText}>{item}</Text>
              <Ionicons name="close" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Description */}
        <Text style={s.section}>{t('description')}</Text>
        {F('', 'description', undefined, true)}

        {/* Video */}
        {F(`${t('video')} URL`, 'video_url')}

        {/* Photos */}
        <Text style={s.section}>{t('photos')}</Text>
        <View style={s.photoGrid}>
          {existingPhotos.map((p, i) => (
            <View key={p.id || i} style={s.photoThumb}>
              <Image source={{ uri: p.data }} style={s.photoImg} />
            </View>
          ))}
          {photos.map((p, i) => (
            <View key={`new-${i}`} style={s.photoThumb}>
              <Image source={{ uri: p }} style={s.photoImg} />
              <TouchableOpacity style={s.photoRemove} onPress={() => setPhotos(prev => prev.filter((_, j) => j !== i))}>
                <Ionicons name="close-circle" size={22} color={COLORS.error} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity testID="pick-photos-btn" style={s.addPhotoBtn} onPress={pickPhotos}>
            <Ionicons name="camera-outline" size={28} color={COLORS.primary} />
            <Text style={s.addPhotoText}>{t('add_photos')}</Text>
          </TouchableOpacity>
        </View>

        {/* Save */}
        <TouchableOpacity testID="save-boat-btn" style={s.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color={COLORS.primaryFg} /> : (
            <Text style={s.saveBtnText}>{t('save')}</Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 60 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  scroll: { padding: 20, paddingBottom: 40 },
  section: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginTop: 16, marginBottom: 8, letterSpacing: 0.5 },
  field: { marginBottom: 10 },
  label: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4, fontWeight: '500' },
  input: {
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 10, padding: 11, color: COLORS.textPrimary, fontSize: 14,
  },
  multiInput: { minHeight: 70, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  condRow: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  condBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
  },
  condBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  condBtnText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  condBtnTextActive: { color: COLORS.primaryFg },
  listRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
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
    backgroundColor: COLORS.primary, borderRadius: 25, padding: 16, alignItems: 'center', marginTop: 24,
  },
  saveBtnText: { color: COLORS.primaryFg, fontSize: 16, fontWeight: '700' },
});
