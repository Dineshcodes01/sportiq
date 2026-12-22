import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { apiRequest } from "../services/apiClient";

export default function CoachScreen() {
  const { theme } = useTheme();
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    loadInitial();
  }, []);

  async function loadInitial() {
    try {
      const [hist, sug] = await Promise.all([
        apiRequest("/coach/history"),
        apiRequest("/coach/suggestions"),
      ]);
      setMessages(hist.history || []);
      setSuggestions(sug.suggestions || []);
    } catch {
      // ignore
    }
  }

  async function sendMessage(textOverride) {
    const msg = (textOverride ?? input).trim();
    if (!msg || sending) return;
    if (!textOverride) setInput("");

    setMessages((prev) => [...prev, { id: Date.now().toString(), sender: "user", message: msg }]);
    setSending(true);
    try {
      const res = await apiRequest("/coach/chat", {
        method: "POST",
        body: { message: msg },
      });
      setMessages((prev) => [...prev, { id: res.id || Date.now().toString(), sender: "coach", message: res.reply }]);
    } catch (err) {
      Alert.alert("Coach Error", err.message);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  async function clearHistory() {
    Alert.alert("Clear Chat", "Delete your AI Coach conversation history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          await apiRequest("/coach/history", { method: "DELETE" });
          setMessages([]);
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
      style={[styles.container, { backgroundColor: theme.bg }]}
    >
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Personalized AI Sports Coach</Text>
        <TouchableOpacity onPress={clearHistory}>
          <Text style={{ color: theme.danger, fontSize: 12, fontWeight: "700" }}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.chatList}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 && (
          <View style={styles.emptyBox}>
            <Ionicons name="sparkles-outline" size={36} color={theme.primary} />
            <Text style={{ color: theme.text, fontWeight: "700", fontSize: 16, marginTop: 8 }}>
              Ask SportIQ Coach Anything
            </Text>
            <View style={styles.sugWrap}>
              {suggestions.map((s, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[styles.sugChip, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
                  onPress={() => sendMessage(s)}
                >
                  <Text style={{ color: theme.primary, fontSize: 12, fontWeight: "600" }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {messages.map((m, idx) => {
          const isUser = m.sender === "user";
          return (
            <View
              key={m.id || idx}
              style={[
                styles.bubble,
                {
                  alignSelf: isUser ? "flex-end" : "flex-start",
                  backgroundColor: isUser ? theme.primary : theme.card,
                  borderColor: theme.border,
                  borderWidth: isUser ? 0 : 1,
                },
              ]}
            >
              <Text style={{ color: isUser ? "#090e1a" : theme.text, fontSize: 14, lineHeight: 20 }}>
                {m.message}
              </Text>
            </View>
          );
        })}
        {sending && <ActivityIndicator color={theme.primary} style={{ alignSelf: "flex-start", margin: 8 }} />}
      </ScrollView>

      <View style={[styles.inputRow, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text }]}
          placeholder="Ask about tactics, drills, or match stats..."
          placeholderTextColor={theme.textSecondary}
          value={input}
          onChangeText={setInput}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: theme.primary }]}
          onPress={() => sendMessage()}
          disabled={sending}
        >
          <Ionicons name="send" size={18} color="#090e1a" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  chatList: { padding: 14, gap: 10 },
  emptyBox: { alignItems: "center", marginTop: 30, gap: 10 },
  sugWrap: { gap: 8, width: "100%", marginTop: 10 },
  sugChip: { padding: 12, borderRadius: 12, borderWidth: 1 },
  bubble: { maxWidth: "82%", padding: 12, borderRadius: 14 },
  inputRow: { flexDirection: "row", padding: 10, gap: 8, borderTopWidth: 1, alignItems: "center" },
  input: { flex: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, justifyContent: "center", alignItems: "center" },
});
