import { API_BASE } from "./config";

const API_TIMEOUT_MS = 25000;

// Factory instead of a bare function: apiFetch needs the current auth token (which changes over
// the app's life) and a way to react to a 401 by logging out. Both are supplied as closures so the
// resulting function always sees fresh values without needing to be recreated on every render.
export function createApiFetch(getToken, onUnauthorized) {
  return async function apiFetch(endpoint, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    const token = getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    // Without a timeout a hung request leaves the caller waiting forever.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || API_TIMEOUT_MS);

    let response;
    try {
      response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === "AbortError") {
        throw new Error("The server took too long to respond. Please try again.");
      }
      throw new Error("Could not reach the server. Check your connection and try again.");
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      if (response.status === 401 && token) {
        onUnauthorized();
      }
      throw new Error(errData.detail || "API request failed");
    }

    return response.json();
  };
}

// The API runs on Lambda, so the first request of a session pays a cold start (plus a CORS
// preflight and a TLS handshake). Firing a cheap request as soon as the page loads moves that
// cost off the user's first real action, which is what made "Create one" and signup feel slow.
export function warmUpBackend() {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 10000);
  fetch(`${API_BASE}/api/health`, {
    method: "GET",
    signal: controller.signal,
    cache: "no-store",
  }).catch(() => {
    /* warm-up is best effort; failures are irrelevant */
  });
}
