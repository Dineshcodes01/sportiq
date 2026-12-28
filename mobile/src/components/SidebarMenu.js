import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Animated,
  Dimensions,
  Modal,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const DRAWER_WIDTH = Math.min(300, Dimensions.get("window").width * 0.78);

const MENU_ITEMS = [
  { key: "Dashboard", label: "Dashboard", icon: "grid-outline", type: "tab" },
  { key: "Analyze", label: "Video Analysis", icon: "videocam-outline", type: "tab" },
  { key: "Reports", label: "Performance Report", icon: "document-text-outline", type: "tab" },
  { key: "Coach", label: "AI Assistant", icon: "chatbubbles-outline", type: "tab" },
  { key: "Training", label: "Training Planner", icon: "barbell-outline", type: "stack" },
  { key: "History", label: "Watching History", icon: "time-outline", type: "stack" },
  { key: "Profile", label: "Settings & Profile", icon: "settings-outline", type: "tab" },
];

export default function SidebarMenu({ visible, onClose, navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(-DRAWER_WIDTH);
    }
  }, [visible, slideAnim]);

  function handleNavigate(item) {
    onClose();
    if (item.type === "tab") {
      navigation.navigate("MainTabs", { screen: item.key });
    } else {
      navigation.navigate(item.key);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          style={[
            styles.drawer,
            {
              backgroundColor: theme.card,
              borderRightColor: theme.border,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View>
              <Text style={[styles.brand, { color: theme.primary }]}>SPORTIQ</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
                {user?.full_name || "Athlete"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {MENU_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.item}
                onPress={() => handleNavigate(item)}
                activeOpacity={0.7}
              >
                <Ionicons name={item.icon} size={20} color={theme.primary} />
                <Text style={[styles.itemText, { color: theme.text }]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: "row",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  drawer: {
    width: DRAWER_WIDTH,
    height: "100%",
    borderRightWidth: 1,
    paddingTop: 48,
    zIndex: 2,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  brand: { fontSize: 20, fontWeight: "900", letterSpacing: 2 },
  list: { padding: 12, gap: 4 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  itemText: { fontSize: 15, fontWeight: "600" },
});
