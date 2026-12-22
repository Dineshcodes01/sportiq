import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { apiRequest } from "../services/apiClient";
import { API_ROOT } from "../config/api";

export default function ReportsScreen() {
  const { theme } = useTheme();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const data = await apiRequest("/reports");
      setReports(data.reports || []);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadReports();
          }}
          tintColor={theme.primary}
        />
      }
    >
      {reports.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, alignItems: "center" }]}>
          <Ionicons name="document-text-outline" size={40} color={theme.textSecondary} />
          <Text style={{ color: theme.textSecondary, marginTop: 10, textAlign: "center" }}>
            No performance reports yet. Analyze a match video to generate your first AI report.
          </Text>
        </View>
      ) : (
        reports.map((r) => (
          <View key={r.match_id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.title, { color: theme.text }]}>{r.match_title}</Text>
              <Text style={[styles.score, { color: theme.primary }]}>{r.overall_score}/100</Text>
            </View>
            <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
              {r.sport} • {r.match_date} {r.opponent ? `vs ${r.opponent}` : ""}
            </Text>
            <Text style={{ color: theme.text, fontSize: 13, lineHeight: 19, marginTop: 8 }}>{r.summary}</Text>
            <TouchableOpacity
              style={[styles.pdfBtn, { backgroundColor: theme.cardAlt, borderColor: theme.primary }]}
              onPress={() => Linking.openURL(`${API_ROOT}${r.pdf_url}`)}
            >
              <Ionicons name="download-outline" size={16} color={theme.primary} />
              <Text style={{ color: theme.primary, fontWeight: "700", fontSize: 13 }}>Download PDF Report</Text>
            </TouchableOpacity>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 16, fontWeight: "800", flex: 1 },
  score: { fontSize: 18, fontWeight: "900" },
  pdfBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
});
