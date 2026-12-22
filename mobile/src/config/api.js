// SportIQ Mobile API Configuration
// Connects to the live Render production backend by default.
// Override via EXPO_PUBLIC_API_URL in .env for local development.

export const API_ROOT =
  process.env.EXPO_PUBLIC_API_URL || "https://sportiq-3.onrender.com";

export const API_BASE = `${API_ROOT}/api`;

export const REQUEST_TIMEOUT_MS = 20000;
