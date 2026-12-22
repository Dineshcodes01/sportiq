import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { apiRequest } from "../services/apiClient";

export default function HistoryScreen() {
  const { theme } = useTheme();
  const [matches, setMatches] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMatches = useCallback(async () => {
    try {
      const data = await apiRequest("/matches");
      setMatches(data.matches || []);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  async function deleteMatch(id) {
    Alert.alert("Delete Match", "Permanently delete this match and its analysis?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await apiRequest(`/matches/${id}`, { method: "DELETE" });
          loadMatches();
        },
      },
    ]);
  }

  const filtered = matches.filter(
    (m) =>
      m.title?.toLowerCase().includes(query.toLowerCase()) ||
      m.sport?.toLowerCase().includes(query.toLowerCase())
  );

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
            loadMatches();
          }}
          tintColor={theme.primary}
        />
      }
    >
      <TextInput
        style={[styles.search, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
        placeholder="Search watching & match history..."
        placeholderTextColor={theme.textSecondary}
        value={query}
        onChangeText={setQuery}
      />

      {filtered.map((m) => (
        <View key={m.id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, { color: theme.text }]}>{m.title}</Text>
            <TouchableOpacity onPress={() => deleteMatch(m.id)}>
              <Ionicons name="trash-outline" size={18} color={theme.danger} />
            </TouchableOpacity>
          </View>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
            {m.sport} • {m.match_date} • Status: {m.status}
          </Text>
          {m.overall_score != null && (
            <Text style={{ color: theme.primary, fontWeight: "800", marginTop: 4 }}>
              Score: {m.overall_score}/100
            </Text>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  search: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14 },
  card: { padding: 15, borderRadius: 14, borderWidth: 1, gap: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 15, fontWeight: "800", flex: 1 },
});
