import React, { createContext, useContext, useState } from "react";

const darkColors = {
  mode: "dark",
  bg: "#090e1a",
  card: "#111827",
  cardAlt: "#1e293b",
  border: "#1f2937",
  text: "#f8fafc",
  textSecondary: "#94a3b8",
  primary: "#06b6d4",
  accent: "#3b82f6",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
};

const lightColors = {
  mode: "light",
  bg: "#f1f5f9",
  card: "#ffffff",
  cardAlt: "#e2e8f0",
  border: "#cbd5e1",
  text: "#0f172a",
  textSecondary: "#475569",
  primary: "#0284c7",
  accent: "#2563eb",
  success: "#059669",
  warning: "#d97706",
  danger: "#dc2626",
};

const ThemeContext = createContext({
  theme: darkColors,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(true);
  const toggleTheme = () => setIsDark((prev) => !prev);
  const theme = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
