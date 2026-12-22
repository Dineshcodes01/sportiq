import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "sportiq_access_token";
const REFRESH_TOKEN_KEY = "sportiq_refresh_token";
const ONBOARDED_KEY = "sportiq_onboarded";

async function setItem(key, value) {
  if (Platform.OS === "web") {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

async function getItem(key) {
  if (Platform.OS === "web") {
    return localStorage.getItem(key);
  }
  return await SecureStore.getItemAsync(key);
}

async function deleteItem(key) {
  if (Platform.OS === "web") {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const secureStorage = {
  saveTokens: async (accessToken, refreshToken) => {
    if (accessToken) await setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) await setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  getAccessToken: () => getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => getItem(REFRESH_TOKEN_KEY),
  clearTokens: async () => {
    await deleteItem(ACCESS_TOKEN_KEY);
    await deleteItem(REFRESH_TOKEN_KEY);
  },
  setOnboarded: () => setItem(ONBOARDED_KEY, "true"),
  isOnboarded: async () => (await getItem(ONBOARDED_KEY)) === "true",
};
