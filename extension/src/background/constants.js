/**
 * Shared constants and configuration for the Export to Figma service worker.
 */

export const POPUP_VERSION = Date.now();
export const LOCAL_MODE = true; // Disable vendor network sync, quotas, beacons, and account UI

export const API_BASE = "https://www.exporttofigma.com";
export const LOGIN_URL = `${API_BASE}/login`;
export const PRICING_URL = `${API_BASE}/pricing`;
export const UNINSTALL_URL = `${API_BASE}/uninstall`;
export const CWS_REVIEW_URL =
  "https://chromewebstore.google.com/detail/export-to-figma/cmcmimoddnfpdjnbcafnaknhionhknfa";
export const PADDLE_PORTAL_URL =
  "https://customer-portal.paddle.com/cpl_01kp2w47m3f2j9myjxb0kht5gv";

export const EXPECTED_EXTENSION_ID = "cmcmimoddnfpdjnbcafnaknhionhknfa";
export const CONTEXT_MENU_ID = "e2f-export-to-figma";

export const AUTH_STORAGE_KEYS = [
  "e2f_supabase_token",
  "e2f_user_email",
  "e2f_user_name",
  "e2f_supabase_refresh_token",
  "e2f_exports_remaining",
  "e2f_exports_total",
  "e2f_plan",
  "e2f_plan_expires_at",
  "e2f_status_fetched_at",
  "e2f_status_year_month",
];

export const LEGACY_H2F_AUTH_KEYS = [
  "h2f_supabase_token",
  "h2f_user_email",
  "h2f_exports_remaining",
  "h2f_plan",
];

export const SUPPORTED_LOCALES = [
  "en",
  "es",
  "pt_BR",
  "de",
  "fr",
  "ja",
  "ko",
  "zh_CN",
  "it",
  "nl",
];

export const LOCALE_NAMES = {
  en: "English",
  es: "Español",
  pt_BR: "Português (Brasil)",
  de: "Deutsch",
  fr: "Français",
  ja: "日本語",
  ko: "한국어",
  zh_CN: "简体中文",
  it: "Italiano",
  nl: "Nederlands",
};

export const ICON_ANIM_DIR = "icons/anim/";
export const ICON_BUSY_FRAMES = 20;
export const ICON_DONE_FRAMES = 6;
export const ICON_ANIM_INTERVAL_MS = 100;
export const ICON_BUSY_STATIC_FRAME = 10;
export const ICON_DIM_ALPHA = 0.4;

export const DEFAULT_ICONS = {
  16: "icons/icon16.png",
  48: "icons/icon48.png",
  128: "icons/icon128.png",
};

export const DOWNLOAD_DEDUPE_MS = 12_000;

export const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/apng": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
  "image/tiff": "tiff",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/json": "json",
};

export const TOOLBAR_SCRIPT_FILES = [
  "src/toolbar/context.js",
  "src/toolbar/scanners.js",
  "src/toolbar/panels/settings.js",
  "src/toolbar/panels/colors.js",
  "src/toolbar/panels/fonts.js",
  "src/toolbar/panels/images.js",
  "src/toolbar/panels/design.js",
  "src/toolbar/panels/overview.js",
  "src/toolbar/panels/css.js",
  "src/toolbar/toolbar.js",
];

export const RESTRICTED_URL_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "chrome-search://",
  "edge://",
  "about:",
  "https://chrome.google.com/webstore/",
];
