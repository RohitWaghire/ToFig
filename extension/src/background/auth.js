import { API_BASE, LOCAL_MODE } from "./constants.js";

let refreshInFlight = null;

/**
 * Derive total monthly quota from an `/api/exports/status` or `/api/exports/increment` payload.
 * @param {{limit?: number, exportsUsed?: number, exportsRemaining?: number} | null} payload
 * @returns {number | null}
 */
export function computeQuotaTotal(payload) {
  if (!payload) return null;
  if (typeof payload.limit === "number" && payload.limit > 0) {
    return payload.limit;
  }
  if (
    typeof payload.exportsUsed === "number" &&
    typeof payload.exportsRemaining === "number"
  ) {
    return payload.exportsUsed + payload.exportsRemaining;
  }
  return null;
}

/**
 * Deduplicated Supabase access token refresh against `API_BASE/api/auth/refresh`.
 * Distinguishes definitive auth failures (4xx / missing token) from transient network/5xx errors.
 * @returns {Promise<{token?: string, reason?: "definitive" | "transient"}>}
 */
export function refreshAuthToken() {
  if (LOCAL_MODE) return Promise.resolve({ reason: "definitive" });
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const { e2f_supabase_refresh_token: refreshToken } =
        await chrome.storage.local.get(["e2f_supabase_refresh_token"]);
      if (!refreshToken) return { reason: "definitive" };

      let response;
      try {
        response = await fetch(`${API_BASE}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
      } catch {
        return { reason: "transient" };
      }

      if (!response.ok) {
        return { reason: response.status >= 500 ? "transient" : "definitive" };
      }

      let data;
      try {
        data = await response.json();
      } catch {
        return { reason: "transient" };
      }

      if (!data || !data.access_token) {
        return { reason: "definitive" };
      }

      const updates = { e2f_supabase_token: data.access_token };
      if (data.refresh_token) {
        updates.e2f_supabase_refresh_token = data.refresh_token;
      }
      await chrome.storage.local.set(updates);
      return { token: data.access_token };
    } catch {
      return { reason: "transient" };
    } finally {
      Promise.resolve().then(() => {
        refreshInFlight = null;
      });
    }
  })();

  return refreshInFlight;
}
