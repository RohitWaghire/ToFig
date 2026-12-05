/**
 * Export to Figma — MV3 Service Worker Entry Point (Reconstructed)
 */

import {
  AUTH_STORAGE_KEYS,
  CONTEXT_MENU_ID,
  DOWNLOAD_DEDUPE_MS,
  EXPECTED_EXTENSION_ID,
  LEGACY_H2F_AUTH_KEYS,
  LOCAL_MODE,
  UNINSTALL_URL,
} from "./src/background/constants.js";
import { clearI18nCache, getI18nBundle } from "./src/background/i18n.js";
import {
  isRestrictedUrl,
  restoreDefaultIcon,
  syncActionPopup,
} from "./src/background/icons.js";
import {
  getActivePipelineTab,
  runCapturePipeline,
} from "./src/background/pipeline.js";
import { handleZipRequest } from "./src/background/zip.js";

function applyLocalModeStartupHygiene() {
  try {
    chrome.runtime.setUninstallURL("", () => {
      void chrome.runtime.lastError;
    });
  } catch {}
  chrome.storage.local
    .remove([...AUTH_STORAGE_KEYS, ...LEGACY_H2F_AUTH_KEYS, "e2f_export_count"])
    .catch(() => {});
}

if (LOCAL_MODE) applyLocalModeStartupHygiene();

// Warm the i18n bundle cache on service worker boot.
getI18nBundle().catch(() => clearI18nCache());

if (chrome.runtime.id !== EXPECTED_EXTENSION_ID) {
  console.debug("build:eas:integrity-mismatch");
}

chrome.management.getSelf((info) => {
  if (info.installType === "development") {
    console.debug("build:eas:unpacked-load");
  }
});

const recentDownloads = new Map();

function createContextMenu() {
  if (!chrome.contextMenus) return;
  try {
    chrome.contextMenus.removeAll(() => {
      chrome.runtime.lastError;
      try {
        chrome.contextMenus.create(
          {
            id: CONTEXT_MENU_ID,
            title: chrome.i18n.getMessage("actionTitle") || "ToFig",
            contexts: ["page", "selection", "image", "link", "frame"],
          },
          () => {
            chrome.runtime.lastError;
          }
        );
      } catch {}
    });
  } catch {}
}

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await syncActionPopup(tabId, tab.url, true);
  } catch {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url === undefined && changeInfo.status !== "complete") return;
  syncActionPopup(tabId, tab.url, !!(tab && tab.active)).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg) return false;

  if (msg.type === "h2f_zip" && msg.payload && sender?.tab?.id != null) {
    handleZipRequest(msg.payload, sender.tab.id);
    return false;
  }

  if (msg.type === "h2f_download" && msg.url) {
    if (!msg.saveAs) {
      const key = msg.filename || msg.url;
      const now = Date.now();
      const prev = recentDownloads.get(key);
      if (prev && now - prev < DOWNLOAD_DEDUPE_MS) return false;
      recentDownloads.set(key, now);
      if (recentDownloads.size > 1000) {
        for (const [k, ts] of recentDownloads) {
          if (now - ts > DOWNLOAD_DEDUPE_MS) recentDownloads.delete(k);
        }
      }
    }
    try {
      chrome.downloads.download({
        url: msg.url,
        filename: msg.filename || undefined,
        saveAs: !!msg.saveAs,
        conflictAction: "uniquify",
      });
    } catch {}
    return false;
  }

  if (msg.type === "h2f_pref" && msg.key) {
    try {
      chrome.storage.local.set({ [msg.key]: msg.value });
    } catch {}
    return false;
  }

  return false;
});

chrome.action.onClicked.addListener((tab) => {
  runCapturePipeline(tab);
});

if (chrome.commands) {
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === "e2f-select-element" && tab && tab.id) {
      if (!isRestrictedUrl(tab.url)) {
        runCapturePipeline(tab, { autoSelect: true });
      }
    }
  });
}

if (chrome.contextMenus) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === CONTEXT_MENU_ID && tab && tab.id) {
      if (!isRestrictedUrl(tab.url)) {
        runCapturePipeline(tab);
      }
    }
  });
}

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;

  if (changes.e2f_locale) {
    getI18nBundle(true).catch(() => clearI18nCache());
  }
  if (LOCAL_MODE) return;

  if (changes.e2f_supabase_token?.newValue) {
    const { e2f_anon_toolbar_tab: anonTabId } =
      await chrome.storage.session.get("e2f_anon_toolbar_tab");
    if (anonTabId) {
      await chrome.storage.session.set({ e2f_login_signal: anonTabId });
      if (getActivePipelineTab() !== anonTabId) {
        try {
          await chrome.tabs.sendMessage(anonTabId, "h2f_cleanup");
        } catch {}
        await chrome.storage.session.remove([
          "e2f_anon_toolbar_tab",
          "e2f_login_signal",
        ]);
      }
    }
  }

  if (changes.e2f_plan && changes.e2f_plan.newValue !== changes.e2f_plan.oldValue) {
    try {
      await chrome.storage.local.remove([
        "e2f_status_fetched_at",
        "e2f_status_year_month",
      ]);
    } catch {}
  }

  if (
    changes.e2f_user_email &&
    changes.e2f_user_email.newValue &&
    changes.e2f_user_email.newValue !== changes.e2f_user_email.oldValue
  ) {
    try {
      await chrome.storage.local.remove([
        "e2f_status_fetched_at",
        "e2f_status_year_month",
        "e2f_exports_remaining",
        "e2f_exports_total",
        "e2f_plan_expires_at",
      ]);
    } catch {}
  }

  const activeTab = getActivePipelineTab();
  if (
    activeTab &&
    ((changes.e2f_plan &&
      changes.e2f_plan.newValue !== changes.e2f_plan.oldValue) ||
      (changes.e2f_user_email &&
        changes.e2f_user_email.newValue !== changes.e2f_user_email.oldValue))
  ) {
    try {
      await chrome.storage.session.set({ e2f_rerender_signal: activeTab });
    } catch {}
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  if (LOCAL_MODE) {
    applyLocalModeStartupHygiene();
  } else {
    chrome.runtime.setUninstallURL(UNINSTALL_URL);
    if (details && details.reason === "update") {
      chrome.storage.local.remove(["e2f_status_fetched_at"]).catch(() => {});
    }
  }
  createContextMenu();
  restoreDefaultIcon().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenu();
  restoreDefaultIcon().catch(() => {});
  if (LOCAL_MODE) {
    applyLocalModeStartupHygiene();
    return;
  }
  // Migrate legacy v1 `h2f_*` storage keys to `e2f_*`.
  chrome.storage.local.get(LEGACY_H2F_AUTH_KEYS, (legacy) => {
    const migrated = {};
    if (legacy.h2f_supabase_token) migrated.e2f_supabase_token = legacy.h2f_supabase_token;
    if (legacy.h2f_user_email) migrated.e2f_user_email = legacy.h2f_user_email;
    if (legacy.h2f_exports_remaining != null) migrated.e2f_exports_remaining = legacy.h2f_exports_remaining;
    if (legacy.h2f_plan) migrated.e2f_plan = legacy.h2f_plan;
    if (Object.keys(migrated).length) {
      chrome.storage.local.set(migrated, () => {
        chrome.storage.local.remove(LEGACY_H2F_AUTH_KEYS);
      });
    }
  });
});
