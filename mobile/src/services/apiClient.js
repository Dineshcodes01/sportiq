import { API_BASE, REQUEST_TIMEOUT_MS } from "../config/api";
import { secureStorage } from "./secureStorage";

let isRefreshing = false;
let refreshSubscribers = [];

function onRefreshed(newToken) {
  refreshSubscribers.forEach((cb) => cb(newToken));
  refreshSubscribers = [];
}

async function refreshAccessToken() {
  const refreshToken = await secureStorage.getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.access_token) {
      await secureStorage.saveTokens(data.access_token, null);
      return data.access_token;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const {
    method = "GET",
    body = null,
    headers = {},
    isMultipart = false,
    retry = true,
  } = options;

  const token = await secureStorage.getAccessToken();
  const reqHeaders = { ...headers };
  if (!isMultipart) {
    reqHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    reqHeaders["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers: reqHeaders,
      body: isMultipart ? body : body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (response.status === 401 && retry && !endpoint.startsWith("/auth/login")) {
      if (!isRefreshing) {
        isRefreshing = true;
        const newToken = await refreshAccessToken();
        isRefreshing = false;
        onRefreshed(newToken);
      } else {
        await new Promise((resolve) => refreshSubscribers.push(resolve));
      }

      const updatedToken = await secureStorage.getAccessToken();
      if (updatedToken && updatedToken !== token) {
        return apiRequest(endpoint, { ...options, retry: false });
      }
    }

    const text = await response.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text || "Unexpected server response" };
    }

    if (!response.ok) {
      const errMsg =
        typeof data.detail === "string"
          ? data.detail
          : Array.isArray(data.detail)
          ? data.detail[0]?.msg || "Validation error"
          : "Request failed";
      const error = new Error(errMsg);
      error.status = response.status;
      throw error;
    }

    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      throw new Error("Request timed out. Please check your internet connection.");
    }
    throw err;
  }
}
