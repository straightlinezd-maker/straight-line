import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/contexts/AuthContext';
import { useLanguage } from '../src/contexts/LanguageContext';
import { COLORS } from '../src/theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.replace('/(tabs)/boats');
    } catch (e: any) {
      setError(e.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.logoContainer}>
            <View style={styles.oval}>
              <Text style={styles.stars}>★ ★ ★ ★ ★</Text>
              <Text style={styles.logoText}>STRAIGHT LINE</Text>
              <Text style={styles.boatIcon}>⛵</Text>
            </View>
          </View>

          <Text style={styles.title}>{t('login_title')}</Text>
          <Text style={styles.subtitle}>{t('login_subtitle')}</Text>

          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('email')}</Text>
            <TextInput
              testID="login-email-input"
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="email@example.com"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('password')}</Text>
            <TextInput
              testID="login-password-input"
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry
            />
          </View>

          <TouchableOpacity testID="login-submit-btn" style={styles.button} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color={COLORS.primaryFg} /> : <Text style={styles.buttonText}>{t('login')}</Text>}
          </TouchableOpacity>

          <TouchableOpacity testID="goto-register-btn" onPress={() => router.push('/register')} style={styles.linkBtn}>
            <Text style={styles.linkText}>{t('no_account')} <Text style={styles.linkHighlight}>{t('register')}</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 40 },
  logoContainer: { alignItems: 'center', marginBottom: 32 },
  oval: {
    width: 160, height: 90, borderRadius: 80, borderWidth: 2, borderColor: COLORS.primary,
    backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center',
  },
  stars: { color: COLORS.primary, fontSize: 10, letterSpacing: 3 },
  logoText: { color: COLORS.primary, fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  boatIcon: { color: COLORS.primary, fontSize: 18, marginTop: 2 },
  title: { fontSize: 28, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 24 },
  errorBox: { backgroundColor: 'rgba(211,47,47,0.15)', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(211,47,47,0.3)' },
  errorText: { color: COLORS.error, fontSize: 13, textAlign: 'center' },
  inputGroup: { marginBottom: 16 },
  label: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 6, fontWeight: '500' },
  input: {
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.borderSubtle,
    borderRadius: 12, padding: 14, color: COLORS.textPrimary, fontSize: 15,
  },
  button: {
    backgroundColor: COLORS.primary, borderRadius: 25, padding: 16, alignItems: 'center',
    marginTop: 8, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  buttonText: { color: COLORS.primaryFg, fontSize: 16, fontWeight: '700' },
  linkBtn: { marginTop: 20, alignItems: 'center' },
  linkText: { color: COLORS.textSecondary, fontSize: 14 },
  linkHighlight: { color: COLORS.primary, fontWeight: '600' },
});
