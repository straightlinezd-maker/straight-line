import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { COLORS } from '../src/theme';

export default function IndexScreen() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.replace('/(tabs)/boats');
      } else {
        router.replace('/login');
      }
    }
  }, [user, loading]);

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <View style={styles.oval}>
          <Text style={styles.stars}>★ ★ ★ ★ ★</Text>
          <Text style={styles.logoText}>STRAIGHT LINE</Text>
          <Text style={styles.subText}>⛵</Text>
        </View>
      </View>
      <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 32 }} />
      <Text style={styles.loadingText}>Loading...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' },
  logoContainer: { alignItems: 'center' },
  oval: {
    width: 200, height: 110, borderRadius: 100, borderWidth: 2, borderColor: COLORS.primary,
    backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center', padding: 8,
  },
  stars: { color: COLORS.primary, fontSize: 14, letterSpacing: 4, marginBottom: 4 },
  logoText: { color: COLORS.primary, fontSize: 18, fontWeight: '700', letterSpacing: 2 },
  subText: { color: COLORS.primary, fontSize: 24, marginTop: 4 },
  loadingText: { color: COLORS.textMuted, fontSize: 14, marginTop: 12 },
});
