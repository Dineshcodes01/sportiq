import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const SLIDES = [
  {
    icon: "videocam-outline",
    title: "AI Video Analysis",
    desc: "Record or upload match footage. Our computer vision engine tracks your movement, speed, and positioning automatically.",
  },
  {
    icon: "analytics-outline",
    title: "Pro Performance Reports",
    desc: "Get detailed biomechanics, strengths, tactical mistakes, and downloadable PDF reports tailored to your sport.",
  },
  {
    icon: "chatbubbles-outline",
    title: "24/7 AI Sports Coach",
    desc: "Chat with an intelligent coach that knows your match history, weaknesses, and builds custom training plans.",
  },
];

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const { completeOnboarding } = useAuth();
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.topBar}>
        <Text style={[styles.brand, { color: theme.primary }]}>SPORTIQ</Text>
        <TouchableOpacity onPress={completeOnboarding}>
          <Text style={[styles.skip, { color: theme.textSecondary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.center}>
        <View style={[styles.iconCircle, { backgroundColor: theme.cardAlt, borderColor: theme.primary }]}>
          <Ionicons name={slide.icon} size={64} color={theme.primary} />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>{slide.title}</Text>
        <Text style={[styles.desc, { color: theme.textSecondary }]}>{slide.desc}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i === index ? theme.primary : theme.cardAlt, width: i === index ? 24 : 8 },
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.primary }]}
          onPress={() => (isLast ? completeOnboarding() : setIndex(index + 1))}
        >
          <Text style={styles.btnText}>{isLast ? "Get Started" : "Next"}</Text>
          <Ionicons name="arrow-forward" size={18} color="#090e1a" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "space-between" },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  brand: { fontSize: 22, fontWeight: "900", letterSpacing: 2 },
  skip: { fontSize: 15, fontWeight: "600" },
  center: { alignItems: "center", paddingHorizontal: 12 },
  iconCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 32,
  },
  title: { fontSize: 26, fontWeight: "800", textAlign: "center", marginBottom: 14 },
  desc: { fontSize: 15, lineHeight: 22, textAlign: "center" },
  footer: { gap: 20, marginBottom: 16 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8 },
  dot: { height: 8, borderRadius: 4 },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  btnText: { color: "#090e1a", fontSize: 16, fontWeight: "800" },
});
