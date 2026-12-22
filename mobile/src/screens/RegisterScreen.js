import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const SPORTS = ["Football", "Basketball", "Volleyball", "Cricket", "Tennis", "Badminton", "Hockey"];

export default function RegisterScreen({ navigation }) {
  const { theme } = useTheme();
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sport, setSport] = useState("Football");
  const [position, setPosition] = useState("Midfielder");
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      Alert.alert("Validation Error", "Enter your name, valid email, and a password (6+ chars).");
      return;
    }
    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        sport,
        position: position.trim() || "Player",
      });
    } catch (err) {
      Alert.alert("Registration Failed", err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.title, { color: theme.text }]}>Create Athlete Account</Text>
      <Text style={[styles.sub, { color: theme.textSecondary }]}>
        Syncs seamlessly with your SportIQ web profile
      </Text>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Full Name</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="e.g. Alex Morgan"
          placeholderTextColor={theme.textSecondary}
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={[styles.label, { color: theme.textSecondary }]}>Email</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="athlete@sportiq.ai"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <Text style={[styles.label, { color: theme.textSecondary }]}>Password (min 6 chars)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="••••••••"
          placeholderTextColor={theme.textSecondary}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <Text style={[styles.label, { color: theme.textSecondary }]}>Primary Sport</Text>
        <View style={styles.chipWrap}>
          {SPORTS.map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setSport(s)}
              style={[
                styles.chip,
                {
                  backgroundColor: sport === s ? theme.primary : theme.cardAlt,
                  borderColor: sport === s ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={{ color: sport === s ? "#090e1a" : theme.text, fontWeight: "700", fontSize: 12 }}>
                {s}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.label, { color: theme.textSecondary }]}>Position</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="e.g. Striker, Point Guard, Setter"
          placeholderTextColor={theme.textSecondary}
          value={position}
          onChangeText={setPosition}
        />

        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: theme.primary }]}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#090e1a" /> : <Text style={styles.submitText}>Create Account</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.switchBtn}>
          <Text style={{ color: theme.textSecondary }}>
            Already registered? <Text style={{ color: theme.primary, fontWeight: "700" }}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60 },
  title: { fontSize: 26, fontWeight: "800" },
  sub: { fontSize: 14, marginTop: 4, marginBottom: 20 },
  card: { padding: 20, borderRadius: 18, borderWidth: 1 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 12 },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  submitBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 12, alignItems: "center" },
  submitText: { color: "#090e1a", fontSize: 16, fontWeight: "800" },
  switchBtn: { marginTop: 16, alignItems: "center" },
});
