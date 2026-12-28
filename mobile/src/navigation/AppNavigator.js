import React, { useEffect, useState, useRef } from "react";
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import NetInfo from "@react-native-community/netinfo";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import SidebarMenu from "../components/SidebarMenu";

import OnboardingScreen from "../screens/OnboardingScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import DashboardScreen from "../screens/DashboardScreen";
import VideoAnalysisScreen from "../screens/VideoAnalysisScreen";
import ReportsScreen from "../screens/ReportsScreen";
import CoachScreen from "../screens/CoachScreen";
import ProfileScreen from "../screens/ProfileScreen";
import TrainingScreen from "../screens/TrainingScreen";
import HistoryScreen from "../screens/HistoryScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs({ navigation }) {
  const { theme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const lastToggleRef = useRef(0);

  function openMenuSafely() {
    const now = Date.now();
    if (now - lastToggleRef.current < 300) return;
    lastToggleRef.current = now;
    setMenuOpen((prev) => !prev);
  }

  return (
    <>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: theme.card },
          headerTintColor: theme.text,
          headerRight: () => (
            <TouchableOpacity
              onPress={openMenuSafely}
              style={{ marginRight: 16, padding: 6 }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="ellipsis-vertical" size={22} color={theme.text} />
            </TouchableOpacity>
          ),
          tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.textSecondary,
          tabBarIcon: ({ color, size }) => {
            const icons = {
              Dashboard: "grid-outline",
              Analyze: "videocam-outline",
              Reports: "document-text-outline",
              Coach: "chatbubbles-outline",
              Profile: "person-outline",
            };
            return <Ionicons name={icons[route.name] || "ellipse"} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Analyze" component={VideoAnalysisScreen} options={{ title: "AI Analysis" }} />
        <Tab.Screen name="Reports" component={ReportsScreen} />
        <Tab.Screen name="Coach" component={CoachScreen} options={{ title: "AI Coach" }} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
      <SidebarMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        navigation={navigation}
      />
    </>
  );
}

export default function AppNavigator() {
  const { theme } = useTheme();
  const { user, loading, onboarded } = useAuth();
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsOffline(state.isConnected === false);
    });
    return () => unsub();
  }, []);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {isOffline && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.danger }]}>
          <Text style={styles.offlineText}>No Internet Connection</Text>
        </View>
      )}
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: theme.card },
            headerTintColor: theme.text,
          }}
        >
          {!onboarded ? (
            <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
          ) : !user ? (
            <>
              <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
            </>
          ) : (
            <>
              <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
              <Stack.Screen name="Training" component={TrainingScreen} options={{ title: "Training Planner" }} />
              <Stack.Screen name="History" component={HistoryScreen} options={{ title: "Watching History" }} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  offlineBanner: { paddingVertical: 6, alignItems: "center", paddingTop: 36 },
  offlineText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
