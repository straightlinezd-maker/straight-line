import React, { useState, useEffect, useRef } from 'react';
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
  const [condition, setCondition] = useState('used_good');
  const [options, setOptions] = useState<string[]>([]);
  const [inventory, setInventory] = useState<string[]>([]);

  // Store form data in ref - no re-renders when typing
  const f = useRef<Record<string, string>>({
    model: '', manufacturer: '', year: '', length_m: '', width_m: '', draft_m: '',
    displacement_kg: '', fuel_type: '', engine_type: '', engine_manufacturer: '',
    engine_ps: '', engine_hours: '', last_service_date: '', last_service_details: '',
    description: '', price: '', location: '', video_url: '', cabins: '', berths: '',
    max_speed_knots: '', cruise_speed_knots: '', fuel_capacity_l: '', water_capacity_l: '',
    hull_material: '', boat_type: '',
  });

  // Store refs to TextInputs for setting values on edit load
  const inputRefs = useRef<Record<string, TextInput | null>>({});

  useEffect(() => { if (isEditing) loadBoat(); }, []);

  async function loadBoat() {
    setLoading(true);
    try {
      const data = await api.getBoat(params.id!);
      const b = data.boat;
      const vals: Record<string, string> = {
        model: b.model || '', manufacturer: b.manufacturer || '', year: String(b.year || ''),
        length_m: String(b.length_m || ''), width_m: String(b.width_m || ''),
        draft_m: String(b.draft_m || ''), displacement_kg: String(b.displacement_kg || ''),
        fuel_type: b.fuel_type || '', engine_type: b.engine_type || '',
        engine_manufacturer: b.engine_manufacturer || '', engine_ps: String(b.engine_ps || ''),
        engine_hours: String(b.engine_hours || ''), last_service_date: b.last_service_date || '',
        last_service_details: b.last_service_details || '', description: b.description || '',
        price: String(b.price || ''), location: b.location || '', video_url: b.video_url || '',
        cabins: String(b.cabins || ''), berths: String(b.berths || ''),
        max_speed_knots: String(b.max_speed_knots || ''), cruise_speed_knots: String(b.cruise_speed_knots || ''),
        fuel_capacity_l: String(b.fuel_capacity_l || ''), water_capacity_l: String(b.water_capacity_l || ''),
        hull_material: b.hull_material || '', boat_type: b.boat_type || '',
      };
      f.current = vals;
      // Set values in TextInputs
      Object.keys(vals).forEach(k => {
        if (inputRefs.current[k] && vals[k]) {
          inputRefs.current[k]?.setNativeProps({ text: vals[k] });
        }
      });
      setCondition(b.condition || 'used_good');
      setOptions(b.options || []);
      setInventory(b.inventory || []);
      setExistingPhotos(b.photos || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function pickPhotos() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7, base64: true,
    });
    if (!result.canceled) {
      const np = result.assets.filter(a => a.base64).map(a => `data:image/jpeg;base64,${a.base64}`);
      if (photos.length + existingPhotos.length + np.length > 15) {
        Alert.alert(t('error'), 'Maximum 15 photos');
        return;
      }
      setPhotos(prev => [...prev, ...np]);
    }
  }

  async function handleSave() {
    Keyboard.dismiss();
    if (!f.current.model || !f.current.manufacturer) {
      Alert.alert(t('error'), 'Model and Manufacturer are required');
      return;
    }
    setSaving(true);
    try {
      const toNum = (v: string) => v ? Number(v) : null;
      const payload = {
        ...f.current, condition, options, inventory,
        year: toNum(f.current.year), length_m: toNum(f.current.length_m),
        width_m: toNum(f.current.width_m), draft_m: toNum(f.current.draft_m),
        displacement_kg: toNum(f.current.displacement_kg), engine_ps: toNum(f.current.engine_ps),
        engine_hours: toNum(f.current.engine_hours), price: toNum(f.current.price),
        cabins: toNum(f.current.cabins), berths: toNum(f.current.berths),
        max_speed_knots: toNum(f.current.max_speed_knots), cruise_speed_knots: toNum(f.current.cruise_speed_knots),
        fuel_capacity_l: toNum(f.current.fuel_capacity_l), water_capacity_l: toNum(f.current.water_capacity_l),
      };
      let boatId: string;
      if (isEditing) { await api.updateBoat(params.id!, payload); boatId = params.id!; }
      else { const data = await api.createBoat(payload); boatId = data.boat.id; }
      if (photos.length > 0) await api.uploadPhotos(boatId, photos);
      router.back();
    } catch (e: any) { Alert.alert(t('error'), e.message); }
    finally { setSaving(false); }
  }

  function addOption() {
    if (optionInput.trim()) {
      const n = [...options, optionInput.trim()];
      setOptions(n);
      setOptionInput('');
    }
  }
  function addInv() {
    if (inventoryInput.trim()) {
      const n = [...inventory, inventoryInput.trim()];
      setInventory(n);
      setInventoryInput('');
    }
  }

  if (loading) {
    return <SafeAreaView style={st.safe}><View style={st.center}><ActivityIndicator size="large" color={COLORS.primary} /></View></SafeAreaView>;
  }

  // Simple input - same pattern as the test that worked
  const I = (label: string, key: string, kb?: string, multi?: boolean) => (
    <View style={st.field}>
      {label ? <Text style={st.label}>{label}</Text> : null}
      <TextInput
        ref={(r) => { inputRefs.current[key] = r; }}
        testID={`boat-${key}-input`}
        style={[st.input, multi && st.multiInput]}
        defaultValue={f.current[key] || ''}
        onChangeText={(v) => { f.current[key] = v; }}
        placeholder={label.replace(' *', '')}
        placeholderTextColor="#555"
        keyboardType={kb as any || 'default'}
        multiline={multi}
      />
    </View>
  );

  return (
    <SafeAreaView style={st.safe}>
      <View style={st.header}>
        <TouchableOpacity testID="add-boat-back" onPress={() => router.back()} style={st.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={st.headerTitle}>{isEditing ? t('edit_boat') : t('add_boat')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="always">
        <Text style={st.sec}>General</Text>
        {I(`${t('manufacturer')} *`, 'manufacturer')}
        {I(`${t('model')} *`, 'model')}
        {I(t('boat_type'), 'boat_type')}
        {I(t('year'), 'year', 'numeric')}
        {I(`${t('price')} (EUR)`, 'price', 'numeric')}
        {I(t('location'), 'location')}

        <Text style={st.label}>{t('condition')}</Text>
        <View style={st.condRow}>
          {CONDITIONS.map(c => (
            <TouchableOpacity key={c.value} testID={`cond-${c.value}`}
              style={[st.condBtn, condition === c.value && st.condActive]}
              onPress={() => setCondition(c.value)}>
              <Text style={[st.condText, condition === c.value && st.condTextActive]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={st.sec}>Dimensions</Text>
        <View style={st.row}>
          <View style={st.half}>{I(`${t('length')} (m)`, 'length_m', 'numeric')}</View>
          <View style={st.half}>{I(`${t('width')} (m)`, 'width_m', 'numeric')}</View>
        </View>
        <View style={st.row}>
          <View style={st.half}>{I(`${t('draft')} (m)`, 'draft_m', 'numeric')}</View>
          <View style={st.half}>{I(`${t('displacement')} (kg)`, 'displacement_kg', 'numeric')}</View>
        </View>
        {I(t('hull_material'), 'hull_material')}
        <View style={st.row}>
          <View style={st.half}>{I(t('cabins'), 'cabins', 'numeric')}</View>
          <View style={st.half}>{I(t('berths'), 'berths', 'numeric')}</View>
        </View>

        <Text style={st.sec}>{t('engine_details')}</Text>
        {I(t('engine_type'), 'engine_type')}
        {I(t('engine_manufacturer'), 'engine_manufacturer')}
        <View style={st.row}>
          <View style={st.half}>{I(`${t('engine_ps')} (PS)`, 'engine_ps', 'numeric')}</View>
          <View style={st.half}>{I(`${t('engine_hours')} (h)`, 'engine_hours', 'numeric')}</View>
        </View>
        {I(t('fuel_type'), 'fuel_type')}
        <View style={st.row}>
          <View style={st.half}>{I(`${t('max_speed')} (kn)`, 'max_speed_knots', 'numeric')}</View>
          <View style={st.half}>{I(`${t('cruise_speed')} (kn)`, 'cruise_speed_knots', 'numeric')}</View>
        </View>
        <View style={st.row}>
          <View style={st.half}>{I(`${t('fuel_capacity')} (L)`, 'fuel_capacity_l', 'numeric')}</View>
          <View style={st.half}>{I(`${t('water_capacity')} (L)`, 'water_capacity_l', 'numeric')}</View>
        </View>

        <Text style={st.sec}>{t('last_service')}</Text>
        {I(t('last_service_date'), 'last_service_date')}
        {I(t('last_service_details'), 'last_service_details', undefined, true)}

        <Text style={st.sec}>{t('options')}</Text>
        <View style={st.listRow}>
          <TextInput style={st.listInput} value={optionInput} onChangeText={setOptionInput}
            placeholder={t('add_item')} placeholderTextColor="#555" onSubmitEditing={addOption} />
          <TouchableOpacity testID="add-option-btn" style={st.listAddBtn} onPress={addOption}>
            <Ionicons name="add" size={20} color="#000" />
          </TouchableOpacity>
        </View>
        <View style={st.tagList}>
          {options.map((o, i) => (
            <TouchableOpacity key={`o-${i}`} style={st.tag} onPress={() => setOptions(options.filter((_, j) => j !== i))}>
              <Text style={st.tagText}>{o}</Text>
              <Ionicons name="close" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={st.sec}>{t('inventory')}</Text>
        <View style={st.listRow}>
          <TextInput style={st.listInput} value={inventoryInput} onChangeText={setInventoryInput}
            placeholder={t('add_item')} placeholderTextColor="#555" onSubmitEditing={addInv} />
          <TouchableOpacity testID="add-inventory-btn" style={st.listAddBtn} onPress={addInv}>
            <Ionicons name="add" size={20} color="#000" />
          </TouchableOpacity>
        </View>
        <View style={st.tagList}>
          {inventory.map((item, i) => (
            <TouchableOpacity key={`i-${i}`} style={st.tag} onPress={() => setInventory(inventory.filter((_, j) => j !== i))}>
              <Text style={st.tagText}>{item}</Text>
              <Ionicons name="close" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={st.sec}>{t('description')}</Text>
        {I('', 'description', undefined, true)}

        {I(`${t('video')} URL`, 'video_url')}

        <Text style={st.sec}>{t('photos')}</Text>
        <View style={st.photoGrid}>
          {existingPhotos.map((p, i) => (
            <View key={p.id || i} style={st.photoThumb}>
              <Image source={{ uri: p.data }} style={st.photoImg} />
            </View>
          ))}
          {photos.map((p, i) => (
            <View key={`n-${i}`} style={st.photoThumb}>
              <Image source={{ uri: p }} style={st.photoImg} />
              <TouchableOpacity style={st.photoRm} onPress={() => setPhotos(photos.filter((_, j) => j !== i))}>
                <Ionicons name="close-circle" size={22} color={COLORS.error} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity testID="pick-photos-btn" style={st.addPhoto} onPress={pickPhotos}>
            <Ionicons name="camera-outline" size={28} color={COLORS.primary} />
            <Text style={st.addPhotoText}>{t('add_photos')}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity testID="save-boat-btn" style={st.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#000" /> : <Text style={st.saveBtnText}>{t('save')}</Text>}
        </TouchableOpacity>

        <View style={{ height: 60 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#222' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: '#fff', textAlign: 'center' },
  scroll: { padding: 20, paddingBottom: 40 },
  sec: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginTop: 16, marginBottom: 8 },
  field: { marginBottom: 10 },
  label: { fontSize: 12, color: '#999', marginBottom: 4, fontWeight: '500' },
  input: { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#333', borderRadius: 10, padding: 12, color: '#fff', fontSize: 14 },
  multiInput: { minHeight: 70, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  condRow: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  condBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#333' },
  condActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  condText: { fontSize: 12, color: '#999', fontWeight: '500' },
  condTextActive: { color: '#000' },
  listRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  listInput: { flex: 1, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#333', borderRadius: 10, padding: 10, color: '#fff', fontSize: 14 },
  listAddBtn: { width: 42, height: 42, borderRadius: 10, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  tagList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(212,175,55,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(212,175,55,0.2)' },
  tagText: { color: COLORS.primary, fontSize: 12 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoThumb: { width: 90, height: 90, borderRadius: 10, overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoRm: { position: 'absolute', top: 2, right: 2 },
  addPhoto: { width: 90, height: 90, borderRadius: 10, borderWidth: 1.5, borderColor: 'rgba(212,175,55,0.3)', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center' },
  addPhotoText: { color: COLORS.primary, fontSize: 10, marginTop: 2 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 25, padding: 16, alignItems: 'center', marginTop: 24 },
  saveBtnText: { color: '#000', fontSize: 16, fontWeight: '700' },
});
