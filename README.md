# ToFig — Export to Figma Local-Mode Extension

Unpacked Chrome MV3 reconstruction of the "Export to Figma" extension v1.3.0, patched for fully local operation: no account, no export quota, no vendor network sync, no uninstall beacon, no vendor/Chrome Web Store links. No build step — the extension directory loads directly.

## Workspace layout

```
ToFig/
├── extension/                        # Load this in Chrome (patched extension, unpacked MV3)
│   ├── manifest.json
│   ├── background.js
│   └── src/…
├── backup/
│   └── stock-1.3.0/                  # Untouched stock v1.3.0 tree (pre-patch baseline / rollback)
├── docs/
│   ├── LOCAL_MODE_PLAN.md            # The plan this workspace implemented
│   └── ANALYSIS.md                   # Reverse-engineering analysis of the original package
├── packages/
│   └── CMCMIMODDNFPDJNBCAFNAKNHIONHKNFA_1_3_0_0.crx   # Original store package (provenance)
└── README.md
```

## Load / use

1. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, select the `extension/` folder.
2. Trigger the toolbar from the extension icon, `Alt+Shift+E`, or the right-click context menu.
3. `Export` copies the page to the clipboard in Figma's clipboard format — paste in Figma Desktop.
4. If an older unpacked copy of this extension was loaded from a different path, remove it first: Chrome derives the unpacked extension ID from the folder path, so moving folders registers a new extension.

## What LOCAL_MODE changes

| Area | Behavior |
|---|---|
| Account / quota | Toolbar shows **Local**, **Unlimited Exports**, **Local Mode**; Export and Select Element always enabled |
| Vendor network | `GET /api/exports/status`, `POST /api/auth/refresh`, `POST /api/exports/increment` gated off |
| Beacons / polling | `chrome.runtime.setUninstallURL` cleared; anonymous-login and rerender polling gated off |
| Auth bridge | `content_scripts` (transmitter.js) removed from the manifest |
| Local data hygiene | Cached `e2f_*` auth keys, legacy `h2f_*` keys and `e2f_export_count` purged on install/startup/service-worker boot; preferences (`e2f_locale`, `e2f_hide_font_hint`) preserved |
| UI | Paddle/Manage Account, Upgrade/Sign in, Help & support (FAQs/Privacy/Report bug), Rate Extension hidden |
| Untouched | Capture pipeline, inspect overlay, eyedropper, Colors/Fonts/Images ZIP+ACO+PDF exports, design.md exports, viewport presets, i18n |

The flag lives in `extension/src/background/constants.js` (`export const LOCAL_MODE = true;`).

## Rollback

- **Temporary** (restore stock behavior): purge auth/quota keys in the Service Worker DevTools console, set `LOCAL_MODE = false`, restore the `content_scripts` block in `extension/manifest.json` (copy from `backup/stock-1.3.0/manifest.json`), reload the extension. Full procedure with commands: `docs/LOCAL_MODE_PLAN.md` §7.
- **Full**: replace `extension/` with `backup/stock-1.3.0/`, or re-extract the package from `packages/CMCMIMODDNFPDJNBCAFNAKNHIONHKNFA_1_3_0_0.crx`.

## Verification summary

Static + automated Chrome/CDP verification was completed on Chrome 158 with an isolated profile:

- **Static checks:** PASS — 8 ESM modules and 18 classic scripts parse; `manifest.json` valid; 16/16 referenced files exist; 0 `content_scripts`.
- **Static network audit:** 98/98 vendor/billing/auth/network matches classified into the plan's 5 permitted categories, 0 flagged.
- **Automated browser matrix (10/10 PASS):** service-worker boot with 0 errors; dirty `e2f_*`/`h2f_*` storage purged on fresh boot with preferences preserved; toolbar and Settings show Local Mode UI with no vendor controls; **0 requests** to `exporttofigma.com`/`paddle`/`supabase` across panels and export; tab-close lifecycle clean; offline export succeeds with no session/connection error UI; review nudge suppressed; `transmitter.js` not injected on `exporttofigma.com`; **0 uninstall-beacon requests** (stock control: 12).
- **Extended:** Colors ZIP download contained `adobe-swatch.aco` + `palette.pdf`; `design-system.mdc`/`AGENTS.md` download bridge produced non-empty content; rollback smoke on a throwaway copy restored the stock sign-in gate and transmitter injection.
- **Manual checks still recommended:** Figma paste yields editable layers; Mobile (375 px) viewport preset and the native save-file-picker `DESIGN.md`/`SKILL.md` downloads on a real desktop Chrome; eyedropper and clipboard hex copy.

The automated harness and raw evidence logs were removed after sign-off; this summary and the project history are the record.

## Branding (ToFig)

The extension is renamed **ToFig** (`extName` + `actionTitle` in all 10 locales) and uses the new gradient-cursor icon (`icons/icon16/48/128.png`, `icon.png`). Brand palette sampled from the icon: pink `#F0127C`, purple `#9E31FC` (UI accent), blue `#2E7BFC`, cyan `#00BDF2`.

- **UI**: purple accent (`THEME.accent` in `src/toolbar/context.js`), pink→purple→blue gradient Export button, brand-gradient progress fills, recolored inspect/picker outlines, spinner gradients, success-card glow, edge-glow waves, and settings orb.
- **Animation**: `icons/anim/` (52 PNGs) regenerated from the new artwork with the original mechanics — busy = four color bars scrolling independently (equalizer), done = static icon with cursor fade-in.
- **Logo**: `icons/e2f.svg` is the new icon + ToFig wordmark (embedded PNG + SVG text); the edge-glow logo CSS keeps brand colors (old white-silhouette filter removed).
- Stock icons/frames/wordmarks remain in `backup/stock-1.3.0/` for rollback.

## Licensing

The source headers mark this codebase proprietary and prohibit copying, modification, reverse-engineering, redistribution and republication. This workspace assumes authorized local-only testing and modification; do not redistribute or republish any modified version. See the caution block at the top of `docs/LOCAL_MODE_PLAN.md`.
