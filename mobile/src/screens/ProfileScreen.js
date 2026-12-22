import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

export default function ProfileScreen({ navigation }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  function confirmLogout() {
    Alert.alert("Sign Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log Out", style: "destructive", onPress: logout },
    ]);
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, alignItems: "center" }]}>
        <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>{(user?.full_name || "A")[0].toUpperCase()}</Text>
        </View>
        <Text style={[styles.name, { color: theme.text }]}>{user?.full_name}</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{user?.email}</Text>
        <Text style={{ color: theme.primary, fontWeight: "700", marginTop: 6 }}>
          {user?.sport} • {user?.position}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.rowBetween}>
          <View style={styles.row}>
            <Ionicons name="moon-outline" size={20} color={theme.primary} />
            <Text style={{ color: theme.text, fontWeight: "600" }}>Dark Theme</Text>
          </View>
          <Switch value={isDark} onValueChange={toggleTheme} />
        </View>

        <TouchableOpacity style={styles.menuRow} onPress={() => navigation.navigate("Training")}>
          <View style={styles.row}>
            <Ionicons name="barbell-outline" size={20} color={theme.primary} />
            <Text style={{ color: theme.text, fontWeight: "600" }}>Training Planner</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuRow} onPress={() => navigation.navigate("History")}>
          <View style={styles.row}>
            <Ionicons name="time-outline" size={20} color={theme.primary} />
            <Text style={{ color: theme.text, fontWeight: "600" }}>Watching History</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.logoutBtn, { backgroundColor: theme.card, borderColor: theme.danger }]}
        onPress={confirmLogout}
      >
        <Ionicons name="log-out-outline" size={20} color={theme.danger} />
        <Text style={{ color: theme.danger, fontWeight: "800", fontSize: 15 }}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  card: { padding: 18, borderRadius: 16, borderWidth: 1, gap: 14 },
  avatar: { width: 72, height: 72, borderRadius: 36, justifyContent: "center", alignItems: "center" },
  avatarText: { fontSize: 28, fontWeight: "900", color: "#090e1a" },
  name: { fontSize: 20, fontWeight: "800" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  menuRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 6 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    borderWidth: 1,
  },
});
