# Local Mode Plan — Export to Figma (Reconstructed)

> **Target:** [`extension/`](../extension) (unpacked Chrome MV3 reconstruction of the minified v1.3.0 extension, zero build step)
> **Goal:** Run all capture, inspection, and export features without an account, export quota, background vendor HTTP requests, uninstall beacons, or vendor/Chrome Web Store UI links.
> **Strategy:** Add a single `LOCAL_MODE` flag in [`constants.js`](../extension/src/background/constants.js) to disable vendor network sync, uninstall beacons, and account/upsell UI while reusing existing unlimited-quota paths, and remove `content_scripts` from [`manifest.json`](../extension/manifest.json) to stop auth-bridge injection.

> [!CAUTION]
> **Proprietary License Notice:** Source headers in [`extension/`](../extension) (for example, [`transmitter.js`](../extension/transmitter.js#L29-L31) and [`unsupported.html`](../extension/unsupported.html#L30-L32)) mark the codebase proprietary and prohibit copying, modification, reverse-engineering, redistribution, and republication. This plan assumes authorized local-only testing and modification; do not redistribute or republish any modified version.

---

## 1. Problem Statement

The reconstructed Export to Figma extension ([`extension/`](../extension)) performs DOM-to-Figma clipboard serialization, design-system doc generation, color/font/image inspection, and ZIP/ACO/PDF exports locally, but ties toolbar startup and export execution to vendor account and quota state (`exporttofigma.com`, Supabase authentication, and Paddle billing).

In stock operation, signed-out sessions enforce a sign-in gate, active free-tier sessions enforce a monthly export quota, and cached tokens trigger `GET /api/exports/status` — calling `refreshAuthToken()` on HTTP 401 and running `renderSessionExpiredUI()` on definitive refresh failure or a repeated 401 (replacing action buttons with `"Sign In to Export"` and setting the status row to `"Session expired"`). Seeding fake auth tokens in `chrome.storage.local` alone fails because the status sync transmits the token to the vendor server, receives HTTP 401, and locks the toolbar.

---

## 2. Goals & Non-Goals

### Goals

- Enable full-page `Export`, `Select Element`, and all inspect/export tools without an account or export cap:
  - `Overview`, `Inspect element`, `Fonts`, `Colors` (including `adobe-swatch.aco`, an Adobe Color Swatch binary, and `palette.pdf`), `Images` ZIP, `Eyedropper`, `Settings`, and `Viewport presets` (`Desktop`, `Tablet`, `Mobile`, `Custom`).
  - `design.md` exports: `DESIGN.md`, `SKILL.md` (for Claude Code), `design-system.mdc` (for Cursor), and `AGENTS.md` (for Codex) — AI-assistant design-system and rule files.
- Eliminate all automatic background vendor HTTP calls (`GET /api/exports/status`, `POST /api/auth/refresh`, `POST /api/exports/increment`), disable uninstall-beacon registration (`chrome.runtime.setUninstallURL`) and local auth-polling (`e2f_anon_toolbar_tab` / `e2f_rerender_signal`), and remove clickable vendor and Chrome Web Store (`CWS`) links from the toolbar and Settings UI.
- Purge cached `e2f_*` auth keys (`AUTH_STORAGE_KEYS`), `e2f_export_count`, and legacy v1 `h2f_*` keys (from the earlier "HTML to Figma" naming) on install, startup, and service-worker boot so prior sessions never leak user names or trigger auth storage listeners.
- Keep the patch reversible via `LOCAL_MODE = false` (plus restoring `content_scripts` in [`manifest.json`](../extension/manifest.json)) without rewriting unrelated capture or scanner modules.

### Non-Goals

- **Deleting dead vendor code upfront:** Removing [`auth.js`](../extension/src/background/auth.js), [`transmitter.js`](../extension/transmitter.js), and unreachable UI branches is deferred to [Section 8 (Future Work)](#8-future-work-optional-hard-fork).
- **Blocking page-asset or optional `#figmacapture` Figma fetches:** [`capture.js`](../extension/capture.js) runs client-side without calling `exporttofigma.com`, but fetches page-referenced images/videos (`fetchImageBlob`, `cloneCorsVideoElement`) and supports URL hashes starting with `#figmacapture` containing `figmacapture` and `figmaendpoint` parameters to `POST` captures to `ALLOWED_FIGMA_DOMAINS` via `submitCaptureToFigma`; [`zip.js`](../extension/src/background/zip.js) fetches user-selected page media. These features remain unchanged.
- **Scrubbing passive attribution text or hardening pre-existing message channels:** Generated artifact watermarks ([`designmd.js`](../extension/designmd.js), [`scanners.js`](../extension/src/toolbar/scanners.js), [`zip.js`](../extension/src/background/zip.js)), source copyright headers, unused URL constants, and pre-existing `h2f_download`/`h2f_pref`/`h2f_zip` `window.postMessage` validation ([`pipeline.js#L190-L210`](../extension/src/background/pipeline.js#L190-L210), [`background.js#L74-L108`](../extension/background.js#L74-L108)) are out of scope.

---

## 3. Proposed Architecture

The extension operates across an ESM service worker, `MAIN`-world page scripts, an `ISOLATED`-world message relay, extension popups, and Chrome storage:

1. **ESM Service Worker ([`background.js`](../extension/background.js) and [`src/background/`](../extension/src/background)):**
   Listens for toolbar icon clicks (`chrome.action.onClicked` / `Alt+Shift+E`), the element-select shortcut (`e2f-select-element` via `chrome.commands.onCommand`), and context-menu clicks (`chrome.contextMenus.onClicked`) to launch the capture pipeline ([`pipeline.js`](../extension/src/background/pipeline.js)) for the active tab (tracked via the module-level `activePipelineTab` singleton so duplicate clicks on the same tab do not spawn a second loop).
   - `LOCAL_MODE = true` in [`constants.js`](../extension/src/background/constants.js) controls all runtime gating.
   - [`background.js`](../extension/background.js) keeps the runtime extension-ID check (`EXPECTED_EXTENSION_ID`, which only logs via `console.debug`), locale-bundle refreshes, and local download/ZIP/preference message handlers active. In `LOCAL_MODE`, it clears any previously registered uninstall beacon URL, purges cached auth and legacy v1 storage keys on boot/install/startup, and skips auth storage listeners (`e2f_rerender_signal`, a session-storage flag emitted when `e2f_plan` or `e2f_user_email` changes on `activePipelineTab`) and legacy key migration.
   - [`pipeline.js`](../extension/src/background/pipeline.js) injects an `ISOLATED`-world `window.addEventListener("message", ...)` relay (`L169–212`) plus `MAIN`-world UI and capture scripts only upon user invocation (never passively on page load). The relay forwards `MAIN`-world `h2f_download` (file downloads via `chrome.downloads.download`), `h2f_pref` (saving preferences such as `e2f_hide_font_hint` to `chrome.storage.local`), and `h2f_zip` (remote media fetching/archiving via `zip.js`) requests to [`background.js`](../extension/background.js). `pipeline.js` overrides `toolbarConfig` (`localMode: true`, `token: "local"`, `plan: "premium"`, `exportsLeft: null`, `email: "Local Mode"`, `name: null`, `exportsTotal: null`, `planExpiresAt: null`) across the world boundary, and gates status sync, export increment requests, review-nudge counter writes, local session polling, and session-expired UI transitions. [`auth.js`](../extension/src/background/auth.js) adds a secondary `LOCAL_MODE` early return inside token refresh.

2. **MAIN-World Toolbar, Scanners & Capture Scripts:**
   Injected sequentially into the active tab by [`pipeline.js`](../extension/src/background/pipeline.js) via `chrome.scripting.executeScript` (classic IIFEs with no ESM imports or `chrome.storage` access):
   - **Toolbar & Panels ([`src/toolbar/`](../extension/src/toolbar)):** [`context.js`](../extension/src/toolbar/context.js) initializes the shared `window.__e2fToolbarNS` (`NS`) namespace (`NS.state`, `NS.URLS`, DOM helpers); [`scanners.js`](../extension/src/toolbar/scanners.js) scans page styles/media; [`toolbar.js`](../extension/src/toolbar/toolbar.js) mounts the primary floating bar (`__e2fShowPhase1Toolbar`, historically named "Phase 1 Toolbar" — no separate Phase 2 toolbar exists) and reads `config.localMode` to display `"Local"` instead of `"Pro"`; panel modules (`src/toolbar/panels/*`) render into the shared expandable drawer (`showInspectPanel()` in `context.js`), where [`settings.js`](../extension/src/toolbar/panels/settings.js) reads `config.localMode` to show `"Local"` / `"Unlimited Exports"` and hide billing, support, and Chrome Web Store links.
   - **Root Injected Tools & Popups (untouched):** [`capture.js`](../extension/capture.js) (DOM-to-Figma serializer, only injected on user Export/Select), [`designmd.js`](../extension/designmd.js), [`eyedropper.js`](../extension/eyedropper.js), [`inspect.js`](../extension/inspect.js), [`inspect-scan.js`](../extension/inspect-scan.js), and the restricted-page popup ([`unsupported.html`](../extension/unsupported.html), [`unsupported.js`](../extension/unsupported.js), [`e2f-i18n-page.js`](../extension/e2f-i18n-page.js)).

3. **Content Scripts ([`manifest.json`](../extension/manifest.json)):**
   Removing `content_scripts` stops Chrome from injecting [`transmitter.js`](../extension/transmitter.js) on `exporttofigma.com/*`. Leaving [`transmitter.js`](../extension/transmitter.js) on disk unreferenced renders it inert while allowing manifest-only rollback.

---

## 4. Alternatives Considered

| Option | Decision | Trade-off / Rejection Rationale |
|---|---|---|
| **`LOCAL_MODE` flag + `"premium"` path reuse vs. one-pass hard deletion** | **Chosen:** `LOCAL_MODE` flag (hard deletion deferred to [Section 8](#8-future-work-optional-hard-fork)) | Hard deletion removes ~900 lines upfront, creates a larger diff against the v1.3.0 baseline, and forfeits a source-level `LOCAL_MODE = false` toggle. |
| **Inline `!LOCAL_MODE` guards vs. extracted entitlement provider (`auth.js`)** | **Chosen:** Inline `!LOCAL_MODE` guards + fallback early returns | Extracting a `localProvider`/`remoteProvider` adapter avoids setting synthetic `token`/`plan` fields, but requires rewriting pipeline control flow and all UI signed-in checks. Inline gating plus early returns in [`auth.js`](../extension/src/background/auth.js) and `renderSessionExpiredUI()` disables vendor network sync and session-expired lockouts with a minimal diff. |
| **Code-level gating vs. `declarativeNetRequest` / `fetch` stubbing / fake token seeding** | **Chosen:** Code-level gating | Fake token seeding fails with HTTP 401 -> `renderSessionExpiredUI()`. Network-only blocking (`declarativeNetRequest` or `fetch` stubbing) leaves `setUninstallURL`, the 5-export review nudge, Settings vendor links, and storage polling active (note: network errors during status sync are swallowed silently, and `401` stubs trigger `renderSessionExpiredUI()` if token refresh returns `"definitive"` or the retried status request returns `401`). |
| **Propagate `config.localMode` via `toolbarConfig` vs. `chrome.storage` reads** | **Chosen:** `toolbarConfig.localMode` | Toolbar scripts execute in `MAIN` world and lack access to `chrome.storage` APIs. [`pipeline.js`](../extension/src/background/pipeline.js) already serializes `toolbarConfig` across the world boundary. |
| **Keep `host_permissions: <all_urls>` vs. `activeTab` + optional host permissions** | **Chosen:** Keep `<all_urls>` | [`zip.js`](../extension/src/background/zip.js#L208) fetches page images, external SVGs, Lottie JSON, and videos from arbitrary third-party CDNs in the service worker, and [`pipeline.js`](../extension/src/background/pipeline.js#L261) injects scripts with `allFrames: true` across cross-origin iframes. |

---

## 5. Risks, Constraints & Mitigations

| Risk / Constraint | Impact | Mitigation |
|---|---|---|
| Missing `Edit B` (status sync gate on [`pipeline.js#L316`](../extension/src/background/pipeline.js#L316) in [Step 1.3](#step-13-extensionsrcbackgroundpipelinejs)) | `GET /api/exports/status` is sent when online (typically returning HTTP 401; `if (LOCAL_MODE) return;` in `renderSessionExpiredUI()` still blocks the UI swap) | [Step 4.2](#step-42-static-network-audit) static audit + **online** Zero-beacon test in Service Worker DevTools |
| Stale `e2f_*` / `h2f_*` keys or persisted `uninstallURL` from prior installs | Cached `e2f_user_name` leaks into Settings UI; `h2f_*` migration re-populates keys; prior `uninstallURL` persists across reloads or extension disable/enable toggles | [Step 1.3](#step-13-extensionsrcbackgroundpipelinejs) (`Edit A`, local identity override) overrides in-memory `toolbarConfig`; [Step 1.4](#step-14-extensionbackgroundjs) purges `chrome.storage.local` (including `e2f_export_count`), gates `h2f_*` migration, and calls `setUninstallURL("")` on boot/install/startup |
| Pre-existing `<all_urls>` + unvalidated `h2f_download`/`h2f_pref`/`h2f_zip` `postMessage` relay ([`pipeline.js#L190-L210`](../extension/src/background/pipeline.js#L190-L210)) | While `LOCAL_MODE = true`, `Edit A` overrides `toolbarConfig` so pages cannot spoof Local Mode identity/plan. However, once the toolbar opens on a tab, the relay remains attached for that tab's lifetime: scripts on that tab can post `h2f_zip` (fetching arbitrary cross-origin or `localhost`/LAN URLs via `<all_urls>` and returning bytes via `window.postMessage`), `h2f_download`, or `h2f_pref` (mutating `e2f_locale` or planting `AUTH_STORAGE_KEYS`/`LEGACY_H2F_AUTH_KEYS` that take effect upon Temporary Rollback) | Accepted pre-existing baseline residual risk ([Non-Goals](#non-goals)); follow the [Section 7](#7-rollback) rollback order (purge storage **before** setting `LOCAL_MODE = false`, and close/reload tabs where the toolbar was opened) |
| Single-active-tab pipeline concurrency (`pipeline.js#L36,L141-L142,L1167`, `icons.js#L13-L19`) | Opening the toolbar on Tab A and invoking it on Tab B before closing Tab A overwrites `activePipelineTab = tabB.id` and runs two concurrent poll loops; closing Tab A resets `activePipelineTab = null` and settles shared icon animation state | Operational constraint from baseline: close the toolbar on Tab A before invoking the extension on Tab B |
| `file://` URL access & English-only `"Local"` / `"Local Mode"` labels | Chrome blocks `file://` injection unless **Allow access to file URLs** is enabled in `chrome://extensions` (`file://` pages are outside the [Step 4.3](#step-43-manual-browser-matrix) matrix); `"Local"` and `"Local Mode"` stay in English when switching languages (while `authUnlimitedExports` localizes via `_locales/`) | Accepted baseline Chrome permission behavior and minimal-diff constraint (leaves `_locales/` untouched) |
| Keeping `auth.js` & unreachable UI branches behind `LOCAL_MODE` | Future edits inside `pipeline.js`, `toolbar.js`, or `settings.js` must preserve `!LOCAL_MODE` / `config.localMode` guards | Re-run [Step 4.2](#step-42-static-network-audit) and the online Zero-beacon test after any future modifications to these files, or remove dead branches per [Section 8](#8-future-work-optional-hard-fork) |

---

## 6. Implementation Plan

### Target Scope & File Boundary

All production code edits occur inside [`extension/`](../extension) under this allowlist; [Phase 0](#phase-0-backup) creates `backup/stock-1.3.0/` outside `extension/` as a pre-flight backup directory:

| Repository-Relative Path | Action | Purpose |
|---|---|---|
| `backup/stock-1.3.0/` | **Create (Phase 0 only)** | Pre-flight backup copy outside `extension/` |
| [`extension/src/background/constants.js`](../extension/src/background/constants.js) | **Modify** | Export `LOCAL_MODE = true` and `LEGACY_H2F_AUTH_KEYS` |
| [`extension/src/background/auth.js`](../extension/src/background/auth.js) | **Modify** | Add `if (LOCAL_MODE)` early return in `refreshAuthToken()` |
| [`extension/src/background/pipeline.js`](../extension/src/background/pipeline.js) | **Modify** | Inject local config, gate status sync/increment/nudge/polling/session-expired UI |
| [`extension/background.js`](../extension/background.js) | **Modify** | Clear uninstall URL, purge auth storage on boot/install/startup, gate `onChanged` & `h2f_*` migration |
| [`extension/src/toolbar/toolbar.js`](../extension/src/toolbar/toolbar.js) | **Modify** | Display `"Local"` status chip instead of `"Pro"` |
| [`extension/src/toolbar/panels/settings.js`](../extension/src/toolbar/panels/settings.js) | **Modify** | Update `chip` inside `mkCardFoot` to `"Local"`, hide Manage Account / Help & support / Rate Extension |
| [`extension/manifest.json`](../extension/manifest.json) | **Modify** | Remove `content_scripts` (`transmitter.js`) injection |
| [`extension/transmitter.js`](../extension/transmitter.js) | **Untouched** | Retained unreferenced on disk for temporary rollback; deleted only in [Section 8](#8-future-work-optional-hard-fork) |
| All remaining files (`capture.js`, `designmd.js`, `e2f-i18n-page.js`, `eyedropper.js`, `inspect*.js`, `unsupported.*`, `src/background/{i18n,icons,injectors,zip}.js`, `src/toolbar/{context,scanners}.js`, non-settings panels, `_locales/`, `icons/`) | **Untouched** | No modifications required |

### Identity, Quota, and Vendor Touchpoints

| # | Touchpoint | Location | Behavior Before Patch |
|---|---|---|---|
| 1 | `GET /api/exports/status` + Supabase token refresh | [`pipeline.js#L316-L491`](../extension/src/background/pipeline.js#L316-L491), [`auth.js#L29-L80`](../extension/src/background/auth.js#L29-L80) | Syncs plan/quota. On 401, calls `refreshAuthToken()` (`POST /api/auth/refresh`, returning `{ token }` on success, `{ reason: "transient" }` on network/5xx errors, or `{ reason: "definitive" }` on 4xx/missing token); calls `renderSessionExpiredUI()` on definitive failure or repeated 401. |
| 2 | Anonymous login polling | [`pipeline.js#L312-L314`](../extension/src/background/pipeline.js#L312-L314), [`pipeline.js#L516-L531`](../extension/src/background/pipeline.js#L516-L531) | Registers `e2f_anon_toolbar_tab` and polls `chrome.storage.session`/`local` for `e2f_login_signal` / `e2f_supabase_token` when `!toolbarConfig.token`. |
| 3 | Local quota gate (`checkLocalQuota`) & free decrement | [`pipeline.js#L568-L583`](../extension/src/background/pipeline.js#L568-L583), [`pipeline.js#L941-L952`](../extension/src/background/pipeline.js#L941-L952) | Local check (no network): returns `{ ok: true, status: 200 }` if `toolbarConfig.plan === "premium" || left == null || left > 0`, else `{ ok: false, status: 403 }` (never returns `401`). `L941–952` decrements `e2f_exports_remaining` for `plan === "free"`. |
| 4 | `POST /api/exports/increment` | [`pipeline.js#L954-L991`](../extension/src/background/pipeline.js#L954-L991) | Increments server export count when `!isPremium` (uses `computeQuotaTotal`, which computes `limit` or `exportsUsed + exportsRemaining` from server JSON payloads to update `e2f_exports_total`). |
| 5 | Uninstall beacon, auth listeners & `h2f_*` migration | [`background.js#L144-L197`](../extension/background.js#L144-L197), [`background.js#L201`](../extension/background.js#L201), [`background.js#L213-L241`](../extension/background.js#L213-L241) | Sets `chrome.runtime.setUninstallURL(UNINSTALL_URL)` (`exporttofigma.com/uninstall`), emits `e2f_rerender_signal`, and migrates legacy v1 `h2f_*` storage keys. |
| 6 | Auth bridge content script | [`transmitter.js`](../extension/transmitter.js) + [`manifest.json#L64-L74`](../extension/manifest.json#L64-L74) | Accepts `H2F_AUTH_TOKEN` and `H2F_AUTH_LOGOUT` from `trustedOrigins` (`exporttofigma.com`, `localhost:3000`, `*.vercel.app`) and writes/removes tokens in `chrome.storage.local`. |
| 7 | Account, upsell, review & vendor links | [`toolbar.js#L475-L568`](../extension/src/toolbar/toolbar.js#L475-L568), [`toolbar.js#L904-L963`](../extension/src/toolbar/toolbar.js#L904-L963), [`settings.js#L537-L634`](../extension/src/toolbar/panels/settings.js#L537-L634), [`settings.js#L813-L892`](../extension/src/toolbar/panels/settings.js#L813-L892) | Renders Sign-in/Upgrade buttons, `Pro` chip, 5-export review nudge (`showReviewNudge` -> `"Saved you time?"`), Paddle `Manage Account` link, `FAQs`/`Privacy`/`Report bug` (`openDiagnosticsMail`, which opens a `mailto:hello@exporttofigma.com` draft), and `Rate Extension` footer. |

### Phase 0: Backup

Run all PowerShell commands in this plan from the workspace root (`d:\Reverse Engineer Anything\ToFig`). Create a non-destructive copy of `extension/` before editing any files (note: `backup/stock-1.3.0/` backs up source files only; [Step 1.4](#step-14-extensionbackgroundjs) clears existing auth keys in Chrome's `chrome.storage.local` profile):

```powershell
if (Test-Path "backup/stock-1.3.0") { throw "backup/stock-1.3.0 already exists" }
Copy-Item -Recurse "extension" "backup/stock-1.3.0"
```

*Checkpoint (Phase 0):* Verify `Test-Path "backup/stock-1.3.0/manifest.json"` returns `True`.

### Phase 1: Core Service-Worker & Pipeline Bypass

#### Step 1.1: [`extension/src/background/constants.js`](../extension/src/background/constants.js)

1. Export `LOCAL_MODE` immediately below `POPUP_VERSION` (`L5`):

   ```js
   export const POPUP_VERSION = Date.now();
   export const LOCAL_MODE = true; // Disable vendor network sync, quotas, beacons, and account UI
   ```

2. Export `LEGACY_H2F_AUTH_KEYS` immediately below `AUTH_STORAGE_KEYS` (`L19–30`; note that `AUTH_STORAGE_KEYS` intentionally excludes user preferences `e2f_locale` and `e2f_hide_font_hint` so startup purging preserves them):

   ```js
   export const LEGACY_H2F_AUTH_KEYS = [
     "h2f_supabase_token",
     "h2f_user_email",
     "h2f_exports_remaining",
     "h2f_plan",
   ];
   ```

#### Step 1.2: [`extension/src/background/auth.js`](../extension/src/background/auth.js)

Import `LOCAL_MODE` alongside `API_BASE` (`L1`) and return `{ reason: "definitive" }` inside `refreshAuthToken()` (`L29–30`) as a fallback guard if called outside `pipeline.js` (note: in `pipeline.js#L368-L371`, `{ reason: "definitive" }` invokes `renderSessionExpiredUI(run)` — which returns early in `LOCAL_MODE` — and immediately exits the background sync IIFE without modifying the toolbar DOM):

```js
// before:
import { API_BASE } from "./constants.js";
// after:
import { API_BASE, LOCAL_MODE } from "./constants.js";
```

```js
export function refreshAuthToken() {
  if (LOCAL_MODE) return Promise.resolve({ reason: "definitive" });
  if (refreshInFlight) return refreshInFlight;
```

#### Step 1.3: [`extension/src/background/pipeline.js`](../extension/src/background/pipeline.js)

Import `LOCAL_MODE` from `./constants.js` (`L1–8`):

```js
import {
  API_BASE,
  AUTH_STORAGE_KEYS,
  LOCAL_MODE,
  LOCALE_NAMES,
  POPUP_VERSION,
  SUPPORTED_LOCALES,
  TOOLBAR_SCRIPT_FILES,
} from "./constants.js";
```

Apply the following edits inside `pipeline.js`:

1. **Guard `renderSessionExpiredUI` (`L50`):**

   ```js
   async function renderSessionExpiredUI(run) {
     if (LOCAL_MODE) return;
     sessionEpoch++;
   ```

2. **Force local unlimited identity (`Edit A`, immediately after `toolbarConfig` initialization at `~L254`):**
   `L225–235` reads `e2f_supabase_token` and other keys into `stored`, and `L238` assigns `stored.e2f_supabase_token` to `toolbarConfig.token`. Immediately afterward, `Edit A` sets 8 properties (adding `localMode: true` and overriding all 7 existing identity/quota fields) before `toolbarConfig` is passed as `cfg` to `window.__e2fShowPhase1Toolbar(cfg)` (`L273`):

   ```js
   if (LOCAL_MODE) {
     toolbarConfig.localMode = true;
     toolbarConfig.token = "local";      // satisfies toolbar's isSignedIn check (!!config.token)
     toolbarConfig.plan = "premium";     // passes checkLocalQuota() (no 403); sets isPremium = true (L941)
     toolbarConfig.exportsLeft = null;   // unlimited
     toolbarConfig.exportsTotal = null;  // clear any cached quota total
     toolbarConfig.name = null;          // prevent cached e2f_user_name from rendering in Settings
     toolbarConfig.email = "Local Mode"; // rendered in toolbar status row & Settings profile card
     toolbarConfig.planExpiresAt = null; // omit renewal/expiry text
   }
   ```

3. **Disable status sync (`Edit B`, `L316`):**

   ```js
   // before: if (toolbarConfig.token) {
   if (!LOCAL_MODE && toolbarConfig.token) {
   ```

   With `Edit A` (`plan: "premium"` -> `checkLocalQuota()` returns `200` and `isPremium` is `true`) and `Edit D` (`L954`), this bypasses HTTP `401` retries (`refreshAuthToken()` at `L365`, `L964`), `renderSessionExpiredUI()` (`L369`, `L380`), `computeQuotaTotal()` (`L447`, `L978`), and the `403` limit-reached path (`L600–668`).

4. **Disable anonymous-login and `e2f_rerender_signal` polling (`L312`, `L504`, `L516`):**
   `runCapturePipeline` wraps its UI wait loop in `do { ... } while (shouldLoop)` (`L221–1153`), containing an inner `while (Date.now() < deadline)` poll loop (`L501–746`, with `deadline` initialized at `L496` as `Date.now() + 300_000`) that checks `window.__h2fCaptureRequested`, `window.__h2fSelectElementRequested`, and `window.__h2fLocaleRequested` inside a `try/catch`. In stock signed-out mode (`!toolbarConfig.token`), `L744` (`catch { if (toolbarConfig.token) break; }`) ignores `executeScript` errors so a user can sign in on another tab; in `LOCAL_MODE`, `token` is `"local"`, so **leaving `L744` untouched** exits immediately on tab close or restricted `chrome://` navigation instead of spinning for 5 minutes:

   ```js
   // L312 — before:
   if (!toolbarConfig.token) {
   // L312 — after:
   if (!LOCAL_MODE && !toolbarConfig.token) {
   ```

   ```js
   // L504 — before:
   if (++rerenderTicks % 8 === 0) {
   // L504 — after:
   if (!LOCAL_MODE && ++rerenderTicks % 8 === 0) {
   ```

   ```js
   // L516 — before:
   if (!toolbarConfig.token && ++loginTicks % 8 === 0) {
   // L516 — after:
   if (!LOCAL_MODE && !toolbarConfig.token && ++loginTicks % 8 === 0) {
   ```

5. **Disable export-counter storage writes and review nudge (`Edit C`, `L933–939`):**
   After an export finishes (`L1049`), `pipeline.js` sets `shouldLoop = true`, loops back to `L221`, and copies the local `showReviewNudge` flag into `toolbarConfig.showReviewNudge` (`L242`) for the next toolbar render (`L273`). Gating `L933–939` keeps `showReviewNudge` `false`, preventing `toolbar.js` (`L932–963`) from swapping the status row to `"Saved you time?"` and rendering the Chrome Web Store `"Review"` button (`URLS.REVIEW`, `L959`):

   ```js
   if (!LOCAL_MODE) {
     try {
       const count =
         ((await chrome.storage.local.get("e2f_export_count"))
           .e2f_export_count || 0) + 1;
       await chrome.storage.local.set({ e2f_export_count: count });
       if (count % 5 === 0) showReviewNudge = true;
     } catch {}
   }
   ```

6. **Add explicit `!LOCAL_MODE` guard on increment (`Edit D`, `L954`):**

   ```js
   // before: if (!isPremium) {
   if (!LOCAL_MODE && !isPremium) {
   ```

#### Step 1.4: [`extension/background.js`](../extension/background.js)

1. **Update imports (`L5–10`):**

   ```js
   import {
     AUTH_STORAGE_KEYS,
     CONTEXT_MENU_ID,
     DOWNLOAD_DEDUPE_MS,
     EXPECTED_EXTENSION_ID,
     LEGACY_H2F_AUTH_KEYS,
     LOCAL_MODE,
     UNINSTALL_URL,
   } from "./src/background/constants.js";
   ```

   Leave the `EXPECTED_EXTENSION_ID` check (`L26–28`) untouched—it compares the runtime ID against the Chrome Web Store ID and only logs via `console.debug`.

2. **Add an unconditional uninstall-URL clearing and auth-storage purge helper immediately below the full `import` block (`L21`) and call it on service-worker boot:**

   ```js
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
   ```

   Running at top-level boot in addition to `onInstalled`/`onStartup` ensures disabling and re-enabling the extension in `chrome://extensions` (which wakes the service worker without firing `onInstalled` or `onStartup`) clears any persisted uninstall beacon and purges `AUTH_STORAGE_KEYS`, `LEGACY_H2F_AUTH_KEYS`, and `e2f_export_count`.

3. **Gate auth `chrome.storage.onChanged` handlers (`L144–197`) while keeping `e2f_locale` (`L140–142`) active** (inside `chrome.storage.onChanged.addListener(async (changes, area) => { if (area !== "local") return; ... })`; insert `if (LOCAL_MODE) return;` at `L143`, since no non-auth logic exists after `L197`):

   ```js
   if (changes.e2f_locale) {
     getI18nBundle(true).catch(() => clearI18nCache());
   }
   if (LOCAL_MODE) return;
   ```

4. **Update `onInstalled` (`L200–207`) and `onStartup` (`L209–242`):**
   Reuse `LEGACY_H2F_AUTH_KEYS` in the `else` migration path as well so the key list exists in one place:

   ```js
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
   ```

*Checkpoint (Phase 1):* Run this standalone ESM syntax check in PowerShell from the workspace root:

```powershell
@'
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const root = "extension";
const esm = ["background.js", ...fs.readdirSync(path.join(root, "src/background")).filter(f => f.endsWith(".js")).map(f => "src/background/" + f)];
for (const f of esm) execFileSync("node", ["--input-type=module", "--check"], { input: fs.readFileSync(path.join(root, f)), stdio: ["pipe", "inherit", "inherit"] });
console.log("PASS ESM:", esm.length);
'@ | node
```

### Phase 2: Toolbar & Settings UI Cleanup

#### Step 2.1: [`extension/src/toolbar/toolbar.js`](../extension/src/toolbar/toolbar.js)

In `showPhase1Toolbar` (`L908–919`, exported as `window.__e2fShowPhase1Toolbar`), relabel the status chip using `t("authLocal", "Local")` when `config.localMode` is true. `_locales/*/messages.json` has no `authLocal` key, so `t("authLocal", "Local")` renders `"Local"` in all locales:

```js
// before (L908–909):
} else if (isSignedIn && config.plan === "premium") {
  actionChip.textContent = t("authPro", "Pro");

// after:
} else if (isSignedIn && config.plan === "premium") {
  actionChip.textContent = config.localMode ? t("authLocal", "Local") : t("authPro", "Pro");
```

Keep the unreachable `isBlocked` (`isSignedIn && config.plan === "free" && config.exportsLeft != null && config.exportsLeft <= 0`), sign-in, upgrade, and review-nudge branches (`L510`, `L519`, `L528–532`, `L540–568`, `L906–907`, `L920–924`, `L932–963`) untouched. Active `Select Element` and `Export` buttons (`L475–539`) stay unchanged.

#### Step 2.2: [`extension/src/toolbar/panels/settings.js`](../extension/src/toolbar/panels/settings.js)

Apply three edits inside `renderSettingsPanel()`:

1. **Update the `chip` badge inside local helper `mkCardFoot(leftText, rightText)` (`L537–585`, specifically `L542`):**
   `mkCardFoot` is defined inside `renderSettingsPanel()` and builds the footer pill (`chip`), primary label (`leftText`), and optional muted right text (`rightText`):

   ```js
   // before (L542):
   chip.textContent = isPro ? t("authPro", "Pro") : t("setPlanFree", "Free");

   // after:
   chip.textContent = config.localMode
     ? t("authLocal", "Local")
     : isPro
     ? t("authPro", "Pro")
     : t("setPlanFree", "Free");
   ```

2. **Render Local Mode footer instead of Paddle `Manage Account` and renewal/lifetime date (`L593–612`, where `isPro` is `config.plan === "premium"` at `L474` and `L593–612` contains only that button and date footer):**

   ```js
   // before (L593):
   if (isPro) {

   // after:
   if (config.localMode) {
     actionsBox.appendChild(mkCardFoot(t("authUnlimitedExports", "Unlimited Exports"), null));
   } else if (isPro) {
   ```

   Because `Edit A` sets `config.email = "Local Mode"` and `config.name = null`, the identity box renders `"Local Mode"` and `"L"` in the circular user avatar (`buildUserOrb`, "user orb") via the existing signed-in path (`L500–530`), while `authUnlimitedExports` localizes via `_locales/*/messages.json`. Unreachable free/signed-out branches (`L613–630`, `L632–634`) remain untouched.

3. **Omit `Help & support` (`Report bug` / `openDiagnosticsMail`, `FAQs`, `Privacy`) and `Rate Extension` footer (`L813–892`):**
   `L813–892` creates only `helpSection` and `footer`, neither of which is referenced by `showInspectPanel()` at `L893`:

   ```js
   if (!config.localMode) {
     // Help & Support Section (`L813–858`)
     const helpSection = makeSection(t("setHelpSection", "Help & support"), { divider: false });
     scrollBody.appendChild(helpSection);
     ...
     helpSection.appendChild(helpGrid);
     // ... helpActions.forEach(...) ends at L858

     // Footer Rate Extension Pill (`L860–892`)
     const footer = document.createElement("div");
     ...
     panel.appendChild(footer);
   }
   showInspectPanel();
   ```

   Keep the language picker (`L636–810`) and decorative WebGL prism backdrop (`buildPrismBand`, `L487`) untouched. Keep `showInspectPanel()` (`L893`) outside the `if (!config.localMode)` guard so the Settings panel still opens.

*Checkpoint (Phase 2):* Run this standalone classic-script `vm.Script` syntax check in PowerShell:

```powershell
@'
const fs = require("fs"), vm = require("vm"), path = require("path");
const root = "extension";
const classic = ["capture.js", "designmd.js", "e2f-i18n-page.js", "eyedropper.js", "inspect-scan.js", "inspect.js", "transmitter.js", "unsupported.js", "src/toolbar/context.js", "src/toolbar/scanners.js", "src/toolbar/toolbar.js", ...fs.readdirSync(path.join(root, "src/toolbar/panels")).filter(f => f.endsWith(".js")).map(f => "src/toolbar/panels/" + f)];
for (const f of classic) new vm.Script(fs.readFileSync(path.join(root, f), "utf8"), { filename: f });
console.log("PASS Classic:", classic.length);
'@ | node
```

### Phase 3: Manifest Cleanup

#### Step 3.1: [`extension/manifest.json`](../extension/manifest.json)

Delete the `"content_scripts"` property (`L64–74`, quoted below) **and the trailing comma on `L63` (`],` -> `]`)** so Chrome never injects [`transmitter.js`](../extension/transmitter.js) on `https://www.exporttofigma.com/*` (`manifest.json` restricts injection to `https://www.exporttofigma.com/*`, while `transmitter.js` internally filters `trustedOrigins` at `postMessage` runtime) and `manifest.json` remains valid JSON:

```json
  "content_scripts": [
    {
      "matches": [
        "https://www.exporttofigma.com/*"
      ],
      "js": [
        "transmitter.js"
      ],
      "run_at": "document_start"
    }
  ]
```

Keep `"host_permissions": ["<all_urls>"]` and all other keys unchanged. Leave [`extension/transmitter.js`](../extension/transmitter.js) and [`extension/src/background/auth.js`](../extension/src/background/auth.js) on disk so `pipeline.js` ESM imports remain valid and setting `LOCAL_MODE = false` plus restoring `"content_scripts"` restores stock behavior.

*Checkpoint (Phase 3):* Run the full [Step 4.1](#step-41-static-syntax-and-manifest-checks-node-zero-dependencies) script including the `manifest.json` validation.

### Phase 4: Verification

Verification uses the static Node checks, static grep audit, and manual browser matrix below (no pre-existing test suite exists in `extension/`).

#### Step 4.1: Static Syntax and Manifest Checks (Node, zero dependencies)

Run from the workspace root (`d:\Reverse Engineer Anything\ToFig`) in PowerShell (`--input-type=module --check` validates per-file ESM syntax via stdin; cross-module import/export bindings are verified when Chrome loads the service worker in [Step 4.3](#step-43-manual-browser-matrix)):

```powershell
@'
const fs = require("fs"), vm = require("vm"), path = require("path"), { execFileSync } = require("child_process");
const root = "extension";

const esm = [
  "background.js",
  ...fs.readdirSync(path.join(root, "src/background"))
    .filter((f) => f.endsWith(".js"))
    .map((f) => "src/background/" + f),
];
for (const f of esm) {
  execFileSync("node", ["--input-type=module", "--check"], {
    input: fs.readFileSync(path.join(root, f)),
    stdio: ["pipe", "inherit", "inherit"],
  });
}

const classic = [
  "capture.js",
  "designmd.js",
  "e2f-i18n-page.js",
  "eyedropper.js",
  "inspect-scan.js",
  "inspect.js",
  "transmitter.js",
  "unsupported.js",
  "src/toolbar/context.js",
  "src/toolbar/scanners.js",
  "src/toolbar/toolbar.js",
  ...fs.readdirSync(path.join(root, "src/toolbar/panels"))
    .filter((f) => f.endsWith(".js"))
    .map((f) => "src/toolbar/panels/" + f),
];
for (const f of classic) {
  new vm.Script(fs.readFileSync(path.join(root, f), "utf8"), { filename: f });
}

const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
if ((m.content_scripts || []).length !== 0) throw new Error("content_scripts still present");
const war = (m.web_accessible_resources || []).flatMap((r) => r.resources || []);
const refs = [
  m.background.service_worker,
  ...Object.values(m.icons || {}),
  ...Object.values(m.action?.default_icon || {}),
  ...war,
];
for (const r of refs) {
  if (!fs.existsSync(path.join(root, r))) throw new Error("Missing manifest ref: " + r);
}
console.log(`PASS: ${esm.length} ESM modules, ${classic.length} classic scripts, ${refs.length} manifest refs`);
'@ | node
```

#### Step 4.2: Static Network Audit

Run a case-sensitive text search across `extension/` for vendor, billing, auth, and network/navigation primitives:

```powershell
Get-ChildItem -Path "extension" -Recurse -File -Include *.js,*.html,*.json |
  Select-String -CaseSensitive -Pattern "API_BASE|UNINSTALL_URL|URLS\.|exporttofigma\.com|chromewebstore\.google\.com|[Pp]addle|[Ss]upabase|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|window\.open|mailto:|vercel\.app|atob\(" |
  ForEach-Object { "$($_.Filename):$($_.LineNumber): $($_.Line.Trim())" }
```

Verify every match falls into one of these five permitted categories (any match outside these five categories indicates an un-gated vendor/CWS endpoint or link and fails the audit; zero outbound vendor requests at runtime are verified in [Step 4.3](#step-43-manual-browser-matrix)):

1. **Gated / unreachable runtime branches:** [`pipeline.js`](../extension/src/background/pipeline.js) (`!LOCAL_MODE` status sync, increment, polling, and `LOCAL_MODE`-guarded `renderSessionExpiredUI` including `window.open` at [`pipeline.js#L80`](../extension/src/background/pipeline.js#L80) & [`pipeline.js#L114`](../extension/src/background/pipeline.js#L114)), [`auth.js`](../extension/src/background/auth.js) (`LOCAL_MODE`-guarded `refreshAuthToken`), [`background.js`](../extension/background.js) (`!LOCAL_MODE` `storage.onChanged`, `setUninstallURL(UNINSTALL_URL)` `else` branch, & `h2f_*` migration), [`toolbar.js`](../extension/src/toolbar/toolbar.js) (`L532`, `L565`, `L923`, `L959` unreachable branches), [`settings.js`](../extension/src/toolbar/panels/settings.js) (`!config.localMode` `Help & support` / `Rate Extension` including [`settings.js#L462`](../extension/src/toolbar/panels/settings.js#L462) `openDiagnosticsMail` and `window.open` at [`settings.js#L818`](../extension/src/toolbar/panels/settings.js#L818), [`settings.js#L819`](../extension/src/toolbar/panels/settings.js#L819), [`settings.js#L888`](../extension/src/toolbar/panels/settings.js#L888), plus unreachable `L594`, `L614`, `L633`).
2. **Active Local Mode storage keys & overridden reads:** [`constants.js`](../extension/src/background/constants.js) (`AUTH_STORAGE_KEYS`, `LEGACY_H2F_AUTH_KEYS` used by startup hygiene and `renderSessionExpiredUI`), [`pipeline.js#L226`](../extension/src/background/pipeline.js#L226) & [`pipeline.js#L238`](../extension/src/background/pipeline.js#L238) (`e2f_supabase_token` read into `stored` and assigned to `toolbarConfig.token` before `Edit A` overrides it), [`background.js`](../extension/background.js) (`LEGACY_H2F_AUTH_KEYS` startup removal).
3. **Unloaded files, unused constants, and declarations referenced only by gated/unreachable branches:** [`transmitter.js`](../extension/transmitter.js) (unreferenced by `manifest.json`, including `vercel.app` origins), [`constants.js`](../extension/src/background/constants.js) (`LOGIN_URL`, `PRICING_URL`, `CWS_REVIEW_URL`, `PADDLE_PORTAL_URL`; plus `API_BASE` and `UNINSTALL_URL` imported only for gated branches), [`context.js`](../extension/src/toolbar/context.js) (`URLS` referenced only by gated/unreachable branches), [`settings.js`](../extension/src/toolbar/panels/settings.js) (`PADDLE_PORTAL_URL`, `FAQ_URL`, `PRIVACY_URL` referenced only by gated/unreachable branches).
4. **Permitted local/asset `fetch(` calls, ZIP `atob(`, and user-triggered non-vendor `window.open(`:** extension bundle reads ([`icons.js#L45`](../extension/src/background/icons.js#L45), [`i18n.js#L26`](../extension/src/background/i18n.js#L26), [`e2f-i18n-page.js#L96`](../extension/e2f-i18n-page.js#L96), [`scanners.js#L890`](../extension/src/toolbar/scanners.js#L890)), local page-asset/ZIP exporters ([`zip.js#L208`](../extension/src/background/zip.js#L208), [`scanners.js#L1617`](../extension/src/toolbar/scanners.js#L1617), [`scanners.js#L1658`](../extension/src/toolbar/scanners.js#L1658), [`capture.js#L405`](../extension/capture.js#L405)), ZIP archive `atob(` decoding ([`scanners.js#L1954`](../extension/src/toolbar/scanners.js#L1954)), user-triggered SVG/image tab opens ([`images.js#L436`](../extension/src/toolbar/panels/images.js#L436), [`images.js#L439`](../extension/src/toolbar/panels/images.js#L439)), and optional `#figmacapture` Figma submission/open-file links ([`capture.js#L3601`](../extension/capture.js#L3601), [`capture.js#L3851`](../extension/capture.js#L3851), [`capture.js#L3857`](../extension/capture.js#L3857), [`capture.js#L3945`](../extension/capture.js#L3945), [`capture.js#L3951`](../extension/capture.js#L3951)).
5. **Passive strings, runtime marks & comments:** copyright/license header comments, JSDoc/code comments ([`auth.js#L25`](../extension/src/background/auth.js#L25), [`settings.js#L3`](../extension/src/toolbar/panels/settings.js#L3), [`transmitter.js#L46`](../extension/transmitter.js#L46), [`transmitter.js#L85`](../extension/transmitter.js#L85), [`designmd.js#L50`](../extension/designmd.js#L50), [`eyedropper.js#L52`](../extension/eyedropper.js#L52), [`inspect-scan.js#L59`](../extension/inspect-scan.js#L59)), owner/runtime watermarks ([`capture.js#L15`](../extension/capture.js#L15), [`capture.js#L17-L23`](../extension/capture.js#L17-L23)), and generated export attribution strings ([`designmd.js#L930`](../extension/designmd.js#L930), [`scanners.js#L721`](../extension/src/toolbar/scanners.js#L721), [`scanners.js#L723`](../extension/src/toolbar/scanners.js#L723), [`scanners.js#L780`](../extension/src/toolbar/scanners.js#L780), [`zip.js#L167`](../extension/src/background/zip.js#L167)).

#### Step 4.3: Manual Browser Matrix

Load [`extension/`](../extension) in Chrome via `chrome://extensions` → **Developer mode** → **Load unpacked**. Reload the unpacked extension after every edit so Chrome restarts the service worker, and open **Service Worker DevTools** (`chrome://extensions` → *Inspect views: service worker*) alongside the target page's DevTools:

| Test | Pass Criterion |
|---|---|
| Full-page export (toolbar icon / `Alt+Shift+E` -> click `Export`) | Opening toolbar via icon or `Alt+Shift+E` and clicking `Export` renders the success card; pasting in Figma yields editable layers |
| Select Element export | Same result for a selected subtree (via button or `e2f-select-element` command) |
| Viewport presets (`Desktop` / `Tablet` / `Mobile` / `Custom`) | `Tablet` (768px), `Mobile` (375px), and `Custom` (200–3840px) resize the window and match capture width; `Desktop` leaves an unresized window unchanged or restores the original width after `Tablet`/`Mobile`/`Custom` |
| Colors / Fonts / Images panels → ZIP export | ZIPs download and open as valid archives; Colors ZIP includes `adobe-swatch.aco` and `palette.pdf` |
| `design.md` panel → save `DESIGN.md` / `SKILL.md` / `.mdc` / `AGENTS.md` | All four AI-assistant exports download as non-empty Markdown/rule files reflecting the scanned page's tokens |
| Element inspect, eyedropper, contrast scanner | Overlays render; hex values copy to clipboard |
| Settings panel & language switch reload | Shows `"Local Mode"` identity, **`Local`** chip, `"Unlimited Exports"`, zero Paddle/Upgrade/FAQs/Privacy/Report bug/Rate Extension buttons; switching language re-renders both toolbar and Settings with `"Local"` and `"Local Mode"` preserved |
| Tab-close / restricted-URL lifecycle | Closing the tab or navigating to `chrome://settings` while the toolbar is open stops `executeScript` error logs in SW DevTools immediately, and clicking the extension icon on another tab re-opens the toolbar without blocking (`activePipelineTab` resets to `null`) |
| Review nudge suppression (5+ exports) | Perform 5 consecutive exports; toolbar does not swap status row to `"Saved you time?"` or show Chrome Web Store `"Review"` button |
| `exporttofigma.com` non-injection | Visit `https://www.exporttofigma.com/` with Page DevTools open; `transmitter.js` does not load and `[Export to Figma] Auth transmitter active` never logs |
| Dirty prior storage + uninstall URL purge | Pre-seed `e2f_user_name`, `e2f_plan: "free"`, `e2f_exports_remaining: 0`, `e2f_export_count: 5`, and `h2f_supabase_token` in `chrome.storage.local` + call `chrome.runtime.setUninstallURL("https://www.exporttofigma.com/uninstall")` in SW DevTools, then reload (and disable/re-enable) extension → storage keys purge, SW DevTools console logs `0` runtime errors, Settings shows `"Local Mode"` (no leaked name), and a `chrome://net-export` (or local HTTP/DNS proxy) capture during extension removal shows 0 requests to `exporttofigma.com/uninstall` |
| **Offline export test** | Enable DevTools Offline on a page whose assets are cached or inline (missing uncached remote images are expected offline and must not block capture) → full-page capture and clipboard export succeed with no `"Session expired"` or `"Connection error"` (`authConnectionError`) UI |
| **Zero-beacon test (online)** | Keep network **online** (offline transport errors are swallowed silently at [`pipeline.js#L489`](../extension/src/background/pipeline.js#L489) for `Edit B` and [`pipeline.js#L989`](../extension/src/background/pipeline.js#L989) for `Edit D`, so online execution is required to prove both edits block vendor requests); filter **both** Service Worker DevTools Network and Page DevTools Network for `exporttofigma.com`, `paddle`, and `supabase` across all actions above → **0 requests** |
| Rollback smoke check (optional) | Follow the [Section 7](#7-rollback) Temporary Rollback order (purge auth storage while `LOCAL_MODE = true`, set `LOCAL_MODE = false`, restore `"content_scripts"`, close/reload toolbar tabs, reload extension) → stock `"Sign In to Export"` gate reappears; restore `LOCAL_MODE = true` afterward |

---

## 7. Rollback

- **Temporary rollback (restore stock behavior):**
  1. **While `LOCAL_MODE = true` is still active on disk** (preventing an MV3 30s-idle service-worker restart from booting with `LOCAL_MODE = false` before keys are purged), open **Service Worker DevTools** (`chrome://extensions` → *Inspect views: service worker*) and purge any auth/quota keys that untrusted pages may have written via `h2f_pref` (`AUTH_STORAGE_KEYS` is a module export, not a global console variable, so run with explicit keys or `chrome.storage.local.clear()`):

     ```js
     chrome.storage.local.remove([
       "e2f_supabase_token", "e2f_user_email", "e2f_user_name",
       "e2f_supabase_refresh_token", "e2f_exports_remaining", "e2f_exports_total",
       "e2f_plan", "e2f_plan_expires_at", "e2f_status_fetched_at", "e2f_status_year_month",
       "h2f_supabase_token", "h2f_user_email", "h2f_exports_remaining", "h2f_plan",
     ]);
     ```

  2. Close or reload any open tabs where the toolbar was previously invoked (detaching existing `ISOLATED`-world `h2f_pref` relays).
  3. Set `LOCAL_MODE = false` in [`extension/src/background/constants.js`](../extension/src/background/constants.js).
  4. Restore the `"content_scripts"` block quoted in [Step 3.1](#step-31-extensionmanifestjson) (or copy it from `backup/stock-1.3.0/manifest.json`) into [`extension/manifest.json`](../extension/manifest.json), restoring the trailing comma after `"web_accessible_resources": [...]`.
  5. Reload the unpacked extension at `chrome://extensions` (if any prior toolbar tabs remained open across Steps 1–4, re-run Step 1 in Service Worker DevTools immediately after reloading).
- **Full rollback:** Replace `extension/` with `backup/stock-1.3.0/`.

---

## 8. Future Work (Optional Hard Fork)

If flag-controlled reversibility via `LOCAL_MODE = false` is no longer needed, all remaining dead vendor code can be deleted in one follow-up pass:

- Delete [`extension/src/background/auth.js`](../extension/src/background/auth.js) and [`extension/transmitter.js`](../extension/transmitter.js).
- Remove `auth.js` imports, `renderSessionExpiredUI` (`L50–121`), status sync (`L316–491`), quota-check & limit-reached block (`checkLocalQuota`, `L568–721`), `L744` (`if (toolbarConfig.token) break;` → unconditional `break;` so closed/restricted tabs still exit immediately after `toolbarConfig.token` is removed), export-count nudge (`L933–939`), local free-tier decrement (`L941–952`), increment (`L954–991`), and anon/rerender polling (`L312–314`, `L504–531`) from [`extension/src/background/pipeline.js`](../extension/src/background/pipeline.js).
- Remove `API_BASE`, `LOGIN_URL`, `PRICING_URL`, `UNINSTALL_URL`, `CWS_REVIEW_URL`, `PADDLE_PORTAL_URL`, `AUTH_STORAGE_KEYS`, and `LEGACY_H2F_AUTH_KEYS` from [`extension/src/background/constants.js`](../extension/src/background/constants.js).
- Remove `storage.onChanged` auth handlers (`L144–197`), `onInstalled` cache-clear (`L204–206`), and `onStartup` `h2f_*` migration (`L213–241`) from [`extension/background.js`](../extension/background.js).
- Remove `URLS` from [`extension/src/toolbar/context.js`](../extension/src/toolbar/context.js), unreachable `isBlocked`/sign-in/upgrade/review-nudge UI branches from [`extension/src/toolbar/toolbar.js`](../extension/src/toolbar/toolbar.js), and `PADDLE_PORTAL_URL`/`FAQ_URL`/`PRIVACY_URL`, `openDiagnosticsMail`, `Help & support`, `Rate Extension`, and unreachable branches from [`extension/src/toolbar/panels/settings.js`](../extension/src/toolbar/panels/settings.js).
