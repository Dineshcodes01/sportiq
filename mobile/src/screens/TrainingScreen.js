import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { apiRequest } from "../services/apiClient";

export default function TrainingScreen() {
  const { theme } = useTheme();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    loadPlans();
  }, []);

  async function loadPlans() {
    try {
      const data = await apiRequest("/training");
      setPlans(data.plans || []);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  }

  async function generatePlan() {
    setGenerating(true);
    try {
      await apiRequest("/training/generate", { method: "POST", body: {} });
      await loadPlans();
    } catch (err) {
      Alert.alert("Generation Failed", err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function incrementProgress(plan) {
    const next = Math.min(100, (plan.progress_pct || 0) + 25);
    try {
      await apiRequest(`/training/${plan.id}/progress`, {
        method: "PUT",
        body: { progress_pct: next, status: next >= 100 ? "completed" : "active" },
      });
      loadPlans();
    } catch (err) {
      Alert.alert("Update Failed", err.message);
    }
  }

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <TouchableOpacity
        style={[styles.genBtn, { backgroundColor: theme.primary }]}
        onPress={generatePlan}
        disabled={generating}
      >
        {generating ? (
          <ActivityIndicator color="#090e1a" />
        ) : (
          <>
            <Ionicons name="flash-outline" size={18} color="#090e1a" />
            <Text style={styles.genText}>Generate AI Training Plan</Text>
          </>
        )}
      </TouchableOpacity>

      {plans.map((p) => (
        <View key={p.id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, { color: theme.text }]}>{p.title}</Text>
            <Text style={{ color: theme.primary, fontWeight: "800" }}>{p.progress_pct}%</Text>
          </View>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
            {p.sport} • Target: {p.target_weakness} • {p.duration_weeks} Weeks
          </Text>
          <View style={[styles.barBg, { backgroundColor: theme.cardAlt }]}>
            <View style={[styles.barFill, { width: `${p.progress_pct}%`, backgroundColor: theme.success }]} />
          </View>
          <TouchableOpacity
            style={[styles.progBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
            onPress={() => incrementProgress(p)}
          >
            <Text style={{ color: theme.text, fontWeight: "700", fontSize: 12 }}>+25% Complete Session</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  genBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  genText: { color: "#090e1a", fontWeight: "800", fontSize: 15 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 16, fontWeight: "800", flex: 1 },
  barBg: { height: 8, borderRadius: 4, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  progBtn: { paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: "center", marginTop: 4 },
});
