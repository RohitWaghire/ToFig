import {
  API_BASE,
  AUTH_STORAGE_KEYS,
  LOCAL_MODE,
  LOCALE_NAMES,
  POPUP_VERSION,
  SUPPORTED_LOCALES,
  TOOLBAR_SCRIPT_FILES,
} from "./constants.js";
import { computeQuotaTotal, refreshAuthToken } from "./auth.js";
import { clearI18nCache, getI18nBundle, normalizeLocale } from "./i18n.js";
import {
  beginBusyIcon,
  hasFileAccess,
  isFileUrl,
  isRestrictedUrl,
  playSuccessIcon,
  settleIcon,
} from "./icons.js";
import {
  cleanupFrameTags,
  cleanupInspectScan,
  endSelectRelay,
  executeCapture,
  executeSelectElement,
  installButtonTextNormalizer,
  installFrameMachinery,
  installI18n,
  installInspectBridge,
  installInspectScan,
  installSelectRelay,
  showEdgeGlow,
  showScrollOverlay,
  showSuccessCard,
} from "./injectors.js";

let activePipelineTab = null;
let sessionEpoch = 0;

export function getActivePipelineTab() {
  return activePipelineTab;
}

function makeUuid(prefix) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function renderSessionExpiredUI(run) {
  if (LOCAL_MODE) return;
  sessionEpoch++;
  await chrome.storage.local.remove(AUTH_STORAGE_KEYS);
  try {
    await run(() => {
      const t =
        window.__e2fT ||
        function (_k, d, p) {
          return p
            ? String(d).replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m))
            : d;
        };
      const shadow = document.getElementById("__h2f_p1_host__")?.shadowRoot;
      if (!shadow) return;

      const exportBtn = shadow.getElementById("__h2f_export_btn__");
      const selectBtn = shadow.getElementById("__h2f_sel_btn__");
      if (exportBtn && selectBtn) {
        const signInBtn = document.createElement("button");
        signInBtn.type = "button";
        signInBtn.textContent = t("tbSignInBtn", "Sign In to Export");
        signInBtn.style.cssText =
          "display:inline-flex;align-items:center;height:26px;padding:0 14px;border:1px solid rgba(158,49,252,0.35);border-radius:6px;background:rgba(158,49,252,0.14);color:#9E31FC;cursor:pointer;font-size:12px;font-weight:600;transition:background .1s;flex-shrink:0;flex-grow:1;justify-content:center;font-family:inherit";
        signInBtn.addEventListener("mouseenter", () => {
          signInBtn.style.background = "rgba(158,49,252,0.22)";
        });
        signInBtn.addEventListener("mouseleave", () => {
          signInBtn.style.background = "rgba(158,49,252,0.14)";
        });
        signInBtn.addEventListener("click", () => {
          window.open("https://www.exporttofigma.com/login", "_blank");
        });
        selectBtn.remove();
        exportBtn.replaceWith(signInBtn);
      }

      const bottomRow = shadow.getElementById("__h2f_bottom_row__");
      if (bottomRow) {
        bottomRow.style.background = "rgba(255,160,0,0.12)";
        bottomRow.style.margin = "0 -3px -3px -3px";
        bottomRow.style.padding = "6px 12px 7px 12px";
        bottomRow.style.borderRadius = "0 0 12px 12px";
      }

      const countText = shadow.getElementById("__h2f_count_text__");
      if (countText) {
        countText.textContent = t("authSessionExpired", "Session expired");
        countText.style.color = "rgba(255,255,255,0.6)";
      }

      const resetText = shadow.getElementById("__h2f_reset_text__");
      if (resetText) {
        resetText.textContent = t("authSignInAgain", "Please sign in again");
      }

      const upgradeBtn = shadow.getElementById("__h2f_upgrade_btn__");
      if (upgradeBtn) {
        const link = upgradeBtn.cloneNode(false);
        delete link.dataset.e2fState;
        link.id = "__h2f_upgrade_btn__";
        link.textContent = t("authSignInLink", "Sign in");
        link.style.cssText =
          "color:#9E31FC;font-size:12px;font-weight:500;cursor:pointer";
        link.addEventListener("click", () => {
          window.open("https://www.exporttofigma.com/login", "_blank");
        });
        upgradeBtn.parentNode.replaceChild(link, upgradeBtn);
      }
      window.__h2fCaptureRequested = null;
    });
  } catch {}
}

/**
 * Main interactive pipeline launched when the user clicks the extension icon,
 * presses the shortcut, or selects the context menu entry.
 */
export async function runCapturePipeline(tab, { autoSelect = false } = {}) {
  if (!tab || !tab.id) return;
  if (isRestrictedUrl(tab.url)) return;

  if (isFileUrl(tab.url) && !(await hasFileAccess())) {
    try {
      await chrome.action.setPopup({
        tabId: tab.id,
        popup: `unsupported.html?reason=file&v=${POPUP_VERSION}`,
      });
    } catch {}
    return;
  }

  if (activePipelineTab === tab.id) return;
  activePipelineTab = tab.id;

  const run = (func, args) =>
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      func,
      ...(args ? { args } : {}),
    });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SUCCESS_CARD_MS = 8000;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      func: (logoUrl, e2fLogoUrl) => {
        window.__h2fLogoUrl = logoUrl;
        window.__h2fE2fLogoUrl = e2fLogoUrl;
        window.__h2fSnapPos = null;
      },
      args: [
        chrome.runtime.getURL("icons/icon48.png"),
        chrome.runtime.getURL("icons/e2f.svg"),
      ],
    });

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        if (window.__h2fCleanupListenerInjected) return;
        window.__h2fCleanupListenerInjected = true;

        chrome.runtime.onMessage.addListener((msg) => {
          if (msg === "h2f_cleanup") {
            const host = document.getElementById("__h2f_p1_host__");
            if (host) host.remove();
            return;
          }
          if (
            msg &&
            typeof msg.type === "string" &&
            msg.type.indexOf("h2f_zip_") === 0
          ) {
            window.postMessage({ __h2f: msg.type, payload: msg }, "*");
          }
        });

        window.addEventListener("message", (ev) => {
          if (ev.source !== window) return;
          const d = ev.data;
          if (!d || !d.__h2f) return;
          if (d.__h2f === "download" && d.url) {
            chrome.runtime.sendMessage({
              type: "h2f_download",
              url: d.url,
              filename: d.filename || "",
              saveAs: !!d.saveAs,
            });
          } else if (d.__h2f === "pref" && d.key) {
            chrome.runtime.sendMessage({
              type: "h2f_pref",
              key: d.key,
              value: d.value,
            });
          } else if (d.__h2f === "zip" && d.payload) {
            chrome.runtime.sendMessage({ type: "h2f_zip", payload: d.payload });
          }
        });
      },
    });

    await run(showEdgeGlow);

    let showReviewNudge = false;
    let reopenPanel = null;
    let shouldLoop = false;
    let nextAutoSelect = autoSelect;

    do {
      shouldLoop = false;
      settleIcon();

      const stored = await chrome.storage.local.get([
        "e2f_supabase_token",
        "e2f_user_email",
        "e2f_user_name",
        "e2f_exports_remaining",
        "e2f_exports_total",
        "e2f_plan",
        "e2f_plan_expires_at",
        "e2f_hide_font_hint",
        "e2f_locale",
      ]);

      const toolbarConfig = {
        token: stored.e2f_supabase_token || null,
        email: stored.e2f_user_email || null,
        exportsLeft: stored.e2f_exports_remaining ?? null,
        plan: stored.e2f_plan || null,
        showReviewNudge,
        hideFontHint: stored.e2f_hide_font_hint || false,
        locale: stored.e2f_locale || "auto",
        localeAuto: normalizeLocale(chrome.i18n.getUILanguage()),
        locales: SUPPORTED_LOCALES,
        localeNames: LOCALE_NAMES,
        reopenPanel,
        name: stored.e2f_user_name || null,
        planExpiresAt: stored.e2f_plan_expires_at || null,
        exportsTotal: stored.e2f_exports_total ?? null,
        version: chrome.runtime.getManifest().version,
        autoSelect: nextAutoSelect,
      };
      if (LOCAL_MODE) {
        toolbarConfig.localMode = true;
        toolbarConfig.token = "local"; // satisfies toolbar's isSignedIn check (!!config.token)
        toolbarConfig.plan = "premium"; // passes checkLocalQuota() (no 403); sets isPremium = true
        toolbarConfig.exportsLeft = null; // unlimited
        toolbarConfig.exportsTotal = null; // clear any cached quota total
        toolbarConfig.name = null; // prevent cached e2f_user_name from rendering in Settings
        toolbarConfig.email = "Local Mode"; // rendered in toolbar status row & Settings profile card
        toolbarConfig.planExpiresAt = null; // omit renewal/expiry text
      }
      showReviewNudge = false;
      reopenPanel = null;
      nextAutoSelect = false;

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          func: installI18n,
          args: [await getI18nBundle()],
        });
      } catch {}

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        files: TOOLBAR_SCRIPT_FILES,
      });
      await run((cfg) => window.__e2fShowPhase1Toolbar(cfg), [toolbarConfig]);

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          files: ["inspect.js", "designmd.js", "eyedropper.js"],
        });
      } catch {}

      const inspectNonce = makeUuid("h2f-ins");
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          files: ["inspect-scan.js"],
        });
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          func: installInspectScan,
          args: [inspectNonce],
        });
      } catch {}

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          files: ["inspect.js"],
        });
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          func: installInspectBridge,
          args: [inspectNonce],
        });
      } catch {}

      if (!LOCAL_MODE && !toolbarConfig.token) {
        await chrome.storage.session.set({ e2f_anon_toolbar_tab: tab.id });
      }

      if (!LOCAL_MODE && toolbarConfig.token) {
        (async () => {
          const epoch = sessionEpoch;
          const isStale = () => epoch !== sessionEpoch;
          try {
            const meta = await chrome.storage.local.get([
              "e2f_status_fetched_at",
              "e2f_status_year_month",
              "e2f_plan_expires_at",
            ]);
            const now = Date.now();
            const fetchedAt = meta.e2f_status_fetched_at || 0;
            const age = now - fetchedAt;
            const yearMonth = new Date().toISOString().slice(0, 7);
            const monthRolledOver =
              toolbarConfig.plan === "free" &&
              meta.e2f_status_year_month !== yearMonth;
            const expiresMs = meta.e2f_plan_expires_at
              ? Date.parse(meta.e2f_plan_expires_at)
              : 0;
            const planExpired =
              toolbarConfig.plan === "premium" &&
              expiresMs > 0 &&
              expiresMs <= now;
            const freeExhausted =
              toolbarConfig.plan === "free" &&
              toolbarConfig.exportsLeft != null &&
              toolbarConfig.exportsLeft <= 0;
            const maxCacheMs =
              toolbarConfig.plan === "premium" ? 86_400_000 : Infinity;

            if (
              toolbarConfig.plan &&
              fetchedAt > 0 &&
              age < maxCacheMs &&
              !monthRolledOver &&
              !planExpired &&
              !freeExhausted
            ) {
              return;
            }

            let token = toolbarConfig.token;
            let res = await fetch(`${API_BASE}/api/exports/status`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (isStale()) return;

            if (res.status === 401) {
              const refreshed = await refreshAuthToken();
              if (isStale()) return;
              if (!refreshed.token) {
                if (refreshed.reason === "definitive") {
                  await renderSessionExpiredUI(run);
                }
                return;
              }
              token = refreshed.token;
              toolbarConfig.token = refreshed.token;
              res = await fetch(`${API_BASE}/api/exports/status`, {
                headers: { Authorization: `Bearer ${token}` },
              });
            }
            if (res.status === 401) {
              await renderSessionExpiredUI(run);
              return;
            }
            if (!res.ok) return;

            const status = await res.json();
            if (isStale()) return;

            const wasBlocked =
              toolbarConfig.plan === "free" &&
              toolbarConfig.exportsLeft != null &&
              toolbarConfig.exportsLeft <= 0;

            await chrome.storage.local.set({
              e2f_status_fetched_at: now,
              e2f_status_year_month: yearMonth,
            });

            if (status.plan === "premium") {
              toolbarConfig.plan = "premium";
              await chrome.storage.local.set({
                e2f_plan: "premium",
                e2f_plan_expires_at: status.plan_expires_at || null,
              });
              if (wasBlocked) {
                await run((cfg) => window.__e2fShowPhase1Toolbar(cfg), [
                  toolbarConfig,
                ]);
              } else {
                await run(() => {
                  const t =
                    window.__e2fT ||
                    function (_k, d, p) {
                      return p
                        ? String(d).replace(/\{(\w+)\}/g, (m, k) =>
                            k in p ? p[k] : m
                          )
                        : d;
                    };
                  const shadow =
                    document.getElementById("__h2f_p1_host__")?.shadowRoot;
                  if (!shadow) return;
                  const countEl = shadow.getElementById("__h2f_count_text__");
                  if (countEl && countEl.innerHTML.indexOf("★") === -1) {
                    countEl.textContent = t(
                      "authUnlimitedExports",
                      "Unlimited Exports"
                    );
                  }
                  const upgEl = shadow.getElementById("__h2f_upgrade_btn__");
                  if (upgEl && upgEl.dataset.e2fState !== "review") {
                    upgEl.textContent = t("authPro", "Pro");
                    upgEl.style.background = "rgba(13,200,100,0.15)";
                    upgEl.style.color = "#0dc864";
                    upgEl.style.border = "1px solid rgba(13,200,100,0.3)";
                    upgEl.style.borderRadius = "20px";
                    upgEl.style.padding = "2px 8px";
                    upgEl.style.fontSize = "11px";
                    upgEl.style.fontWeight = "600";
                    upgEl.style.cursor = "default";
                    upgEl.style.pointerEvents = "none";
                  }
                });
              }
            } else if (typeof status.exportsRemaining === "number") {
              toolbarConfig.exportsLeft = status.exportsRemaining;
              toolbarConfig.plan = "free";
              const total = computeQuotaTotal(status);
              toolbarConfig.exportsTotal = total;
              await chrome.storage.local.set({
                e2f_exports_remaining: status.exportsRemaining,
                e2f_plan: "free",
                e2f_plan_expires_at: null,
                e2f_exports_total: total,
              });

              if (wasBlocked !== (status.exportsRemaining <= 0)) {
                await run((cfg) => window.__e2fShowPhase1Toolbar(cfg), [
                  toolbarConfig,
                ]);
              } else {
                await run(
                  (rem) => {
                    const nFmt =
                      window.__e2fN ||
                      function (_k, n, d, p) {
                        const params = p || { n };
                        return String(d).replace(/\{(\w+)\}/g, (m, k) =>
                          k in params ? params[k] : m
                        );
                      };
                    const shadow =
                      document.getElementById("__h2f_p1_host__")?.shadowRoot;
                    if (!shadow) return;
                    const countEl =
                      shadow.getElementById("__h2f_count_text__");
                    if (countEl && countEl.innerHTML.indexOf("★") === -1) {
                      countEl.textContent = nFmt(
                        "authExportsLeft",
                        rem,
                        "{n} Exports Left",
                        { n: rem }
                      );
                    }
                  },
                  [status.exportsRemaining]
                );
              }
            }
          } catch {}
        })();
      }

      let captureReq = null;
      let selectReq = null;
      let limitHit = false;
      let deadline = Date.now() + 300_000;
      let loginTicks = 0;
      let rerenderTicks = 0;
      let lastInspectMode = null;

      while (Date.now() < deadline) {
        await wait(50);

        if (!LOCAL_MODE && ++rerenderTicks % 8 === 0) {
          const { e2f_rerender_signal: sig } = await chrome.storage.session.get(
            "e2f_rerender_signal"
          );
          if (sig === tab.id) {
            await chrome.storage.session.remove("e2f_rerender_signal");
            reopenPanel = lastInspectMode || null;
            shouldLoop = true;
            break;
          }
        }

        if (!LOCAL_MODE && !toolbarConfig.token && ++loginTicks % 8 === 0) {
          const { e2f_login_signal: loginSig } =
            await chrome.storage.session.get("e2f_login_signal");
          if (loginSig === tab.id) {
            await chrome.storage.session.remove("e2f_login_signal");
            shouldLoop = true;
            break;
          }
          const { e2f_supabase_token: tok } = await chrome.storage.local.get(
            "e2f_supabase_token"
          );
          if (tok) {
            shouldLoop = true;
            break;
          }
        }

        try {
          const state = (
            await run(() => ({
              req: window.__h2fCaptureRequested,
              sel: window.__h2fSelectElementRequested,
              loc: window.__h2fLocaleRequested,
              open: !!document.getElementById("__h2f_p1_host__"),
              inspect: window.__h2fInspectMode || null,
            }))
          )[0].result;

          if (state.inspect) deadline = Date.now() + 60_000;
          lastInspectMode = state.inspect;

          if (state.loc && !state.req && !state.sel) {
            const nextLocale =
              state.loc === "auto"
                ? "auto"
                : SUPPORTED_LOCALES.includes(state.loc)
                  ? state.loc
                  : null;
            await run(() => {
              window.__h2fLocaleRequested = null;
            });
            if (nextLocale) {
              await chrome.storage.local.set({ e2f_locale: nextLocale });
              getI18nBundle(true).catch(() => clearI18nCache());
              reopenPanel = "settings";
              shouldLoop = true;
              break;
            }
          }

          if (state.req) {
            try {
              const checkLocalQuota = () => {
                const left = toolbarConfig.exportsLeft;
                const ok =
                  toolbarConfig.plan === "premium" || left == null || left > 0;
                return Promise.resolve({
                  ok,
                  status: ok ? 200 : 403,
                  text: () =>
                    Promise.resolve(
                      JSON.stringify({
                        exportsRemaining: left,
                        plan: toolbarConfig.plan,
                      })
                    ),
                });
              };

              let checkRes = await checkLocalQuota();
              if (checkRes.status === 401) {
                const refreshed = await refreshAuthToken();
                if (refreshed.token) {
                  toolbarConfig.token = refreshed.token;
                  checkRes = await checkLocalQuota();
                }
              }

              const bodyText = await checkRes.text();
              let bodyJson = {};
              try {
                bodyJson = JSON.parse(bodyText);
              } catch {}

              if (!checkRes.ok) {
                if (checkRes.status === 401) {
                  await renderSessionExpiredUI(run);
                  break;
                }
                await run(() => {
                  window.__h2fCaptureRequested = null;
                });
                await run(() => {
                  const t =
                    window.__e2fT ||
                    function (_k, d, p) {
                      return p
                        ? String(d).replace(/\{(\w+)\}/g, (m, k) =>
                            k in p ? p[k] : m
                          )
                        : d;
                    };
                  const shadow =
                    document.getElementById("__h2f_p1_host__")?.shadowRoot;
                  if (!shadow) return;
                  const expBtn = shadow.getElementById("__h2f_export_btn__");
                  const selBtn = shadow.getElementById("__h2f_sel_btn__");
                  if (expBtn) {
                    expBtn.textContent = t("tbExportBtn", "Export");
                    expBtn.style.width = "";
                    expBtn.style.flexGrow = "1";
                    expBtn.style.boxSizing = "";
                    expBtn.disabled = false;
                    expBtn.style.cursor = "pointer";
                    expBtn.style.opacity = "1";
                  }
                  if (selBtn) {
                    selBtn.disabled = false;
                    selBtn.style.opacity = "1";
                    selBtn.style.pointerEvents = "";
                  }
                  const bottom = shadow.getElementById("__h2f_bottom_row__");
                  if (bottom) {
                    bottom.style.background = "rgba(255,160,0,0.12)";
                    bottom.style.margin = "0 -3px -3px -3px";
                    bottom.style.padding = "6px 12px 7px 12px";
                    bottom.style.borderRadius = "0 0 12px 12px";
                  }
                  const countEl = shadow.getElementById("__h2f_count_text__");
                  if (countEl) {
                    countEl.textContent = t(
                      "authLimitReached",
                      "Monthly limit reached"
                    );
                    countEl.style.color = "#FFA040";
                  }
                  const resetEl = shadow.getElementById("__h2f_reset_text__");
                  if (resetEl) {
                    resetEl.textContent = t(
                      "authTryNextMonth",
                      "Try next month"
                    );
                  }
                  const upgEl = shadow.getElementById("__h2f_upgrade_btn__");
                  if (upgEl) {
                    upgEl.textContent = t("authUpgradeArrow", "✦ Upgrade →");
                    upgEl.style.color = "#FFD700";
                    upgEl.style.fontWeight = "700";
                  }
                });
                limitHit = true;
                break;
              }

              toolbarConfig.plan = bodyJson.plan ?? toolbarConfig.plan;
              toolbarConfig.exportsLeft =
                bodyJson.exportsRemaining ?? toolbarConfig.exportsLeft;
            } catch (err) {
              console.error("Usage check failed:", err);
              await run(() => {
                const t =
                  window.__e2fT ||
                  function (_k, d, p) {
                    return p
                      ? String(d).replace(/\{(\w+)\}/g, (m, k) =>
                          k in p ? p[k] : m
                        )
                      : d;
                  };
                const shadow =
                  document.getElementById("__h2f_p1_host__")?.shadowRoot;
                if (!shadow) return;
                const expBtn = shadow.getElementById("__h2f_export_btn__");
                const selBtn = shadow.getElementById("__h2f_sel_btn__");
                if (expBtn) {
                  expBtn.textContent = t("tbExportBtn", "Export");
                  expBtn.style.width = "";
                  expBtn.style.flexGrow = "1";
                  expBtn.style.boxSizing = "";
                  expBtn.disabled = false;
                  expBtn.style.cursor = "pointer";
                  expBtn.style.opacity = "1";
                }
                if (selBtn) {
                  selBtn.disabled = false;
                  selBtn.style.opacity = "1";
                  selBtn.style.pointerEvents = "";
                }
                window.__h2fCaptureRequested = null;
                const bottom = shadow.getElementById("__h2f_bottom_row__");
                if (bottom) {
                  bottom.style.background = "rgba(255,160,0,0.12)";
                  bottom.style.margin = "0 -3px -3px -3px";
                  bottom.style.padding = "6px 12px 7px 12px";
                  bottom.style.borderRadius = "0 0 12px 12px";
                }
                const countEl = shadow.getElementById("__h2f_count_text__");
                if (countEl) {
                  countEl.textContent = t(
                    "authConnectionError",
                    "Connection error. Try again."
                  );
                }
              });
              break;
            }

            captureReq = state.req;
            await run(() => {
              window.__h2fCaptureRequested = null;
              const host = document.getElementById("__h2f_p1_host__");
              if (host) host.remove();
            });
            break;
          }

          if (state.sel) {
            selectReq = state.sel;
            await run(() => {
              window.__h2fSelectElementRequested = null;
              const host = document.getElementById("__h2f_p1_host__");
              if (host) host.remove();
            });
            break;
          }

          if (!state.open) break;
        } catch {
          if (toolbarConfig.token) break;
        }
      }

      if (
        Date.now() >= deadline &&
        !captureReq &&
        !selectReq &&
        !shouldLoop &&
        !limitHit
      ) {
        try {
          await run(() => {
            const host = document.getElementById("__h2f_p1_host__");
            if (host) host.remove();
          });
        } catch {}
      }

      if (limitHit) shouldLoop = true;
      if (!captureReq && !selectReq && !shouldLoop) break;
      if (!captureReq && !selectReq) continue;

      const VIEWPORT_WIDTHS = { tablet: 768, mobile: 375 };
      const MIN_CUSTOM_WIDTH = 200;
      const MAX_CUSTOM_WIDTH = 3840;
      const activeReq = captureReq || selectReq;
      if (captureReq) beginBusyIcon(tab.id);

      let targetWidth = null;
      if (activeReq.viewport === "custom") {
        const parsedWidth = parseInt(activeReq.customWidth, 10);
        if (
          Number.isFinite(parsedWidth) &&
          parsedWidth >= MIN_CUSTOM_WIDTH &&
          parsedWidth <= MAX_CUSTOM_WIDTH
        ) {
          targetWidth = parsedWidth;
        }
      } else {
        targetWidth = VIEWPORT_WIDTHS[activeReq.viewport] || null;
      }

      if (targetWidth) {
        const win = await chrome.windows.get(tab.windowId);
        const innerW = (await run(() => window.innerWidth))[0].result;
        const chromeDelta = win.width - innerW;
        if (!(await run(() => window.__h2fOriginalWindowSize))[0].result) {
          await run(
            (w, l) => {
              window.__h2fOriginalWindowSize = { width: w, left: l };
            },
            [win.width, win.left]
          );
        }
        await chrome.windows.update(tab.windowId, {
          width: targetWidth + chromeDelta,
        });
        await wait(1000);
      } else {
        const origSize = (await run(() => window.__h2fOriginalWindowSize))[0]
          .result;
        if (origSize) {
          await chrome.windows.update(tab.windowId, {
            width: origSize.width,
            left: origSize.left,
          });
          await run(() => {
            window.__h2fOriginalWindowSize = null;
          });
          await wait(500);
        }
      }

      if (captureReq) {
        try {
          await run(showScrollOverlay);
          const { totalHeight, stepSize } = (
            await run(() => ({
              totalHeight: Math.max(
                0,
                document.documentElement.scrollHeight - window.innerHeight
              ),
              stepSize: Math.floor(0.75 * window.innerHeight),
            }))
          )[0].result;

          await run(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await wait(300);

          if (totalHeight > 0 && stepSize > 0) {
            const steps = Math.ceil(totalHeight / stepSize);
            for (let i = 1; i <= steps; i++) {
              const scrollY = Math.min(i * stepSize, totalHeight);
              const pct = Math.round((i / steps) * 90);
              const cancelled = (
                await run(
                  (y, p) => {
                    const t =
                      window.__e2fT ||
                      function (_k, d, pr) {
                        return pr
                          ? String(d).replace(/\{(\w+)\}/g, (m, k) =>
                              k in pr ? pr[k] : m
                            )
                          : d;
                      };
                    if (window.__h2fCancelCapture) return true;
                    window.scrollTo({ top: y, behavior: "instant" });
                    const ov = window.__h2fOverlay;
                    if (ov) {
                      ov.lbl.textContent = t(
                        "preProgress",
                        "Preparing page... {p}%",
                        { p }
                      );
                      ov.fill.style.width = `${p}%`;
                    }
                    return false;
                  },
                  [scrollY, pct]
                )
              )[0].result;
              if (cancelled) break;
              await wait(500);
            }
          }

          await run(() => {
            const t =
              window.__e2fT ||
              function (_k, d, pr) {
                return pr
                  ? String(d).replace(/\{(\w+)\}/g, (m, k) =>
                      k in pr ? pr[k] : m
                    )
                  : d;
              };
            window.scrollTo({ top: 0, behavior: "instant" });
            const ov = window.__h2fOverlay;
            if (ov && !window.__h2fCancelCapture) {
              ov.lbl.textContent = t("preStarting", "Starting capture...");
              ov.fill.style.width = "100%";
            }
          });
          await wait(300);
        } catch (err) {
          console.warn("Pre-scroll failed, continuing:", err);
          try {
            await run(() => {
              if (window.__h2fOverlay) {
                window.__h2fOverlay.host.remove();
                window.__h2fOverlay = null;
              }
            });
          } catch {}
        }

        const wasCancelled = (
          await run(() => {
            const c = !!window.__h2fCancelCapture;
            window.__h2fCancelCapture = false;
            if (c) {
              const host = document.getElementById("__h2f_prescroll_host__");
              if (host) host.remove();
              window.__h2fOverlay = null;
            }
            return c;
          })
        )[0].result;

        if (wasCancelled) {
          const origSize = (await run(() => window.__h2fOriginalWindowSize))[0]
            .result;
          if (origSize) {
            try {
              await chrome.windows.update(tab.windowId, {
                width: origSize.width,
                left: origSize.left,
              });
            } catch {}
            await run(() => {
              window.__h2fOriginalWindowSize = null;
            });
          }
          shouldLoop = true;
          continue;
        }

        if (!LOCAL_MODE) {
          try {
            const count =
              ((await chrome.storage.local.get("e2f_export_count"))
                .e2f_export_count || 0) + 1;
            await chrome.storage.local.set({ e2f_export_count: count });
            if (count % 5 === 0) showReviewNudge = true;
          } catch {}
        }

        const isPremium = toolbarConfig.plan === "premium";
        if (
          toolbarConfig.plan === "free" &&
          typeof toolbarConfig.exportsLeft === "number"
        ) {
          toolbarConfig.exportsLeft = Math.max(0, toolbarConfig.exportsLeft - 1);
          try {
            await chrome.storage.local.set({
              e2f_exports_remaining: toolbarConfig.exportsLeft,
            });
          } catch {}
        }

        if (!LOCAL_MODE && !isPremium) {
          (async () => {
            try {
              const doIncrement = (tok) =>
                fetch(`${API_BASE}/api/exports/increment`, {
                  method: "POST",
                  headers: { Authorization: `Bearer ${tok}` },
                });
              let res = await doIncrement(toolbarConfig.token);
              if (res.status === 401) {
                const refreshed = await refreshAuthToken();
                if (refreshed.token) {
                  toolbarConfig.token = refreshed.token;
                  res = await doIncrement(refreshed.token);
                }
              }
              if (res.ok) {
                let data = {};
                try {
                  data = JSON.parse(await res.text());
                } catch {}
                if (data && typeof data.exportsRemaining === "number") {
                  toolbarConfig.exportsLeft = data.exportsRemaining;
                  if (data.plan) toolbarConfig.plan = data.plan;
                  const total = computeQuotaTotal(data);
                  if (total != null) toolbarConfig.exportsTotal = total;
                  await chrome.storage.local.set({
                    e2f_exports_remaining: data.exportsRemaining,
                    e2f_plan: toolbarConfig.plan,
                    ...(total != null ? { e2f_exports_total: total } : {}),
                    e2f_status_fetched_at: Date.now(),
                    e2f_status_year_month: new Date().toISOString().slice(0, 7),
                  });
                }
              }
            } catch {}
          })();
        }
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        world: "MAIN",
        files: ["capture.js"],
      });

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          world: "MAIN",
          func: installButtonTextNormalizer,
        });
      } catch {}

      if (captureReq) {
        const frameNonce = makeUuid("e2f");
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            world: "MAIN",
            func: installFrameMachinery,
            args: [frameNonce],
          });
        } catch {}

        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          func: executeCapture,
        });

        try {
          await run(() => {
            const host = document.getElementById("__h2f_prescroll_host__");
            if (host) host.remove();
            window.__h2fOverlay = null;
          });
        } catch {}

        try {
          await run(showSuccessCard, [SUCCESS_CARD_MS]);
        } catch {}
        playSuccessIcon().catch(() => {});

        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            world: "MAIN",
            func: cleanupFrameTags,
          });
        } catch {}

        try {
          await wait(8250);
        } catch {}
        shouldLoop = true;
      } else {
        const selectNonce = makeUuid("h2f-sel");
        try {
          await run(() => {
            window.__h2fSelectRelayDone = false;
            window.__h2fSelectNeedsGesture = false;
            window.__h2fCancelSelectElement = null;
          });
        } catch {}
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            world: "MAIN",
            func: installSelectRelay,
            args: [selectNonce],
          });
        } catch {}

        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          func: executeSelectElement,
        });

        const selectDeadline = Date.now() + 120_000;
        while (Date.now() < selectDeadline) {
          await wait(200);
          try {
            const st = (
              await run(() => ({
                cancel: !!window.__h2fCancelSelectElement,
                open: !!document.getElementById(
                  "__figma_capture_toolbar_host__"
                ),
                relayDone: !!window.__h2fSelectRelayDone,
                fallback: !!window.__h2fSelectNeedsGesture,
              }))
            )[0].result;

            if (st.cancel) {
              await run(() => {
                window.__h2fCancelSelectElement = null;
              });
              shouldLoop = true;
              break;
            }
            if (st.relayDone) {
              if (!st.fallback) {
                try {
                  await run(showSuccessCard, [SUCCESS_CARD_MS]);
                  await wait(8250);
                } catch {}
              }
              shouldLoop = true;
              break;
            }
            if (!st.open) {
              try {
                await run(showSuccessCard, [SUCCESS_CARD_MS]);
                await wait(8250);
              } catch {}
              shouldLoop = true;
              break;
            }
          } catch {
            break;
          }
        }

        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            world: "MAIN",
            func: endSelectRelay,
          });
        } catch {}

        try {
          await run(() => {
            if (window.__e2f_savedTitle !== undefined) {
              try {
                document.title = window.__e2f_savedTitle;
              } catch {}
              delete window.__e2f_savedTitle;
            }
            try {
              document.body.removeAttribute("data-e2f-build");
              document.body.removeAttribute("data-e2f-owner");
            } catch {}
            try {
              window.__e2fAlignInputButtonText = undefined;
            } catch {}
            try {
              if (window.__e2fButtonNormalizerOwnsSplice) {
                window.__e2fSpliceFrames = undefined;
              }
            } catch {}
            try {
              window.__e2fButtonNormalizerOwnsSplice = undefined;
            } catch {}
          });
        } catch {}
      }
    } while (shouldLoop);
  } catch (err) {
    console.error("Pipeline failed:", err);
    try {
      await run(() => {
        const host = document.getElementById("__h2f_p1_host__");
        if (host) host.remove();
        if (window.__h2fOverlay) {
          window.__h2fOverlay.host.remove();
          window.__h2fOverlay = null;
        }
      });
    } catch {}
  } finally {
    activePipelineTab = null;
    settleIcon();
    chrome.storage.session.remove(["e2f_anon_toolbar_tab", "e2f_login_signal"]);
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        world: "MAIN",
        func: cleanupInspectScan,
      });
    } catch {}
  }
}
