import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/apiClient";

export default function LoginScreen({ navigation }) {
  const { theme } = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert("Missing Fields", "Please enter both email and password.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      Alert.alert("Login Failed", err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      Alert.alert("Enter Email", "Please enter your email address first, then tap Forgot Password.");
      return;
    }
    try {
      const res = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      Alert.alert("Password Reset", res.message);
    } catch (err) {
      Alert.alert("Error", err.message);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: theme.bg }]}
    >
      <View style={styles.header}>
        <Text style={[styles.logo, { color: theme.primary }]}>SPORTIQ</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          AI Sports Performance & Analytics
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Welcome Back</Text>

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

        <Text style={[styles.label, { color: theme.textSecondary }]}>Password</Text>
        <View style={styles.pwdRow}>
          <TextInput
            style={[
              styles.input,
              { flex: 1, backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
            ]}
            placeholder="••••••••"
            placeholderTextColor={theme.textSecondary}
            secureTextEntry={!showPwd}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPwd(!showPwd)}>
            <Ionicons name={showPwd ? "eye-off" : "eye"} size={20} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotBtn}>
          <Text style={[styles.forgotText, { color: theme.primary }]}>Forgot Password?</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: theme.primary }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#090e1a" />
          ) : (
            <Text style={styles.submitText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("Register")} style={styles.switchBtn}>
          <Text style={{ color: theme.textSecondary }}>
            Don't have an account?{" "}
            <Text style={{ color: theme.primary, fontWeight: "700" }}>Create Account</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 20 },
  header: { alignItems: "center", marginBottom: 28 },
  logo: { fontSize: 32, fontWeight: "900", letterSpacing: 3 },
  subtitle: { fontSize: 13, marginTop: 4 },
  card: { padding: 22, borderRadius: 18, borderWidth: 1 },
  cardTitle: { fontSize: 22, fontWeight: "800", marginBottom: 18 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  pwdRow: { flexDirection: "row", alignItems: "center" },
  eyeBtn: { position: "absolute", right: 12 },
  forgotBtn: { alignSelf: "flex-end", marginTop: 10 },
  forgotText: { fontSize: 13, fontWeight: "600" },
  submitBtn: { marginTop: 20, paddingVertical: 15, borderRadius: 12, alignItems: "center" },
  submitText: { color: "#090e1a", fontSize: 16, fontWeight: "800" },
  switchBtn: { marginTop: 18, alignItems: "center" },
});
