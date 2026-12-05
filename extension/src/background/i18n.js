import { SUPPORTED_LOCALES } from "./constants.js";

let cachedI18nPromise = null;

/**
 * Normalize a browser UI language string to one of the supported `_locales` directory keys.
 * Falls back to `en` when `pt` or `zh` appears without a matching regional suffix.
 * @param {string} rawLocale
 * @returns {string}
 */
export function normalizeLocale(rawLocale) {
  const normalized = String(rawLocale || "").replace("-", "_");
  if (SUPPORTED_LOCALES.includes(normalized)) return normalized;
  const base = normalized.split("_")[0];
  if (base === "pt" || base === "zh") return "en";
  return SUPPORTED_LOCALES.includes(base) ? base : "en";
}

/**
 * Fetch and parse `_locales/<locale>/messages.json`.
 * @param {string} locale
 * @returns {Promise<Record<string, {message?: string}> | null>}
 */
async function readCatalog(locale) {
  try {
    const response = await fetch(
      chrome.runtime.getURL(`_locales/${locale}/messages.json`)
    );
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Build the merged i18n bundle (English base + active locale overlay).
 * @returns {Promise<{lang: string, bcp: string, auto: string, stored: string, m: Record<string, string>, cjk: boolean}>}
 */
async function buildI18nBundle() {
  let storedLocale = null;
  try {
    storedLocale = (await chrome.storage.local.get(["e2f_locale"])).e2f_locale;
  } catch {
    storedLocale = null;
  }

  const autoLocale = normalizeLocale(chrome.i18n.getUILanguage());
  const activeLocale =
    storedLocale &&
    storedLocale !== "auto" &&
    SUPPORTED_LOCALES.includes(storedLocale)
      ? storedLocale
      : autoLocale;

  const messages = {};
  const enCatalog = await readCatalog("en");
  for (const key in enCatalog || {}) {
    if (enCatalog[key]?.message) {
      messages[key] = enCatalog[key].message;
    }
  }

  if (activeLocale !== "en") {
    const activeCatalog = await readCatalog(activeLocale);
    for (const key in activeCatalog || {}) {
      if (activeCatalog[key]?.message) {
        messages[key] = activeCatalog[key].message;
      }
    }
  }

  return {
    lang: activeLocale,
    bcp: activeLocale.replace("_", "-"),
    auto: autoLocale,
    stored: storedLocale || "auto",
    m: messages,
    cjk: /^(ja|ko|zh)/.test(activeLocale),
  };
}

/**
 * Return a cached i18n bundle, optionally forcing a reload.
 * @param {boolean} [forceReload=false]
 */
export function getI18nBundle(forceReload = false) {
  if (forceReload) {
    cachedI18nPromise = null;
  }
  cachedI18nPromise ||= buildI18nBundle();
  return cachedI18nPromise;
}

export function clearI18nCache() {
  cachedI18nPromise = null;
}
