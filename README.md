# ToFig

ToFig is a Chrome MV3 extension that captures a rendered web page or element and copies it to the clipboard in Figma's clipboard format. It runs fully locally — no account, no export quota, and no vendor network sync.

## Features

- **Whole-page or element capture** — paste into Figma Desktop as editable layers
- **Viewport presets** — Desktop (1440), Tablet (768), Mobile (375), Custom
- **Inspect tools** — element inspect, fonts, colors, images, WCAG contrast scanner
- **Asset exports** — color palettes (ACO, Sketch, SVG, PDF, JPG), font bundles, image/media ZIPs
- **Design docs** — `DESIGN.md`, `SKILL.md`, Cursor `.mdc`, and `AGENTS.md` generation
- **Extras** — eyedropper, 10 UI languages, keyboard shortcut (`Alt+Shift+E`)
- **Fully local** — no sign-in, quota, telemetry, or vendor/Web Store links

## Install

1. Open `chrome://extensions`, enable **Developer mode**, and click **Load unpacked**.
2. Select the `extension/` folder.
3. On any page, click the toolbar icon, press `Alt+Shift+E`, or use the right-click menu.
4. Click **Export**, then paste in Figma Desktop.

> Chrome derives the unpacked extension ID from the folder path. If you move the folder, remove the old entry and load it again.

## Repository layout

```
extension/    Loadable unpacked MV3 extension (no build step)
docs/         Reverse-engineering analysis and local-mode implementation plan
```

## Local mode

The `LOCAL_MODE` flag in `extension/src/background/constants.js` is enabled by default:

| Area | Behavior |
|---|---|
| Account / quota | Shows **Local** / **Unlimited Exports**; Export and Select Element always enabled |
| Vendor network | Status sync, token refresh, and export-increment calls gated off |
| Beacons / polling | Uninstall beacon cleared; login and rerender polling gated off |
| Auth bridge | `content_scripts` (auth transmitter) removed from the manifest |
| Local data | Cached auth keys and export counters purged on install/startup/boot; preferences preserved |
| UI | Billing, upgrade, support, and store links hidden |
| Untouched | Capture pipeline, inspect overlays, eyedropper, ZIP/ACO/PDF exports, design docs, presets, i18n |

## Verification

Last verified on Chrome 158 with an isolated profile:

- **Static:** 8 ESM modules and 18 classic scripts parse; manifest valid; all referenced files present.
- **Network audit:** all vendor/billing/auth matches classified as permitted; none flagged.
- **Browser matrix:** 10/10 passed, including offline export, zero vendor requests, purge of stale auth data, and zero uninstall beacons.
- **Still worth checking manually:** Figma paste, Mobile preset, save-file dialogs, eyedropper clipboard copy.

## Rollback

- **Disable local mode:** set `LOCAL_MODE = false`, restore the `content_scripts` block quoted in `docs/LOCAL_MODE_PLAN.md`, and reload the extension.
- **Restore everything:** `git checkout -- extension/` (or `git revert`).

## Branding

Palette sampled from the icon: pink `#F0127C`, purple `#9E31FC` (accent), blue `#2E7BFC`, cyan `#00BDF2`. Icons (`icons/icon*.png`), the 52 animation frames, and the `icons/e2f.svg` lockup are generated from the ToFig artwork; the toolbar uses the matching accent and gradient styling.

## License

[MIT](LICENSE) © 2026 RohitWaghire — see [`LICENSE`](LICENSE).

This repository is a local-only, rebranded reconstruction of a proprietary Chrome extension. The MIT license applies to this repository's own documentation, configuration, and local-mode changes. Third-party source headers retained inside `extension/` remain in force, and the historical caution in `docs/LOCAL_MODE_PLAN.md` still applies to redistributing that upstream code — do not publish the extension code unless you have confirmed you hold the rights to do so.
