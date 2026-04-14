import { View, TextInput, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function AddBoatScreen() {
  return (
    <SafeAreaView style={st.safe}>
      <View style={st.header}>
        <TouchableOpacity onPress={() => useRouter().back()} style={st.back}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={st.title}>Test Keyboard</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.body} keyboardShouldPersistTaps="always">
        <Text style={st.label}>Test 1 - Simple TextInput:</Text>
        <TextInput
          style={st.input}
          placeholder="Tapez ici..."
          placeholderTextColor="#666"
        />

        <Text style={st.label}>Test 2 - With defaultValue:</Text>
        <TextInput
          style={st.input}
          defaultValue=""
          placeholder="Tapez ici aussi..."
          placeholderTextColor="#666"
        />

        <Text style={st.label}>Test 3 - Multiline:</Text>
        <TextInput
          style={[st.input, { minHeight: 80 }]}
          placeholder="Description..."
          placeholderTextColor="#666"
          multiline
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#050505' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#222' },
  back: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: '700', marginLeft: 8 },
  body: { padding: 20 },
  label: { color: '#D4AF37', fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1A1A1A', color: '#fff', padding: 15, borderRadius: 10, fontSize: 16, borderWidth: 1, borderColor: '#333' },
});
