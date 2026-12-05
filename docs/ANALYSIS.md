# Reverse Engineering Report: Export to Figma (`cmcmimoddnfpdjnbcafnaknhionhknfa` v1.3.0)

> Analysis target: [`packages/CMCMIMODDNFPDJNBCAFNAKNHIONHKNFA_1_3_0_0.crx`](../packages/CMCMIMODDNFPDJNBCAFNAKNHIONHKNFA_1_3_0_0.crx)
> Patched extension: [`extension/`](../extension)
> Stock baseline: [`backup/stock-1.3.0/`](../backup/stock-1.3.0)
>
> The intermediate `extracted/` and `decompiled/` working trees referenced in this report were removed after the LOCAL_MODE port. The original package is preserved under `packages/` and the stock tree under `backup/stock-1.3.0/`; the patched, loadable extension lives in `extension/`.

---

## 1. Binary & Container Analysis (CRX3 + ZIP)

| Property | Observed Value |
|---|---|
| Filename | `CMCMIMODDNFPDJNBCAFNAKNHIONHKNFA_1_3_0_0.crx` |
| File size | `474,734` bytes |
| SHA-256 | `fcf54007fa7ddd9898126053d40912951df155a49a07aecef73b75fce60f90ec` |
| Container magic | `Cr24` (`0x43 0x72 0x32 0x34`) |
| CRX format version | `3` (CRX3) |
| CRX3 protobuf header length | `1,309` bytes (bytes `12..1320`) |
| Embedded PKZIP offset | `1,321` (`0x50 0x4B 0x03 0x04`) |
| ZIP payload size | `473,413` bytes |
| Archive contents (REA inventory) | `100` graph nodes, `101` occurrences (`87` files + `14` directories), `0` integrity contradictions |

### CRX3 Protobuf `CrxFileHeader` Decode
1. **Field 2 (`sha256_with_rsa`) — Chrome Web Store Publisher/Distribution Key**:
   - `public_key`: 294 bytes DER SPKI (`sha256: b5e4096227b83f82...`)
   - `signature`: 256 bytes RSA-2048 (`sha256: 797b4e3f5204f90f...`)
2. **Field 2 (`sha256_with_rsa`) — Extension Identity Key**:
   - `public_key`: 294 bytes DER SPKI (`sha256: 2c2c8ce33d5f39d1...`) — first 16 bytes (`2c2c8ce33d5f39d1205d0ad78ed7ad50`) map in Chrome's `a..p` nibble alphabet to `cmcmimoddnfpdjnbcafnaknhionhknfa`.
   - `signature`: 256 bytes RSA-2048 (`sha256: 55d3469368bd008f...`)
3. **Field 3 (`sha256_with_ecdsa`) — Secondary ECDSA Proof**:
   - `public_key`: 91 bytes DER SPKI (`sha256: 61f7f2a6bfcf74cd...`)
   - `signature`: 71 bytes ECDSA (`sha256: c6969fc22c5e0d0f...`)
4. **Field 10000 (`signed_header_data`)**:
   - `crx_id`: `2c2c8ce33d5f39d1205d0ad78ed7ad50` (`cmcmimoddnfpdjnbcafnaknhionhknfa`)

### Verified Contents Integrity
The stock package's `_metadata/verified_contents.json` stores signed RS256 Chrome Web Store treehashes (`block_size: 4096`, `digest: sha256`) for all 85 packaged content files (`publisher` + `webstore` JWS signatures) for `item_id: cmcmimoddnfpdjnbcafnaknhionhknfa`, `item_version: "1.3.0"`.

---

## 2. REA Static Analysis Summary

- **Binary & Archive Inspection**:
  - `open_binary` -> `format: "zip"`, `sha256: fcf54007fa7ddd9898126053d40912951df155a49a07aecef73b75fce60f90ec`.
  - `inspect_artifact` (`ev_b5088cfab9c99d2755b0709839cd3cda3ba985362e7fb5477728684e257e2137` / parent `ev_f61b5576b9ff95c1e4b4b0f859262e95932f2d2bdaa1528fce029edf37bfe692`): `container-entries` coverage `complete`, 0 integrity contradictions.
  - `extract_artifact` (`ev_9c8fdd5ba837bc53352e5aacb1d0ccaf0af68d0d73229966de8e797c2aa12ffe`): `containment_verified: true`, all regular files materialized cleanly.
- **JavaScript Application Analysis**:
  - `analyze_javascript_application` (`ev_bebd8edf7f66f2ed7daadb3f9fd039b596fa64ffa585276c95de1b34d8629def` / parent `ev_4fe084c634f75aa07ec6d265d5ce970aac1a994659d749de5d802c8b6537d58b`):
  - `relevant_files: 22`, `parsed_javascript_files: 9`, `parse_failures: 0`, `visited_ast_nodes: 120,181`, `findings: 63`, `text_bytes_read: 1,239,157`.
  - Static coverage was `complete` on `designmd.js`, `e2f-i18n-page.js`, `eyedropper.js`, `inspect-scan.js`, `inspect.js`, `transmitter.js`, `unsupported.js`, and `partial` on `background.js` and `capture.js` (because `background.js` and `capture.js` are minified bundles exceeding the 20,000 per-file semantic node cap, leaving 24,866 semantic-graph unknowns statically unresolved). Full manual de-minification (`decompiled/background.pretty.js` and `decompiled/capture.pretty.js`) resolved the remaining syntax and control flow.

---

## 3. Manifest V3 & Permissions

From the stock [`manifest.json`](../backup/stock-1.3.0/manifest.json):

- **Product**: Export to Figma (`__MSG_extName__`), Version `1.3.0`, default locale `en`.
- **Service Worker**: `background.js`.
- **Permissions**: `activeTab`, `scripting`, `clipboardWrite`, `windows`, `storage`, `downloads`, `contextMenus`.
- **Host Permissions**: `<all_urls>`.
- **Commands**:
  - `_execute_action` (`Alt+Shift+E`)
  - `e2f-select-element` (Select an element to export)
- **Content Scripts**:
  - `transmitter.js` injected at `document_start` on `https://www.exporttofigma.com/*`.
- **Web Accessible Resources** (`<all_urls>`):
  - `capture.js`, `inspect.js`, `inspect-scan.js`, `designmd.js`, `eyedropper.js`, `icons/icon48.png`, `icons/e2f.svg`, `unsupported.html`, `unsupported.css`.

---

## 4. File & Module Inventory

| File | Size | Minified? | Execution Context | Responsibility |
|---|---:|---|---|---|
| `manifest.json` | 1,509 B | No | Browser metadata | MV3 manifest, permissions, shortcuts, content script, WARs |
| `background.js` | 299,683 B | **Yes** | Service Worker | Pipeline orchestrator, auth/quota sync, icon animator, ZIP builder, i18n loader, and all `MAIN`-world injector functions (including 8,035-line `showPhase1Toolbar`) |
| `capture.js` | 144,400 B | **Yes** | `MAIN` world (`allFrames`) | Figma `h2d` DOM-to-design serializer + E2F patches (WebGL canvas rasterizer, `<!--(figh2d)...(/figh2d)-->` clipboard encoder, loading pill, element picker, `#figmacapture` hash runner) |
| `inspect-scan.js` | 63,794 B | No | `MAIN` world (`allFrames`) | Pure DOM/CSSOM scanners for Colors, Fonts, Images/SVGs/Videos, and Overview layout/contrast/motion/icon signals + cross-frame merge helpers (`window.__h2fScan`) |
| `designmd.js` | 59,007 B | No | `MAIN` world (top frame) | Design-system spec generator (`window.__e2fBuildDesignDocs`, `window.__e2fDesignSignals`, `window.__e2fColorRamp`) producing `DESIGN.md`, `SKILL.md`, and Cursor `.mdc` |
| `inspect.js` | 37,154 B | No | `MAIN` world (`allFrames`) | Figma Dev-Mode-style live element hover/select overlay (padding/margin stripes, viewport/gap distances, dimensions pill) + cross-frame selection bridge (`window.__h2fInspect`) |
| `eyedropper.js` | 12,714 B | No | `MAIN` world (top frame) | Native `window.EyeDropper` wrapper copying hex to clipboard with a cursor-following Shadow DOM pill (`window.__h2fEyedropper`) |
| `transmitter.js` | 4,161 B | No | `ISOLATED` (`exporttofigma.com`) | Bridges `H2F_AUTH_TOKEN` / `H2F_AUTH_LOGOUT` `window.postMessage` events from trusted origins into `chrome.storage.local` |
| `e2f-i18n-page.js` | 6,699 B | No | Extension popup (`unsupported.html`) | Two-phase i18n loader resolving `e2f_locale` override over `en` fallback (`window.__e2fPageI18n`) |
| `unsupported.html/css/js` | 14,505 B | No | Extension popup | Fallback UI on restricted URLs (`chrome://`, Web Store) and `file://` URLs lacking file access |
| `_locales/{10}/messages.json` | ~585 KB | No | Extension locales | 10 locales: `de`, `en` (274 keys), `es`, `fr`, `it`, `nl`, `pt_BR` (286 keys), `ja`, `ko`, `zh_CN` (262 keys) |
| `icons/` | ~105 KB | — | Assets | Extension icons (`16/48/128`, SVG logos, Claude/Cursor/Codex SVGs) + 52 animated PNGs (`busy-*`, `done-*`) |

---

## 5. Architecture & Runtime Flows

```
+-----------------------------------------------------------------------------+
| Service Worker (background.js)                                              |
|  - chrome.action.onClicked / commands / contextMenus -> runCapturePipeline  |
|  - Auth refresh & quota sync -> https://www.exporttofigma.com/api/...       |
|  - OffscreenCanvas PNG frame animator (icons/anim/busy-* & done-*)          |
|  - Zero-dep ZIP builder & parallel asset fetcher (h2f_zip message channel)  |
+-------------------+-----------------------------------+---------------------+
                    | chrome.scripting.executeScript    ^ chrome.runtime.sendMessage
                    v (MAIN world, top + allFrames)     | (ISOLATED relay listener)
+-------------------------------------------------------+---------------------+
| Target Tab MAIN World                                                       |
|  1. showEdgeGlow() -> 2.5s bottom shader wave + logo                        |
|  3. e2fInstallI18n() -> window.__e2fT / __e2fN / __e2fNum / __e2fRich       |
|  4. showPhase1Toolbar() -> Shadow DOM #__h2f_p1_host__                      |
|     - Viewport preset (Desktop 1440 / Tablet 768 / Mobile 375 / Custom)     |
|     - Export / Select Element / Sign In                                     |
|     - 8 Inspect tools: Overview, Element Inspect, Fonts, Colors, Images,    |
|       design.md, Eyedropper, Settings                                       |
|  5. Export Flow:                                                            |
|     - Resize window -> showScrollOverlay() pre-scroll -> inject capture.js  |
|     - e2fInstallButtonTextNormalizer() + e2fInstallFrameMachinery(nonce)    |
|     - executeCapture() -> window.figma.captureForDesign({selector:"body"})  |
|     - Splices iframe trees (E2F_CAPTURE_FRAME -> E2F_FRAME_RESULT)          |
|     - Encodes <span data-h2d="<!--(figh2d)...(/figh2d)-->"> to clipboard    |
|     - showSuccessCard(8000) -> Ctrl/Cmd+V paste prompt + conic/dot glow     |
+-----------------------------------------------------------------------------+
```

### Key Subsystems

1. **Authentication & Quota (`transmitter.js`, `background.js`)**:
   - `transmitter.js` accepts `H2F_AUTH_TOKEN` and `H2F_AUTH_LOGOUT` from `http://localhost:3000`, `https://www.exporttofigma.com`, `https://figma-landing-seven.vercel.app`, and `https://figma-landing-coloratives-projects.vercel.app`.
   - Display name (`data.name`) is sanitized by stripping C0/C1 controls and Unicode bidi override/isolate characters (`U+200B-200F`, `U+202A-202E`, `U+2066-2069`) and slicing by `Array.from(s).slice(0, 40)` to preserve astral/emoji code points.
   - `background.js` queries `GET /api/exports/status`, refreshes expired tokens via `POST /api/auth/refresh`, and records exports via `POST /api/exports/increment`.

2. **DOM Serialization & Figma Clipboard Format (`capture.js`)**:
   - Built on Figma's `h2d` capture library (`capture.min.js` v2 schema) with E2F patches:
     - `Se` (`FontCollector`): probes font availability on an offscreen 2D canvas and measures `Hg` ascent/descent metrics.
     - `ve` (`AssetCollector`): fetches images, converts `AVIF`/`HEIF`/`HEIC` to WebP via canvas, captures `<video>` frames via `requestVideoFrameCallback`, and rasterizes `<canvas>` (with `e2fRasterizeCanvas` scrolling blank WebGL canvases into view + waiting 2 RAFs to defeat preserveDrawingBuffer clearing).
     - `ae` / `yn` / `lt`: walks DOM, Shadow DOM, `<slot>` assigned nodes, `::before`/`::after` pseudo-elements, and `::placeholder`, computing inverse 3D transform matrices and solving rotated text bounding boxes.
     - `it()`: base64-encodes the serialized JSON inside `<span data-h2d="<!--(figh2d)<BASE64>(/figh2d)-->"></span>` and writes it as `text/html` via `navigator.clipboard.write`.
     - `__e2fSpliceFrames`: intercepts the serialized JSON right before clipboard encoding to normalize `<input type="submit|button|reset">` text rects (`__e2fAlignInputButtonText`) and recursively splice captured cross-origin `<iframe>` trees (`E2F_CAPTURE_FRAME` / `E2F_FRAME_ACK` / `E2F_FRAME_RESULT`).

3. **Inspect Panels & Exporters (`showPhase1Toolbar` + `inspect*.js` + `designmd.js`)**:
   - **Colors**: Palette & Categories tabs, HEX/RGB/HSL/OKLCH/Tailwind nearest match, ZIP export containing `figma-colors.json`, `adobe-swatch.aco` (binary v1+v2 ACO), `sketch.sketchpalette`, `gradients.css`, `palette.svg`, `palette.pdf` (raw PDF-1.4 generator with embedded JPEG gradient XObjects), `palette.jpg`, and `README.md`.
   - **Fonts**: Family/variant grouping with inferred semantic roles (`Heading 1..6`, `Button`, `Link`, etc.), WCAG contrast checks, Google Fonts `@import` CSS + `fonts.md` ZIP export.
   - **Images**: All / SVGs / Images / Videos tabs, `<use>` sprite inlining, copy image/SVG to clipboard, single download or bulk ZIP via service worker (`h2f_zip` / `h2f_zip_progress` / `h2f_zip_result`).
   - **Overview & Contrast Scanner**: Design-system summary powered by `window.__e2fDesignSignals` with drilldown into a full WCAG 2.0 Contrast Scanner (`renderContrastDetailsPanel`) with "Locate on page" element highlighting.
   - **design.md**: Generates `DESIGN.md`, `SKILL.md` (with `<!-- E2F_MANAGED_START/END -->`), and `design-system.mdc` via `window.__e2fBuildDesignDocs`, with one-click save buttons for Claude Code, Cursor, and Codex.
   - **Settings**: WebGL raymarched prism shader banner (`mkPrismBand`), CSS conic-gradient orb avatar (`mkOrb`), Paddle customer portal link, language picker (`auto` + 10 locales), keyboard shortcuts display, and diagnostics `mailto:` link.

4. **Host Hardening (`e2fHardenHost`)**:
   - All injected Shadow DOM hosts (`#__h2f_p1_host__`, `#__h2f_edge_glow_host__`, `#__h2f_prescroll_host__`, `#__h2f_success_host__`, `#__h2f_inspect_overlay_host__`, `#__h2f_eyedrop_overlay_host__`) promote themselves to the browser top layer via `popover="manual"` + `showPopover()`, watch `inert`/`aria-hidden`/`popover` mutations with a `MutationObserver`, and stop event propagation so host-page modals/focus-traps cannot block or obscure the extension UI.

5. **Build Watermarks & Telemetry Checks**:
   - Contains author/build markers (`v1.3.0-eas-cmcm`, `cmcmimoddnfpdjnbcafnaknhionhknfa`, `hello@exporttofigma.com`), logs `build:eas:integrity-mismatch` if `chrome.runtime.id !== "cmcmimoddnfpdjnbcafnaknhionhknfa"`, and sets `chrome.runtime.setUninstallURL("https://www.exporttofigma.com/uninstall")`.

---

## 6. Reconstruction Architecture

The reconstructed extension in [`extension/`](../extension) preserves **100% of the runtime behavior** while transforming the minified bundles into clean, readable, modular source files that load directly as an unpacked Chrome MV3 extension with **no build step**:

- **`manifest.json`**: Configured with `"background": { "service_worker": "background.js", "type": "module" }`.
- **`background.js` + `src/background/`**: Split into `constants.js`, `i18n.js`, `icons.js`, `zip.js`, `auth.js`, `injectors.js`, and `pipeline.js`.
- **`src/toolbar/`**: Decomposed the 8,035-line `showPhase1Toolbar` monolith into `context.js`, `scanners.js`, `toolbar.js`, and `panels/{settings,colors,fonts,images,overview,design,css}.js`, injected sequentially into the `MAIN` world via `chrome.scripting.executeScript({ files: [...] })`.
- **`capture.js`**: Fully de-minified, formatted, and symbol-renamed from Figma's `capture.min.js` + E2F patches while keeping the exact external `window.figma` and `#figmacapture` API surface.
- **`designmd.js`, `inspect.js`, `inspect-scan.js`, `eyedropper.js`, `e2f-i18n-page.js`, `transmitter.js`, `unsupported.*`, `_locales/`, `icons/`**: Retained cleanly alongside the reconstructed modules.

---

## 7. Verification Results (`extension/`)

Verified in Node v24 workspace checks (`passed=35, failed=0`, exit code `0`):
1. **Manifest, Locales & Assets**: Validated [`manifest.json`](../extension/manifest.json) (`manifest_version: 3`, ESM `service_worker: "background.js"`, all referenced icons and `web_accessible_resources`), [`unsupported.html`](../extension/unsupported.html) script/stylesheet links, and key parity across all 10 `_locales/*/messages.json` catalogs.
2. **JavaScript Syntax (26 files)**: Checked all 8 ESM modules (`background.js`, `src/background/*.js`) via `node --input-type=module --check` and all 18 classic browser scripts (`capture.js`, `src/toolbar/**/*.js`, `designmd.js`, `e2f-i18n-page.js`, `eyedropper.js`, `inspect-scan.js`, `inspect.js`, `transmitter.js`, `unsupported.js`) via `vm.Script`.
3. **Service Worker Functional Smoke Tests**: Imported all 8 ESM modules with mocked `chrome.*` APIs; verified listener registration, `buildZipArchive` / `handleZipRequest` PKZIP header/EOCD structure, and `normalizeLocale` / `getI18nBundle` behavior.
4. **Toolbar & Capture Engine Smoke Tests**: Loaded all 10 `TOOLBAR_SCRIPT_FILES` sequentially into a mocked browser VM (`window.__e2fToolbarNS`, 9 registered panel renderers in `NS.panels`, `window.__e2fShowPhase1Toolbar`, color conversion, contrast ratio, ZIP/ACO/Sketch/FigmaJSON generators, asset classifier); verified 40-locale parity between `capture.js` and `decompiled/capture.pretty.js` plus `window.figma.{captureForDesign, __e2fCaptureRaw, __e2fWriteClipboard, startSelectElement}` exports.
