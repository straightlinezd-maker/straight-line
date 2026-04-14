import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/contexts/AuthContext';
import { useLanguage } from '../src/contexts/LanguageContext';
import { COLORS } from '../src/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '', confirm_password: '', first_name: '', last_name: '', phone: '', address: '', city: '', country: '', company: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  function update(key: string, val: string) { setForm(p => ({ ...p, [key]: val })); }

  async function handleRegister() {
    if (!form.email || !form.password || !form.first_name || !form.last_name) {
      setError('Please fill in required fields');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { confirm_password, ...data } = form;
      const msg = await register(data);
      setSuccess(msg || t('registration_success'));
    } catch (e: any) {
      setError(e.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}><Text style={styles.successEmoji}>✓</Text></View>
          <Text style={styles.successTitle}>{t('pending_title')}</Text>
          <Text style={styles.successText}>{t('pending_message')}</Text>
          <TouchableOpacity testID="goto-login-from-success" style={styles.button} onPress={() => router.replace('/login')}>
            <Text style={styles.buttonText}>{t('login')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const fields = [
    { key: 'first_name', label: t('first_name'), required: true },
    { key: 'last_name', label: t('last_name'), required: true },
    { key: 'email', label: t('email'), required: true, keyboard: 'email-address' as const },
    { key: 'password', label: t('password'), required: true, secure: true },
    { key: 'confirm_password', label: t('confirm_password'), required: true, secure: true },
    { key: 'phone', label: t('phone'), keyboard: 'phone-pad' as const },
    { key: 'address', label: t('address') },
    { key: 'city', label: t('city') },
    { key: 'country', label: t('country') },
    { key: 'company', label: `${t('company')} (${t('optional')})` },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{t('register_title')}</Text>
          <Text style={styles.subtitle}>{t('register_subtitle')}</Text>

          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

          {fields.map(f => (
            <View key={f.key} style={styles.inputGroup}>
              <Text style={styles.label}>{f.label}{f.required ? ' *' : ''}</Text>
              <TextInput
                testID={`register-${f.key}-input`}
                style={styles.input}
                value={(form as any)[f.key]}
                onChangeText={v => update(f.key, v)}
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={f.secure}
                keyboardType={f.keyboard || 'default'}
                autoCapitalize={f.key === 'email' ? 'none' : 'words'}
              />
            </View>
          ))}

          <TouchableOpacity testID="register-submit-btn" style={styles.button} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color={COLORS.primaryFg} /> : <Text style={styles.buttonText}>{t('register')}</Text>}
          </TouchableOpacity>

          <TouchableOpacity testID="goto-login-btn" onPress={() => router.push('/login')} style={styles.linkBtn}>
            <Text style={styles.linkText}>{t('have_account')} <Text style={styles.linkHighlight}>{t('login')}</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 24 },
  errorBox: { backgroundColor: 'rgba(211,47,47,0.15)', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(211,47,47,0.3)' },
  errorText: { color: COLORS.error, fontSize: 13, textAlign: 'center' },
  inputGroup: { marginBottom: 12 },
  label: { color: COLORS.textSecondary, fontSize: 12, marginBottom: 4, fontWeight: '500' },
  input: {
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 12, padding: 12, color: COLORS.textPrimary, fontSize: 14,
  },
  button: {
    backgroundColor: COLORS.primary, borderRadius: 25, padding: 16, alignItems: 'center',
    marginTop: 12, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  buttonText: { color: COLORS.primaryFg, fontSize: 16, fontWeight: '700' },
  linkBtn: { marginTop: 16, alignItems: 'center', paddingBottom: 20 },
  linkText: { color: COLORS.textSecondary, fontSize: 14 },
  linkHighlight: { color: COLORS.primary, fontWeight: '600' },
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  successIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(46,125,50,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  successEmoji: { fontSize: 36, color: COLORS.success },
  successTitle: { fontSize: 24, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 12, textAlign: 'center' },
  successText: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
});
