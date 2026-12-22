import React, { createContext, useContext, useState, useEffect } from "react";
import { apiRequest } from "../services/apiClient";
import { secureStorage } from "../services/secureStorage";

const AuthContext = createContext({
  user: null,
  loading: true,
  onboarded: false,
  login: async () => {},
  register: async () => {},
  logout: async () => {},
  refreshUser: async () => {},
  completeOnboarding: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState(false);

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
    try {
      const isOnboarded = await secureStorage.isOnboarded();
      setOnboarded(isOnboarded);
      const token = await secureStorage.getAccessToken();
      if (token) {
        const res = await apiRequest("/auth/me");
        if (res.user) setUser(res.user);
      }
    } catch {
      await secureStorage.clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(email, password) {
    const res = await apiRequest("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    await secureStorage.saveTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await apiRequest("/auth/register", {
      method: "POST",
      body: payload,
    });
    await secureStorage.saveTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors during logout
    }
    await secureStorage.clearTokens();
    setUser(null);
  }

  async function refreshUser() {
    const res = await apiRequest("/auth/me");
    if (res.user) setUser(res.user);
  }

  async function completeOnboarding() {
    await secureStorage.setOnboarded();
    setOnboarded(true);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        onboarded,
        login,
        register,
        logout,
        refreshUser,
        completeOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
