import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/apiClient";

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    try {
      setError("");
      const data = await apiRequest("/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(err.message || "Failed to load dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  const m = stats?.metrics || {};
  const skills = stats?.skills_breakdown || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadStats();
          }}
          tintColor={theme.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.greeting, { color: theme.textSecondary }]}>Welcome back,</Text>
          <Text style={[styles.name, { color: theme.text }]}>{user?.full_name || "Athlete"}</Text>
        </View>
        <View style={[styles.sportBadge, { backgroundColor: theme.cardAlt, borderColor: theme.primary }]}>
          <Text style={{ color: theme.primary, fontWeight: "700", fontSize: 12 }}>
            {user?.sport || "Football"} • {user?.position || "Player"}
          </Text>
        </View>
      </View>

      {error ? (
        <View style={[styles.errBox, { backgroundColor: theme.card, borderColor: theme.danger }]}>
          <Text style={{ color: theme.danger }}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="trophy-outline" size={22} color={theme.primary} />
          <Text style={[styles.kpiVal, { color: theme.text }]}>{m.average_performance ?? 0}</Text>
          <Text style={[styles.kpiLbl, { color: theme.textSecondary }]}>Avg Score</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="videocam-outline" size={22} color={theme.accent} />
          <Text style={[styles.kpiVal, { color: theme.text }]}>{m.matches_analyzed ?? 0}</Text>
          <Text style={[styles.kpiLbl, { color: theme.textSecondary }]}>Analyzed</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="trending-up-outline" size={22} color={theme.success} />
          <Text style={[styles.kpiVal, { color: theme.success }]}>+{m.overall_improvement_pct ?? 0}%</Text>
          <Text style={[styles.kpiLbl, { color: theme.textSecondary }]}>Growth</Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Skills Breakdown</Text>
        {Object.entries(skills).map(([skill, val]) => (
          <View key={skill} style={styles.skillRow}>
            <View style={styles.skillHeader}>
              <Text style={{ color: theme.text, fontSize: 13, fontWeight: "600" }}>{skill}</Text>
              <Text style={{ color: theme.primary, fontSize: 13, fontWeight: "700" }}>{Math.round(val)}/100</Text>
            </View>
            <View style={[styles.barBg, { backgroundColor: theme.cardAlt }]}>
              <View style={[styles.barFill, { width: `${Math.min(100, val)}%`, backgroundColor: theme.primary }]} />
            </View>
          </View>
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 8 }]}>Quick Actions</Text>
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate("Analyze")}
        >
          <Ionicons name="cloud-upload-outline" size={20} color="#090e1a" />
          <Text style={styles.actionText}>Analyze Match</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border, borderWidth: 1 }]}
          onPress={() => navigation.navigate("Coach")}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={theme.primary} />
          <Text style={[styles.actionText, { color: theme.text }]}>Ask AI Coach</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  greeting: { fontSize: 13 },
  name: { fontSize: 22, fontWeight: "800" },
  sportBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  errBox: { padding: 12, borderRadius: 10, borderWidth: 1 },
  kpiGrid: { flexDirection: "row", gap: 10 },
  kpiCard: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, alignItems: "center", gap: 4 },
  kpiVal: { fontSize: 22, fontWeight: "900" },
  kpiLbl: { fontSize: 12 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "800" },
  skillRow: { gap: 6 },
  skillHeader: { flexDirection: "row", justifyContent: "space-between" },
  barBg: { height: 8, borderRadius: 4, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  actionsRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionText: { color: "#090e1a", fontWeight: "800", fontSize: 14 },
});
