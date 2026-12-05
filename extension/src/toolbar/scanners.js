/**
 * Page scanners (colors, fonts, images, WCAG contrast), cross-frame scan
 * aggregator, and client-side palette/font/image archive exporters for the
 * Export to Figma toolbar.
 */
(function initToolbarScanners() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS, XLINK_NS, SVG_STYLE_PROPS } = NS;
  const { css, hatch } = NS.helpers;

  // ---------------------------------------------------------------------------
  // Color Parsing, Formatting, OKLCH & Nearest Tailwind Scale
  // ---------------------------------------------------------------------------

  const TAILWIND_SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
  const TAILWIND_PALETTE = {
    slate: ["f8fafc", "f1f5f9", "e2e8f0", "cbd5e1", "94a3b8", "64748b", "475569", "334155", "1e293b", "0f172a", "020617"],
    gray: ["f9fafb", "f3f4f6", "e5e7eb", "d1d5db", "9ca3af", "6b7280", "4b5563", "374151", "1f2937", "111827", "030712"],
    zinc: ["fafafa", "f4f4f5", "e4e4e7", "d4d4d8", "a1a1aa", "71717a", "52525b", "3f3f46", "27272a", "18181b", "09090b"],
    neutral: ["fafafa", "f5f5f5", "e5e5e5", "d4d4d4", "a3a3a3", "737373", "525252", "404040", "262626", "171717", "0a0a0a"],
    stone: ["fafaf9", "f5f5f4", "e7e5e4", "d6d3d1", "a8a29e", "78716c", "57534e", "44403c", "292524", "1c1917", "0c0a09"],
    red: ["fef2f2", "fee2e2", "fecaca", "fca5a5", "f87171", "ef4444", "dc2626", "b91c1c", "991b1b", "7f1d1d", "450a0a"],
    orange: ["fff7ed", "ffedd5", "fed7aa", "fdba74", "fb923c", "f97316", "ea580c", "c2410c", "9a3412", "7c2d12", "431407"],
    amber: ["fffbeb", "fef3c7", "fde68a", "fcd34d", "fbbf24", "f59e0b", "d97706", "b45309", "92400e", "78350f", "451a03"],
    yellow: ["fefce8", "fef9c3", "fef08a", "fde047", "facc15", "eab308", "ca8a04", "a16207", "854d0e", "713f12", "422006"],
    lime: ["f7fee7", "ecfccb", "d9f99d", "bef264", "a3e635", "84cc16", "65a30d", "4d7c0f", "3f6212", "365314", "1a2e05"],
    green: ["f0fdf4", "dcfce7", "bbf7d0", "86efac", "4ade80", "22c55e", "16a34a", "15803d", "166534", "14532d", "052e16"],
    emerald: ["ecfdf5", "d1fae5", "a7f3d0", "6ee7b7", "34d399", "10b981", "059669", "047857", "065f46", "064e3b", "022c22"],
    teal: ["f0fdfa", "ccfbf1", "99f6e4", "5eead4", "2dd4bf", "14b8a6", "0d9488", "0f766e", "115e59", "134e4a", "042f2e"],
    cyan: ["ecfeff", "cffafe", "a5f3fc", "67e8f9", "22d3ee", "06b6d4", "0891b2", "0e7490", "155e75", "164e63", "083344"],
    sky: ["f0f9ff", "e0f2fe", "bae6fd", "7dd3fc", "38bdf8", "0ea5e9", "0284c7", "0369a1", "075985", "0c4a6e", "082f49"],
    blue: ["eff6ff", "dbeafe", "bfdbfe", "93c5fd", "60a5fa", "3b82f6", "2563eb", "1d4ed8", "1e40af", "1e3a8a", "172554"],
    indigo: ["eef2ff", "e0e7ff", "c7d2fe", "a5b4fc", "818cf8", "6366f1", "4f46e5", "4338ca", "3730a3", "312e81", "1e1b4b"],
    violet: ["f5f3ff", "ede9fe", "ddd6fe", "c4b5fd", "a78bfa", "8b5cf6", "7c3aed", "6d28d9", "5b21b6", "4c1d95", "2e1065"],
    purple: ["faf5ff", "f3e8ff", "e9d5ff", "d8b4fe", "c084fc", "a855f7", "9333ea", "7e22ce", "6b21a8", "581c87", "3b0764"],
    fuchsia: ["fdf4ff", "fae8ff", "f5d0fe", "f0abfc", "e879f9", "d946ef", "c026d3", "a21caf", "86198f", "701a75", "4a044e"],
    pink: ["fdf2f8", "fce7f3", "fbcfe8", "f9a8d4", "f472b6", "ec4899", "db2777", "be185d", "9d174d", "831843", "500724"],
    rose: ["fff1f2", "ffe4e6", "fecdd3", "fda4af", "fb7185", "f43f5e", "e11d48", "be123c", "9f1239", "881337", "4c0519"],
  };

  let cachedTwFlat = null;
  let cachedCrcTable = null;

  function parseColor(str) {
    if (!str) return null;
    const rgbMatch = /rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*([\d.]+))?\s*\)/.exec(str);
    if (rgbMatch) {
      return {
        r: 0 | +rgbMatch[1],
        g: 0 | +rgbMatch[2],
        b: 0 | +rgbMatch[3],
        a: rgbMatch[4] === undefined ? 1 : +rgbMatch[4],
      };
    }
    const hexMatch = /^#([0-9a-fA-F]{3,8})$/.exec(str.trim());
    if (hexMatch) {
      let hex = hexMatch[1];
      if (hex.length === 3 || hex.length === 4) {
        hex = hex.split("").map((ch) => ch + ch).join("");
      }
      if (hex.length === 6) hex += "ff";
      return {
        r: parseInt(hex.substr(0, 2), 16),
        g: parseInt(hex.substr(2, 2), 16),
        b: parseInt(hex.substr(4, 2), 16),
        a: parseInt(hex.substr(6, 2), 16) / 255,
      };
    }
    return null;
  }

  function colorToHex(c) {
    function byteHex(v) {
      const h = Math.round(v).toString(16);
      return h.length === 1 ? "0" + h : h;
    }
    let out = "#" + byteHex(c.r) + byteHex(c.g) + byteHex(c.b);
    if (c.a < 1) out += byteHex(Math.round(255 * c.a));
    return out;
  }

  function rgbToOklab(c) {
    function linearize(channel) {
      const s = channel / 255;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    const r = linearize(c.r);
    const g = linearize(c.g);
    const b = linearize(c.b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  function colorToOklch(c) {
    const [L, a, b] = rgbToOklab(c);
    const chroma = Math.sqrt(a * a + b * b);
    const hue = ((180 * Math.atan2(b, a)) / Math.PI + 360) % 360;
    const lStr = (100 * L).toFixed(1) + "%";
    const cStr = chroma.toFixed(3);
    const hStr = hue.toFixed(1);
    return c.a < 1
      ? `oklch(${lStr} ${cStr} ${hStr} / ${Math.round(100 * c.a) / 100})`
      : `oklch(${lStr} ${cStr} ${hStr})`;
  }

  function nearestTailwind(c) {
    if (!cachedTwFlat) {
      cachedTwFlat = [];
      Object.keys(TAILWIND_PALETTE).forEach((name) => {
        TAILWIND_PALETTE[name].forEach((hex, idx) => {
          cachedTwFlat.push({
            name: `${name}-${TAILWIND_SHADES[idx]}`,
            lab: rgbToOklab({
              r: parseInt(hex.substr(0, 2), 16),
              g: parseInt(hex.substr(2, 2), 16),
              b: parseInt(hex.substr(4, 2), 16),
              a: 1,
            }),
          });
        });
      });
    }
    const target = rgbToOklab(c);
    let bestDist = Infinity;
    let best = null;
    for (let i = 0; i < cachedTwFlat.length; i++) {
      const entry = cachedTwFlat[i];
      const dl = target[0] - entry.lab[0];
      const da = target[1] - entry.lab[1];
      const db = target[2] - entry.lab[2];
      const dist = dl * dl + da * da + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = entry;
      }
    }
    return best;
  }

  function rgbToHslValues(c) {
    const r = c.r / 255;
    const g = c.g / 255;
    const b = c.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: 360 * h, s: 100 * s, l: 100 * l };
  }

  function formatColor(c, format) {
    if (format === "rgb") {
      return c.a < 1
        ? `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.round(100 * c.a) / 100})`
        : `rgb(${c.r}, ${c.g}, ${c.b})`;
    }
    if (format === "hsl") {
      const hsl = rgbToHslValues(c);
      const h = Math.round(hsl.h);
      const s = Math.round(hsl.s);
      const l = Math.round(hsl.l);
      return c.a < 1
        ? `hsla(${h}, ${s}%, ${l}%, ${Math.round(100 * c.a) / 100})`
        : `hsl(${h}, ${s}%, ${l}%)`;
    }
    if (format === "oklch") return colorToOklch(c);
    if (format === "tailwind") {
      const tw = nearestTailwind(c);
      return tw ? tw.name : colorToHex(c);
    }
    return colorToHex(c);
  }

  function splitGradients(bgImage) {
    if (!bgImage || bgImage === "none") return [];
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < bgImage.length; i++) {
      const ch = bgImage[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (ch === "," && depth === 0) {
        parts.push(bgImage.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(bgImage.slice(start).trim());
    return parts.filter((s) => /^(repeating-)?(linear|radial|conic)-gradient/i.test(s));
  }

  function getGradientKind(cssText) {
    const t = NS.state.t;
    const match = /^(repeating-)?(linear|radial|conic)-gradient/i.exec(cssText);
    if (!match) return t("colGradient", "Gradient");
    const kind = match[2].charAt(0).toUpperCase() + match[2].slice(1);
    return (match[1] ? t("colGradientRepeating", "Repeating") + " " : "") + kind + " " + t("colGradient", "Gradient");
  }

  function scanPage() {
    const colorMap = new Map();
    const gradMap = new Map();

    function addColor(raw) {
      const parsed = parseColor(raw);
      if (!parsed || parsed.a === 0) return;
      const key = `${parsed.r},${parsed.g},${parsed.b},${parsed.a}`;
      colorMap.set(key, (colorMap.get(key) || 0) + 1);
    }

    const els = document.body ? document.body.querySelectorAll("*") : [];
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.offsetParent || el.tagName === "BODY" || el.tagName === "HTML") {
        const cs = window.getComputedStyle(el);
        addColor(cs.color);
        addColor(cs.backgroundColor);
        addColor(cs.borderTopColor);
        addColor(cs.borderRightColor);
        addColor(cs.borderBottomColor);
        addColor(cs.borderLeftColor);
        addColor(cs.outlineColor);
        if (cs.backgroundImage && cs.backgroundImage !== "none") {
          const grads = splitGradients(cs.backgroundImage);
          for (let j = 0; j < grads.length; j++) {
            const gKey = grads[j].replace(/\s+/g, " ");
            gradMap.set(gKey, (gradMap.get(gKey) || 0) + 1);
          }
          const matches = cs.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
          if (matches) {
            for (let j = 0; j < matches.length; j++) addColor(matches[j]);
          }
        }
      }
    }

    const colors = [];
    colorMap.forEach((count, key) => {
      const [r, g, b, a] = key.split(",");
      colors.push({ type: "color", r: +r, g: +g, b: +b, a: +a, count });
    });
    colors.sort((a, b) => b.count - a.count);

    const gradients = [];
    gradMap.forEach((count, cssText) => {
      gradients.push({ type: "gradient", kind: getGradientKind(cssText), css: cssText, count });
    });
    gradients.sort((a, b) => b.count - a.count);

    return { colors, gradients };
  }

  // ---------------------------------------------------------------------------
  // Client-Side ZIP, ACO, SketchPalette, Figma JSON, SVG, PDF & JPG Exporters
  // ---------------------------------------------------------------------------

  function crc32(bytes) {
    if (!cachedCrcTable) {
      cachedCrcTable = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let b = 0; b < 8; b++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        cachedCrcTable[i] = c;
      }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = cachedCrcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildZip(entries) {
    const encoder = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;

    entries.forEach((entry) => {
      const nameBytes = encoder.encode(entry.name);
      const crc = crc32(entry.data);
      const size = entry.data.length;

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(8, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      localHeader.set(nameBytes, 30);
      parts.push(localHeader, entry.data);

      const cdHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cdHeader.set(nameBytes, 46);
      central.push(cdHeader);

      offset += localHeader.length + size;
    });

    const cdStart = offset;
    let cdLen = 0;
    central.forEach((c) => {
      parts.push(c);
      cdLen += c.length;
    });

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdLen, true);
    ev.setUint32(16, cdStart, true);
    parts.push(eocd);

    let totalLen = 0;
    parts.forEach((p) => { totalLen += p.length; });
    const out = new Uint8Array(totalLen);
    let cursor = 0;
    parts.forEach((p) => {
      out.set(p, cursor);
      cursor += p.length;
    });
    return out;
  }

  function buildAco(colors) {
    let byteLen = 4 + 10 * colors.length + 4;
    colors.forEach((c) => {
      byteLen += 14 + 2 * (c.name.length + 1);
    });
    const buf = new ArrayBuffer(byteLen);
    const view = new DataView(buf);
    let off = 0;

    view.setUint16(off, 1); off += 2;
    view.setUint16(off, colors.length); off += 2;
    colors.forEach((c) => {
      view.setUint16(off, 0); off += 2;
      view.setUint16(off, 257 * c.r); off += 2;
      view.setUint16(off, 257 * c.g); off += 2;
      view.setUint16(off, 257 * c.b); off += 2;
      view.setUint16(off, 0); off += 2;
    });

    view.setUint16(off, 2); off += 2;
    view.setUint16(off, colors.length); off += 2;
    colors.forEach((c) => {
      view.setUint16(off, 0); off += 2;
      view.setUint16(off, 257 * c.r); off += 2;
      view.setUint16(off, 257 * c.g); off += 2;
      view.setUint16(off, 257 * c.b); off += 2;
      view.setUint16(off, 0); off += 2;
      view.setUint16(off, 0); off += 2;
      view.setUint16(off, c.name.length + 1); off += 2;
      for (let i = 0; i < c.name.length; i++) {
        view.setUint16(off, c.name.charCodeAt(i));
        off += 2;
      }
      view.setUint16(off, 0); off += 2;
    });
    return new Uint8Array(buf);
  }

  function buildSketchPalette(colors) {
    const doc = {
      compatibleVersion: "2.0",
      pluginVersion: "2.21",
      colors: colors.map((c) => ({
        red: +(c.r / 255).toFixed(4),
        green: +(c.g / 255).toFixed(4),
        blue: +(c.b / 255).toFixed(4),
        alpha: +c.a.toFixed(4),
        name: c.name,
      })),
    };
    return new TextEncoder().encode(JSON.stringify(doc, null, 2));
  }

  function buildFigmaJson(colors, gradients) {
    const doc = {
      generatedAt: new Date().toISOString(),
      source: location.href,
      colors: colors.map((c) => ({
        name: c.name,
        hex: colorToHex(c),
        rgb: { r: c.r, g: c.g, b: c.b, a: c.a },
        oklch: colorToOklch(c),
        tailwindNearest: (nearestTailwind(c) || {}).name || null,
      })),
      gradients: gradients.map((g, idx) => ({
        name: `gradient-${idx + 1}`,
        kind: g.kind,
        css: g.css,
      })),
    };
    return new TextEncoder().encode(JSON.stringify(doc, null, 2));
  }

  function buildColorReadme(host, colorCount, gradientCount) {
    const lines = [
      "# Color palette export", "",
      `Captured from \`${host}\` via the Export to Figma\u200b extension.`, "",
      `- **${colorCount}** unique colors`,
      `- **${gradientCount}** unique gradients`, "",
      "## Files", "",
      "### `palette.svg`",
      "A printable, vector-based color palette grid with HEX + RGB labels.",
      "Open in any browser or Illustrator/Figma. Resolution-independent.", "",
      "### `palette.pdf`",
      "Vector PDF version of the palette grid. Print-ready (US Letter sized).", "",
      "### `palette.jpg`",
      "Raster JPG of the palette — handy for previews, Slack/Notion sharing.", "",
      "### `figma-colors.json`",
      "JSON with all colors and gradients. Drop into Figma using a plugin like",
      '"Figma JSON to Variables" or read manually.', "",
      "### `adobe-swatch.aco`",
      "Adobe Color Swatch (Photoshop/Illustrator). Open via",
      "`Window → Swatches → ⛗ menu → Load Swatches`.", "",
      "### `sketch.sketchpalette`",
      "Sketch palette file. Install the [Sketch Palettes plugin]",
      "(https://github.com/andrewfiorillo/sketch-palettes) then:",
      "`Plugins → Sketch Palettes → Load Palette`.", "",
      "### `gradients.css`",
      "All captured CSS gradients (the .aco/.sketchpalette formats do not",
      "support gradients — paste these directly into your CSS).", "",
    ];
    return new TextEncoder().encode(lines.join("\n"));
  }

  function paletteLayout(count) {
    const cols = count <= 12 ? 4 : count <= 30 ? 5 : 6;
    const rows = Math.ceil(count / cols);
    return {
      cols,
      rows,
      cellW: 160,
      cellH: 120,
      padding: 36,
      headerH: 80,
      footerH: 38,
      width: 160 * cols + 72,
      height: 80 + 120 * rows + 38 + 72,
    };
  }

  function escXml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function extractGradientStops(cssText) {
    const inner = cssText.replace(/^[^(]+\(/, "").replace(/\)\s*$/, "");
    const tokens = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (ch === "," && depth === 0) {
        tokens.push(inner.slice(start, i));
        start = i + 1;
      }
    }
    tokens.push(inner.slice(start));

    const stops = [];
    tokens.forEach((rawTok) => {
      const tok = rawTok.trim();
      if (/^(?:to\s|from\s|at\s|circle\b|ellipse\b|closest|farthest|[-\d.]+(?:deg|rad|turn|grad)\b)/i.test(tok)) return;
      const m = /^(rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/.exec(tok);
      if (!m) return;
      const colorToken = m[1];
      const rest = tok.slice(colorToken.length).trim();

      let parsed = parseColor(colorToken.trim());
      if (!parsed) {
        try {
          const probe = document.createElement("div");
          probe.style.display = "none";
          probe.style.color = colorToken;
          document.body.appendChild(probe);
          const resolved = window.getComputedStyle(probe).color;
          document.body.removeChild(probe);
          parsed = parseColor(resolved);
        } catch (_) {
          parsed = null;
        }
      }
      if (!parsed) return;
      const pctMatch = /([-\d.]+)\s*%/.exec(rest);
      stops.push({
        color: `rgba(${parsed.r},${parsed.g},${parsed.b},${parsed.a})`,
        position: pctMatch ? Math.max(0, Math.min(1, parseFloat(pctMatch[1]) / 100)) : null,
      });
    });

    if (!stops.length) return [];
    if (stops[0].position == null) stops[0].position = 0;
    if (stops[stops.length - 1].position == null) stops[stops.length - 1].position = 1;
    for (let i = 1; i < stops.length - 1; i++) {
      if (stops[i].position == null) stops[i].position = i / (stops.length - 1);
    }
    return stops;
  }

  function fallbackGradientCanvas(cssText, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const stops = extractGradientStops(cssText);
    if (!stops.length) {
      ctx.fillStyle = "#475569";
      ctx.fillRect(0, 0, width, height);
      return canvas;
    }

    let grad;
    if (/conic-gradient/i.test(cssText) && ctx.createConicGradient) {
      grad = ctx.createConicGradient(0, width / 2, height / 2);
    } else if (/radial-gradient/i.test(cssText)) {
      grad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) / 1.4);
    } else {
      let deg = 180;
      const degMatch = /([-\d.]+)\s*deg/i.exec(cssText);
      if (degMatch) deg = parseFloat(degMatch[1]);
      const rad = ((deg - 90) * Math.PI) / 180;
      const halfDiag = Math.sqrt(width * width + height * height) / 2;
      const cx = width / 2;
      const cy = height / 2;
      const dx = Math.cos(rad) * halfDiag;
      const dy = Math.sin(rad) * halfDiag;
      grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    }

    stops.forEach((s) => {
      try {
        grad.addColorStop(s.position, s.color);
      } catch (_) {}
    });
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return canvas;
  }

  function renderGradientToCanvas(cssText, width, height) {
    return new Promise((resolve) => {
      const escaped = escXml(cssText);
      const svgMarkup =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        `<foreignObject x="0" y="0" width="${width}" height="${height}">` +
        `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;background:${escaped};"></div>` +
        "</foreignObject></svg>";
      const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        try {
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          let blank = true;
          try {
            const px = canvas.getContext("2d").getImageData(0, 0, Math.min(width, 8), Math.min(height, 8)).data;
            for (let i = 3; i < px.length; i += 4) {
              if (px[i] > 0) {
                blank = false;
                break;
              }
            }
          } catch (_) {
            blank = false;
          }
          URL.revokeObjectURL(url);
          if (blank) {
            resolve(fallbackGradientCanvas(cssText, width, height));
            return;
          }
          canvas.toDataURL("image/png");
          resolve(canvas);
        } catch (_) {
          URL.revokeObjectURL(url);
          resolve(fallbackGradientCanvas(cssText, width, height));
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(fallbackGradientCanvas(cssText, width, height));
      };
      img.src = url;
    });
  }

  function renderGradientImages(gradients, width, height) {
    return Promise.all(
      gradients.map((g) =>
        renderGradientToCanvas(g.css, width, height)
          .then((canvas) => {
            let dataUrl = null;
            try {
              dataUrl = canvas.toDataURL("image/png");
            } catch (_) {}
            return new Promise((resolve, reject) => {
              canvas.toBlob(
                (blob) => {
                  if (!blob) return reject(new Error("toBlob null"));
                  blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
                },
                "image/jpeg",
                0.9
              );
            }).then((jpegBytes) => Object.assign({}, g, { dataUrl, jpegBytes, width, height }));
          })
          .catch(() => Object.assign({}, g, { error: true }))
      )
    );
  }

  function buildGradientsCss(gradients) {
    const lines = ["/* Captured gradients */", ""];
    gradients.forEach((g, idx) => {
      lines.push(`.gradient-${idx + 1} { /* ${g.kind} */`);
      lines.push(`  background-image: ${g.css};`);
      lines.push("}");
      lines.push("");
    });
    return new TextEncoder().encode(lines.join("\n"));
  }

  function downloadZipBlob(zipBytes, filename) {
    const blob = new Blob([zipBytes], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function buildPaletteSvg(sortedColors, gradImgs, host, logoDataUrl) {
    const layout = paletteLayout(sortedColors.length + (gradImgs ? gradImgs.length : 0));
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`);
    out.push(`<rect width="${layout.width}" height="${layout.height}" fill="#fafafa"/>`);

    const summary = [];
    if (sortedColors.length) summary.push(`${sortedColors.length} colors`);
    if (gradImgs && gradImgs.length) summary.push(`${gradImgs.length} gradients`);
    out.push(`<text x="${layout.padding}" y="${layout.padding + 28}" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="700" fill="#0f172a">Color Palette</text>`);
    out.push(`<text x="${layout.padding}" y="${layout.padding + 52}" font-family="Inter, system-ui, sans-serif" font-size="12" fill="#64748b">${escXml(`Captured from ${host} · ${summary.join(" · ")}`)}</text>`);

    const gridTop = layout.padding + layout.headerH;
    sortedColors.forEach((c, idx) => {
      const col = idx % layout.cols;
      const row = Math.floor(idx / layout.cols);
      const x = layout.padding + col * layout.cellW;
      const y = gridTop + row * layout.cellH;
      const fill = `rgb(${c.r},${c.g},${c.b})`;
      out.push(`<rect x="${x}" y="${y}" width="${layout.cellW}" height="${layout.cellH}" fill="${fill}"/>`);
      const hex = colorToHex(c).toUpperCase();
      const fg = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 160 ? "#0f172a" : "#ffffff";
      out.push(`<text x="${x + 12}" y="${y + layout.cellH - 14}" font-family="'SF Mono', ui-monospace, Menlo, monospace" font-size="13" font-weight="700" fill="${fg}">${hex}</text>`);
      out.push(`<text x="${x + 12}" y="${y + 22}" font-family="Inter, system-ui, sans-serif" font-size="10" font-weight="500" fill="${fg}" opacity="0.7">RGB ${c.r}, ${c.g}, ${c.b}</text>`);
    });

    if (gradImgs && gradImgs.length) {
      gradImgs.forEach((g, idx) => {
        const slot = sortedColors.length + idx;
        const col = slot % layout.cols;
        const row = Math.floor(slot / layout.cols);
        const x = layout.padding + col * layout.cellW;
        const y = gridTop + row * layout.cellH;
        if (g.dataUrl) {
          out.push(`<image href="${g.dataUrl}" x="${x}" y="${y}" width="${layout.cellW}" height="${layout.cellH}" preserveAspectRatio="none"/>`);
        } else {
          out.push(`<rect x="${x}" y="${y}" width="${layout.cellW}" height="${layout.cellH}" fill="#475569"/>`);
        }
        out.push(`<text x="${x + 12}" y="${y + layout.cellH - 14}" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" fill="#ffffff" style="text-shadow:0 1px 2px rgba(0,0,0,0.4)">${escXml(g.kind)}</text>`);
      });
    }

    const footerY = layout.padding + layout.headerH + layout.rows * layout.cellH + 26;
    if (logoDataUrl) {
      out.push(`<image href="${logoDataUrl}" x="${layout.padding}" y="${footerY - 14}" width="20" height="20"/>`);
      out.push(`<text x="${layout.padding + 28}" y="${footerY}" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="600" fill="#0f172a">Export to Figma</text>`);
      out.push(`<text x="${layout.width - layout.padding}" y="${footerY}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="11" fill="#64748b">www.\u200bexporttofigma.com</text>`);
    } else {
      out.push(`<text x="${layout.width / 2}" y="${footerY}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" fill="#64748b">Export to Figma\u200b · www.\u200bexporttofigma.com</text>`);
    }
    out.push("</svg>");
    return out.join("");
  }

  function buildPalettePdf(sortedColors, gradImgs, host) {
    const layout = paletteLayout(sortedColors.length + (gradImgs ? gradImgs.length : 0));
    const width = layout.width;
    const height = layout.height;
    const escPdf = (s) => String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const fy = (y) => height - y;

    const validGrads = (gradImgs || []).filter((g) => !g.error && g.jpegBytes);
    const cmds = ["q", "0.98 0.98 0.98 rg", `0 0 ${width} ${height} re f`, "0.06 0.09 0.16 rg"];
    cmds.push(`BT /F1 22 Tf ${layout.padding} ${fy(layout.padding + 28)} Td (${escPdf("Color Palette")}) Tj ET`);
    cmds.push("0.39 0.45 0.55 rg");

    const summary = [];
    if (sortedColors.length) summary.push(`${sortedColors.length} colors`);
    if (gradImgs && gradImgs.length) summary.push(`${gradImgs.length} gradients`);
    cmds.push(`BT /F1 11 Tf ${layout.padding} ${fy(layout.padding + 52)} Td (${escPdf(`Captured from ${host} - ${summary.join(" - ")}`)}) Tj ET`);

    const gridTop = layout.padding + layout.headerH;
    sortedColors.forEach((c, idx) => {
      const col = idx % layout.cols;
      const row = Math.floor(idx / layout.cols);
      const x = layout.padding + col * layout.cellW;
      const yTop = gridTop + row * layout.cellH;
      const yBottom = fy(yTop + layout.cellH);
      cmds.push(`${(c.r / 255).toFixed(3)} ${(c.g / 255).toFixed(3)} ${(c.b / 255).toFixed(3)} rg`);
      cmds.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${layout.cellW} ${layout.cellH} re f`);
      const hex = colorToHex(c).toUpperCase();
      const fg = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 160 ? "0.06 0.09 0.16" : "1 1 1";
      cmds.push(`${fg} rg`, `BT /F1 13 Tf ${(x + 12).toFixed(2)} ${fy(yTop + layout.cellH - 14).toFixed(2)} Td (${escPdf(hex)}) Tj ET`);
      cmds.push(`${fg} rg`, `BT /F1 9 Tf ${(x + 12).toFixed(2)} ${fy(yTop + 22).toFixed(2)} Td (${escPdf(`RGB ${c.r}, ${c.g}, ${c.b}`)}) Tj ET`);
    });

    let imIdx = 0;
    (gradImgs || []).forEach((g, idx) => {
      const slot = sortedColors.length + idx;
      const col = slot % layout.cols;
      const row = Math.floor(slot / layout.cols);
      const x = layout.padding + col * layout.cellW;
      const yTop = gridTop + row * layout.cellH;
      const yBottom = fy(yTop + layout.cellH);
      if (!g.error && g.jpegBytes) {
        cmds.push("q", `${layout.cellW} 0 0 ${layout.cellH} ${x.toFixed(2)} ${yBottom.toFixed(2)} cm`, `/Im${imIdx} Do`, "Q");
        imIdx++;
      } else {
        cmds.push("0.28 0.34 0.41 rg", `${x.toFixed(2)} ${yBottom.toFixed(2)} ${layout.cellW} ${layout.cellH} re f`);
      }
      cmds.push("1 1 1 rg", `BT /F1 11 Tf ${(x + 12).toFixed(2)} ${fy(yTop + layout.cellH - 14).toFixed(2)} Td (${escPdf(g.kind)}) Tj ET`);
    });

    const footerY = layout.padding + layout.headerH + layout.rows * layout.cellH + 26;
    cmds.push("0.06 0.09 0.16 rg", `BT /F1 11 Tf ${layout.padding} ${fy(footerY)} Td (${escPdf("Export to Figma")}) Tj ET`);
    cmds.push("0.39 0.45 0.55 rg", `BT /F1 10 Tf ${width - layout.padding - 130} ${fy(footerY)} Td (${escPdf("www.exporttofigma.com")}) Tj ET`, "Q");

    const encoder = new TextEncoder();
    const contentBytes = encoder.encode(cmds.join("\n") + "\n");
    const xObjRefs = validGrads.map((_, idx) => `/Im${idx} ${6 + idx} 0 R`).join(" ");
    const resDict = `<< /Font << /F1 5 0 R >>${validGrads.length ? ` /XObject << ${xObjRefs} >>` : ""} >>`;

    const chunks = [encoder.encode("%PDF-1.4\n"), new Uint8Array([37, 226, 227, 207, 211, 10])];
    const offsets = [];
    let offset = chunks[0].length + chunks[1].length;

    function pushTextObj(id, body) {
      offsets.push(offset);
      const bytes = encoder.encode(`${id} 0 obj\n${body}\nendobj\n`);
      chunks.push(bytes);
      offset += bytes.length;
    }

    function pushBinObj(id, dict, bin) {
      offsets.push(offset);
      const head = encoder.encode(`${id} 0 obj\n${dict}\nstream\n`);
      const tail = encoder.encode("\nendstream\nendobj\n");
      chunks.push(head, bin, tail);
      offset += head.length + bin.length + tail.length;
    }

    pushTextObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    pushTextObj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    pushTextObj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources ${resDict} >>`);
    pushBinObj(4, `<< /Length ${contentBytes.length} >>`, contentBytes);
    pushTextObj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    validGrads.forEach((g, idx) => {
      pushBinObj(
        6 + idx,
        `<< /Type /XObject /Subtype /Image /Width ${g.width} /Height ${g.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${g.jpegBytes.length} >>`,
        g.jpegBytes
      );
    });

    const totalObjs = 5 + validGrads.length;
    const xrefOffset = offset;
    let xref = `xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`;
    offsets.forEach((o) => {
      xref += ("0000000000" + o).slice(-10) + " 00000 n \n";
    });
    xref += `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(encoder.encode(xref));

    let totalSize = 0;
    chunks.forEach((c) => { totalSize += c.length; });
    const out = new Uint8Array(totalSize);
    let pos = 0;
    chunks.forEach((c) => {
      out.set(c, pos);
      pos += c.length;
    });
    return out;
  }

  function buildPaletteJpg(svgStr) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }));
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 2 * img.naturalWidth;
        canvas.height = 2 * img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fafafa";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("toBlob failed"));
            blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
          },
          "image/jpeg",
          0.92
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("svg image load failed"));
      };
      img.src = url;
    });
  }

  function exportColorsZip(colors, gradients) {
    const namedColors = colors.map((c, idx) => ({
      ...c,
      name: `color-${(idx + 1).toString().padStart(3, "0")}-${colorToHex(c).replace("#", "").slice(0, 6).toUpperCase()}`,
    }));
    const host = location.hostname || "page";
    const layout = paletteLayout(namedColors.length + gradients.length);
    const sorted = namedColors.slice().sort((a, b) => {
      const ha = rgbToHslValues(a);
      const hb = rgbToHslValues(b);
      const grayA = ha.s < 8;
      const grayB = hb.s < 8;
      if (grayA && grayB) return ha.l - hb.l;
      if (grayA) return 1;
      if (grayB) return -1;
      const ba = Math.floor(ha.h / 30);
      const bb = Math.floor(hb.h / 30);
      return ba !== bb ? ba - bb : hb.l - ha.l;
    });

    const logoPromise = window.__h2fLogoUrl
      ? fetch(window.__h2fLogoUrl)
          .then((r) => r.blob())
          .then(
            (blob) =>
              new Promise((res) => {
                const reader = new FileReader();
                reader.onload = () => res(reader.result);
                reader.onerror = () => res(null);
                reader.readAsDataURL(blob);
              })
          )
          .catch(() => null)
      : Promise.resolve(null);

    const gradsPromise = gradients.length
      ? renderGradientImages(gradients, Math.round(layout.cellW), Math.round(layout.cellH))
      : Promise.resolve([]);

    return Promise.all([logoPromise, gradsPromise]).then(([logoDataUrl, gradImgs]) => {
      const svg = buildPaletteSvg(sorted, gradImgs, host, logoDataUrl);
      const pdf = buildPalettePdf(sorted, gradImgs, host);
      return buildPaletteJpg(svg)
        .catch(() => null)
        .then((jpgBytes) => {
          const files = [
            { name: "figma-colors.json", data: buildFigmaJson(namedColors, gradients) },
            { name: "adobe-swatch.aco", data: buildAco(namedColors) },
            { name: "sketch.sketchpalette", data: buildSketchPalette(namedColors) },
            { name: "palette.svg", data: new TextEncoder().encode(svg) },
            { name: "palette.pdf", data: pdf },
            { name: "README.md", data: buildColorReadme(host, namedColors.length, gradients.length) },
          ];
          if (jpgBytes) files.splice(5, 0, { name: "palette.jpg", data: jpgBytes });
          if (gradients.length) files.push({ name: "gradients.css", data: buildGradientsCss(gradients) });
          downloadZipBlob(buildZip(files), `colors-${host}.zip`);
        });
    });
  }

  // ---------------------------------------------------------------------------
  // Fonts & WCAG Contrast Scanners + Font Archive Exporters
  // ---------------------------------------------------------------------------

  function firstFamily(stack) {
    return stack ? (stack.split(",")[0] || "").trim().replace(/^["']+|["']+$/g, "") : "";
  }

  function hasDirectText(el) {
    for (let i = 0; i < el.childNodes.length; i++) {
      const node = el.childNodes[i];
      if (node.nodeType === 3 && node.textContent.replace(/\s+/g, "").length > 0) return true;
    }
    return false;
  }

  function genericFromStack(stack) {
    const generics = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-monospace", "ui-serif", "ui-sans-serif", "ui-rounded"];
    const parts = (stack || "").split(",");
    for (let i = parts.length - 1; i >= 0; i--) {
      const cand = parts[i].trim().replace(/^["']+|["']+$/g, "").toLowerCase();
      if (generics.includes(cand)) return cand;
    }
    return null;
  }

  function tagToRole(tag) {
    if (!tag) return "Text";
    if (/^h[1-6]$/.test(tag)) return `Heading ${tag[1]}`;
    if (tag === "p") return "Paragraph";
    if (tag === "button") return "Button";
    if (tag === "a") return "Link";
    if (tag === "code" || tag === "pre" || tag === "kbd" || tag === "samp") return "Code";
    if (tag === "label") return "Label";
    if (tag === "input" || tag === "textarea") return "Input";
    if (tag === "li") return "List item";
    if (tag === "blockquote") return "Quote";
    if (tag === "figcaption" || tag === "caption") return "Caption";
    if (tag === "small") return "Small text";
    if (tag === "strong" || tag === "b") return "Strong";
    if (tag === "em" || tag === "i") return "Emphasis";
    if (tag === "span" || tag === "div") return "Body";
    return tag.charAt(0).toUpperCase() + tag.slice(1);
  }

  function scanPageFonts() {
    const familyMap = new Map();
    const els = document.body ? document.body.querySelectorAll("*") : [];

    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (!(el.offsetParent || el.tagName === "BODY" || el.tagName === "HTML")) continue;
      if (!hasDirectText(el)) continue;

      const cs = window.getComputedStyle(el);
      const stack = cs.fontFamily || "";
      const family = firstFamily(stack);
      if (!family) continue;

      const weight = cs.fontWeight || "400";
      const size = cs.fontSize || "";
      const line = cs.lineHeight || "";
      const style = cs.fontStyle || "normal";

      if (!familyMap.has(family)) {
        familyMap.set(family, { stack, variants: new Map(), count: 0 });
      }
      const fam = familyMap.get(family);
      fam.count++;

      const varKey = `${weight}|${size}|${line}|${style}`;
      if (!fam.variants.has(varKey)) {
        fam.variants.set(varKey, {
          weight,
          size,
          line,
          style,
          count: 0,
          tags: new Map(),
          colors: new Map(),
          letterSpacings: new Map(),
        });
      }
      const v = fam.variants.get(varKey);
      v.count++;
      const tag = el.tagName.toLowerCase();
      v.tags.set(tag, (v.tags.get(tag) || 0) + 1);
      v.colors.set(cs.color, (v.colors.get(cs.color) || 0) + 1);
      const ls = cs.letterSpacing || "normal";
      v.letterSpacings.set(ls, (v.letterSpacings.get(ls) || 0) + 1);
    }

    const families = [];
    familyMap.forEach((fam, name) => {
      const variants = [];
      fam.variants.forEach((v) => {
        let topTag = null;
        let topTagCount = 0;
        v.tags.forEach((c, tag) => {
          if (c > topTagCount) {
            topTagCount = c;
            topTag = tag;
          }
        });
        v.role = tagToRole(topTag);

        let topColorCount = 0;
        v.mainColor = null;
        v.colors.forEach((c, col) => {
          if (c > topColorCount) {
            topColorCount = c;
            v.mainColor = col;
          }
        });

        let topLsCount = 0;
        v.mainLetterSpacing = "normal";
        v.letterSpacings.forEach((c, ls) => {
          if (c > topLsCount) {
            topLsCount = c;
            v.mainLetterSpacing = ls;
          }
        });
        variants.push(v);
      });

      variants.sort((a, b) => {
        const sa = parseFloat(a.size);
        const sb = parseFloat(b.size);
        return sb !== sa ? sb - sa : parseFloat(b.weight) - parseFloat(a.weight);
      });

      let isWeb = false;
      try {
        isWeb = !!(document.fonts && document.fonts.check && document.fonts.check(`16px "${name}"`));
      } catch (_) {}

      const weights = new Set();
      variants.forEach((v) => weights.add(v.weight));
      families.push({
        family: name,
        stack: fam.stack,
        variants,
        count: fam.count,
        isWeb,
        weightsCount: weights.size,
        generic: genericFromStack(fam.stack),
      });
    });

    families.sort((a, b) => b.count - a.count);
    return families;
  }

  function wcagLuminance(c) {
    const ch = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function contrastRatio(fg, bg) {
    const l1 = wcagLuminance(fg);
    const l2 = wcagLuminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function contrastRating(ratio, fontSize, fontWeight) {
    const t = NS.state.t;
    const size = parseFloat(fontSize) || 16;
    const weight = parseInt(fontWeight, 10) || 400;
    const isLarge = size >= 24 || (size >= 18.66 && weight >= 700);
    const passMin = isLarge ? 3 : 4.5;
    if (ratio >= (isLarge ? 4.5 : 7)) {
      return { label: t("wcagGreat", "Great"), color: "#22c55e", bg: "rgba(34,197,94,0.15)" };
    }
    if (ratio >= passMin) {
      return { label: t("wcagGood", "Good"), color: "#22c55e", bg: "rgba(34,197,94,0.15)" };
    }
    if (ratio >= 3) {
      return { label: t("wcagFairAALarge", "Fair (AA Large)"), color: "#f59e0b", bg: "rgba(245,158,11,0.15)" };
    }
    return { label: t("wcagPoor", "Poor"), color: "#ef4444", bg: "rgba(239,68,68,0.15)" };
  }

  function contrastScanDetailed() {
    const results = [];
    const els = document.body ? document.body.querySelectorAll("*") : [];
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (!(el.offsetParent || el.tagName === "BODY") || !hasDirectText(el)) continue;
      const cs = window.getComputedStyle(el);
      const fg = parseColor(cs.color);
      if (!fg || fg.a === 0) continue;

      let cur = el;
      let bg = parseColor(cs.backgroundColor);
      while (cur && cur.parentElement && (!bg || bg.a === 0)) {
        cur = cur.parentElement;
        bg = parseColor(window.getComputedStyle(cur).backgroundColor);
      }
      if (!bg || bg.a === 0) bg = { r: 255, g: 255, b: 255, a: 1 };

      const ratio = contrastRatio(fg, bg);
      const size = parseFloat(cs.fontSize) || 16;
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const pass = ratio >= (large ? 3 : 4.5);

      let sample = "";
      for (let j = 0; j < el.childNodes.length; j++) {
        const node = el.childNodes[j];
        if (node.nodeType === 3) {
          sample += node.textContent;
          if (sample.length > 60) break;
        }
      }
      sample = sample.replace(/\s+/g, " ").trim();
      if (sample.length > 60) sample = sample.slice(0, 60) + "…";

      results.push({
        el,
        color: fg,
        bg,
        ratio,
        pass,
        large,
        size,
        weight,
        sample,
        tag: el.tagName.toLowerCase(),
        family: cs.fontFamily,
      });
    }
    return results;
  }

  function slugify(str) {
    return (str || "").toString().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function buildFontsCss(fonts) {
    const lines = [`/* Fonts captured from ${location.href} */`, ""];
    fonts.forEach((f) => {
      lines.push(`/* ${f.family}${f.isWeb ? " (web font)" : " (system)"} */`);
      if (f.isWeb) {
        const weights = f.variants
          .map((v) => v.weight)
          .filter((w, idx, arr) => arr.indexOf(w) === idx)
          .sort()
          .join(";");
        lines.push(`@import url('https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.family).replace(/%20/g, "+")}:wght@${weights}&display=swap');`);
      }
      lines.push("");
      f.variants.forEach((v) => {
        const cls = `.${slugify(f.family)}-${slugify(v.role)}-${parseFloat(v.size)}px`;
        lines.push(`${cls} {`);
        lines.push(`  font-family: ${f.stack};`);
        lines.push(`  font-size: ${v.size};`);
        lines.push(`  font-weight: ${v.weight};`);
        if (v.line && v.line !== "normal") lines.push(`  line-height: ${v.line};`);
        if (v.style && v.style !== "normal") lines.push(`  font-style: ${v.style};`);
        lines.push("}", "");
      });
    });
    return new TextEncoder().encode(lines.join("\n"));
  }

  function buildFontsMd(fonts) {
    const lines = [
      "# Fonts", "",
      `Captured from \`${location.href}\` — ${fonts.length} famil${fonts.length === 1 ? "y" : "ies"}.`, "",
    ];
    fonts.forEach((f) => {
      lines.push(`## ${f.family}${f.isWeb ? " _(web font)_" : " _(system)_"}`, "");
      lines.push(`- Stack: \`${f.stack}\``);
      lines.push(`- Variants: ${f.variants.length}`, "");
      lines.push("| Role | Size | Weight | Line | Style | Uses |");
      lines.push("|---|---|---|---|---|---|");
      f.variants.forEach((v) => {
        lines.push(`| ${v.role} | ${v.size} | ${v.weight} | ${v.line || "normal"} | ${v.style} | ${v.count} |`);
      });
      lines.push("");
    });
    return new TextEncoder().encode(lines.join("\n"));
  }

  function buildFontsReadme(fonts) {
    const text = [
      "# Fonts export", "",
      `Captured from \`${location.hostname}\`. Includes ${fonts.length} font famil${fonts.length === 1 ? "y" : "ies"}.`, "",
      "## Files", "",
      "### `fonts.md`",
      "Human-readable list of every family, its variants (weight, size, line, style),",
      "and the role label (Heading 1, Body, Button, etc.).", "",
      "### `fonts.css`",
      "CSS classes for each variant plus `@import` lines for any detected web fonts",
      "(best-effort — assumes Google Fonts; delete imports for self-hosted families).", "",
      "## Notes", "",
      '- The "role" label is inferred from the HTML tag the variant appears on most often',
      "  (h1-h6 → Heading 1-6, `<p>` → Paragraph, `<button>` → Button, etc.).",
      "- System fonts are marked _system_; everything else is _web font_ (loaded via",
      "  `document.fonts`).", "",
    ].join("\n");
    return new TextEncoder().encode(text);
  }

  // ---------------------------------------------------------------------------
  // Image / SVG / Lottie / Video Scanners & Downloaders
  // ---------------------------------------------------------------------------

  const RASTER_EXTS = ["png", "jpg", "jpeg", "webp", "avif", "gif", "apng", "bmp", "ico", "tiff", "tif"];
  const SVG_EXTS = ["svg"];
  const LOTTIE_EXTS = ["lottie"];

  function extFromSrc(src) {
    const m = /\.([a-z0-9]{2,5})(?:\?|#|$)/i.exec(src || "");
    return m ? m[1].toLowerCase() : "";
  }

  function svgNameFrom(item) {
    let label = "";
    const el = item.element;
    try {
      if (el && el.getAttribute) {
        const titleEl = el.querySelector && el.querySelector("title");
        if (titleEl && titleEl.textContent) label = titleEl.textContent;
        if (!label) {
          label = el.getAttribute("aria-label") || el.getAttribute("data-icon") || el.getAttribute("data-testid") || "";
        }
        if (!label) {
          const classes = (el.getAttribute("class") || "").split(/\s+/);
          for (let i = 0; i < classes.length && !label; i++) {
            const m = /^(?:lucide|icon|ico|fa|fas|far|fab|bi|feather|svg|mui|md|hero)[-_](.+)$/i.exec(classes[i]);
            if (m) label = m[1];
          }
          if (!label) {
            for (let i = 0; i < classes.length && !label; i++) {
              const cls = classes[i];
              if (
                cls &&
                cls.length > 2 &&
                !/^(lucide|icon|ico|fa|fas|far|fab|svg|mui|md|hero|w|h|text|fill|stroke|size)$/i.test(cls) &&
                !/^(w|h|text|fill|stroke|size|p|m|mx|my|px|py)-/i.test(cls)
              ) {
                label = cls;
              }
            }
          }
        }
        if (!label) label = el.getAttribute("id") || "";
        if (!label && el.parentElement) label = el.parentElement.getAttribute("aria-label") || "";
      }
    } catch (_) {}
    if (!label && item.svg) {
      const tm = /<title[^>]*>([^<]+)<\/title>/i.exec(item.svg);
      if (tm) label = tm[1];
      else {
        const am = /aria-label="([^"]+)"/i.exec(item.svg);
        if (am) label = am[1];
      }
    }
    return slugify(label).slice(0, 40);
  }

  function nameFor(item, idx) {
    let rawName = "";
    if (item.src && !/^data:/.test(item.src)) {
      try {
        const u = new URL(item.src, location.href);
        rawName = decodeURIComponent(u.pathname.split("/").pop() || "").trim();
      } catch (_) {}
    }
    if (rawName && /\.[a-z0-9]{2,5}$/i.test(rawName)) return rawName;

    let ext = item.ext && item.ext !== "img" ? item.ext : "";
    if (!ext && item.src) {
      const dm = /^data:(?:image|video)\/([a-z0-9.+-]+)/i.exec(item.src);
      if (dm) ext = dm[1].replace("svg+xml", "svg").replace("jpeg", "jpg");
    }
    let stem = rawName;
    if (!stem && item.type === "svg") stem = svgNameFrom(item);
    if (!stem) stem = `${item.type === "svg" ? "svg" : "image"}-${idx + 1}`;
    return ext ? `${stem}.${ext}` : stem;
  }

  function isOurOverlay(el) {
    const ids = {
      __h2f_p1_host__: 1,
      __h2f_inspect_overlay_host__: 1,
      __figma_capture_toolbar_host__: 1,
    };
    let cur = el;
    while (cur) {
      if (cur.id && ids[cur.id]) return true;
      cur = cur.parentNode || cur.host;
    }
    return false;
  }

  function classifyExt(src, hint) {
    if (hint === "svg") return { type: "svg", ext: "svg" };
    if (src && src.startsWith("data:image/svg+xml")) return { type: "svg", ext: "svg" };
    if (src && /^data:image\/gif/.test(src)) return { type: "image", ext: "gif" };
    const ext = extFromSrc(src);
    if (SVG_EXTS.includes(ext)) return { type: "svg", ext: "svg" };
    if (LOTTIE_EXTS.includes(ext)) return { type: "lottie", ext: "lottie" };
    if (RASTER_EXTS.includes(ext)) return { type: "image", ext };
    return { type: "image", ext: ext || "img" };
  }

  function forEachElementDeep(root, fn) {
    if (!root) return;
    const all = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      fn(el);
      if (el.shadowRoot) forEachElementDeep(el.shadowRoot, fn);
    }
  }

  function pickBestSrc(imgEl) {
    let bestUrl = null;
    let bestScore = -1;

    function considerSrcset(srcset) {
      if (!srcset) return;
      srcset.split(",").forEach((part) => {
        const trimmed = part.trim();
        if (!trimmed) return;
        const fields = trimmed.split(/\s+/);
        const url = fields[0];
        if (!url) return;
        let score = 1;
        for (let i = 1; i < fields.length; i++) {
          const wMatch = /^(\d+)w$/.exec(fields[i]);
          const xMatch = /^([\d.]+)x$/.exec(fields[i]);
          if (wMatch) score = Math.max(score, parseInt(wMatch[1], 10));
          else if (xMatch) score = Math.max(score, 1000 * parseFloat(xMatch[1]));
        }
        if (score > bestScore) {
          bestScore = score;
          bestUrl = url;
        }
      });
    }

    considerSrcset(imgEl.getAttribute && imgEl.getAttribute("srcset"));
    considerSrcset(imgEl.getAttribute && imgEl.getAttribute("data-srcset"));
    const picture = imgEl.closest && imgEl.closest("picture");
    if (picture) {
      const sources = picture.querySelectorAll("source");
      for (let i = 0; i < sources.length; i++) {
        considerSrcset(sources[i].getAttribute("srcset"));
        considerSrcset(sources[i].getAttribute("data-srcset"));
      }
    }
    if (bestUrl) return bestUrl;
    if (imgEl.currentSrc) return imgEl.currentSrc;
    if (imgEl.src) return imgEl.src;

    const lazyAttrs = ["data-src", "data-lazy-src", "data-original", "data-image-src", "data-original-src"];
    for (let i = 0; i < lazyAttrs.length; i++) {
      const attrVal = imgEl.getAttribute(lazyAttrs[i]);
      if (attrVal) return attrVal;
    }
    return "";
  }

  function scanPageImages() {
    const itemsMap = new Map();

    function addItem(key, data) {
      if (!itemsMap.has(key)) itemsMap.set(key, Object.assign({ count: 0 }, data));
      itemsMap.get(key).count++;
    }

    function addUrl(raw, hint) {
      if (!raw) return;
      let resolved = raw;
      try {
        resolved = new URL(raw, location.href).href;
      } catch (_) {}
      if (resolved.startsWith("data:image/svg+xml")) {
        addItem(resolved, { type: "svg", src: resolved, ext: "svg", width: null, height: null });
      } else {
        const cls = classifyExt(resolved, hint);
        addItem(resolved, { type: cls.type, src: resolved, ext: cls.ext, width: null, height: null });
      }
    }

    forEachElementDeep(document, (el) => {
      if (el && el.tagName === "IMG" && !isOurOverlay(el)) {
        const best = pickBestSrc(el);
        if (best) {
          let resolved = best;
          try {
            resolved = new URL(best, location.href).href;
          } catch (_) {}
          const cls = classifyExt(resolved);
          addItem(resolved, {
            type: cls.type,
            src: resolved,
            alt: el.alt || "",
            width: el.naturalWidth || null,
            height: el.naturalHeight || null,
            ext: cls.ext,
          });
        }
      }
    });

    forEachElementDeep(document, (el) => {
      if (el && el.tagName === "VIDEO" && !isOurOverlay(el)) {
        const poster = el.poster || el.getAttribute("poster");
        if (poster) addUrl(poster);
        let src = el.currentSrc || el.src;
        if (!src) {
          const source = el.querySelector("source");
          if (source) src = source.src || source.getAttribute("src");
        }
        if (src) {
          try {
            src = new URL(src, location.href).href;
          } catch (_) {}
          addItem(src, {
            type: "video",
            src,
            ext: extFromSrc(src) || "mp4",
            width: el.videoWidth || null,
            height: el.videoHeight || null,
          });
        }
      }
    });

    forEachElementDeep(document, (el) => {
      if (el && (el.tagName === "svg" || el.tagName === "SVG") && !isOurOverlay(el)) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        let xml;
        try {
          xml = new XMLSerializer().serializeToString(el);
        } catch (_) {
          return;
        }
        if (!/xmlns=/.test(xml)) {
          xml = xml.replace(/<svg\b/, `<svg xmlns="${SVG_NS}"`);
        }
        addItem(xml, {
          type: "svg",
          svg: xml,
          element: el,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          ext: "svg",
          inline: true,
        });
      }
    });

    forEachElementDeep(document, (el) => {
      if (el && (el.tagName === "image" || el.tagName === "IMAGE")) {
        const href = el.getAttribute("href") || el.getAttribute("xlink:href");
        if (href) addUrl(href);
      }
    });

    forEachElementDeep(document, (el) => {
      if (!el || !el.tagName) return;
      const tag = el.tagName.toLowerCase();
      const isLottieTag = tag === "dotlottie-player" || tag === "lottie-player" || tag === "dotlottie-wc";
      const lottieAttr = el.getAttribute && (el.getAttribute("data-lottie-src") || el.getAttribute("data-anim-path"));
      if ((isLottieTag || lottieAttr) && !isOurOverlay(el)) {
        let src = (el.getAttribute && (el.getAttribute("src") || el.getAttribute("data-src"))) || lottieAttr;
        if (src) {
          try {
            src = new URL(src, location.href).href;
          } catch (_) {}
          addItem(src, {
            type: "lottie",
            src,
            ext: /\.lottie(\?|$)/i.test(src) ? "lottie" : "json",
            width: null,
            height: null,
          });
        }
      }
    });

    const bodyEls = document.body ? document.body.querySelectorAll("*") : [];
    for (let i = 0; i < bodyEls.length; i++) {
      const el = bodyEls[i];
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || isOurOverlay(el)) continue;
      [cs.backgroundImage, cs.maskImage, cs.webkitMaskImage, cs.borderImageSource, cs.listStyleImage, cs.cursor].forEach((propVal) => {
        if (!propVal || propVal === "none") return;
        const matches = propVal.match(/url\((["']?)([^"')]+)\1\)/g);
        if (!matches) return;
        matches.forEach((mStr) => {
          const inner = /url\((["']?)([^"')]+)\1\)/.exec(mStr);
          if (!inner) return;
          const rawUrl = inner[2];
          if (rawUrl.startsWith("data:image/svg+xml")) return;
          let resolved = rawUrl;
          try {
            resolved = new URL(rawUrl, location.href).href;
          } catch (_) {}
          const cls = classifyExt(resolved);
          addItem(resolved, {
            type: cls.type,
            src: resolved,
            ext: cls.ext,
            source: "background",
            width: null,
            height: null,
          });
        });
      });
    }

    try {
      const perfEntries = performance.getEntriesByType("resource") || [];
      for (let i = 0; i < perfEntries.length; i++) {
        const entry = perfEntries[i];
        if (
          entry.initiatorType === "img" ||
          (entry.initiatorType === "video" && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(entry.name)) ||
          /\.(png|jpe?g|webp|avif|gif|apng|bmp|ico|tiff?|svg)(\?|#|$)/i.test(entry.name)
        ) {
          addUrl(entry.name);
        }
      }
    } catch (_) {}

    document
      .querySelectorAll(
        'meta[property="og:image"], meta[name="og:image"], meta[property="og:image:secure_url"], meta[property="og:image:url"], meta[name="twitter:image"], meta[property="twitter:image"], meta[name="twitter:image:src"]'
      )
      .forEach((meta) => {
        const c = meta.getAttribute("content");
        if (c) addUrl(c);
      });
    document
      .querySelectorAll('link[rel="preload"][as="image"], link[rel="image_src"], link[rel="apple-touch-icon"], link[rel="icon"]')
      .forEach((link) => {
        const href = link.getAttribute("href");
        if (href) addUrl(href);
      });

    const out = [];
    itemsMap.forEach((val) => out.push(val));
    const order = { svg: 0, image: 1, lottie: 2, video: 3 };
    out.sort((a, b) => {
      const oa = order[a.type] !== undefined ? order[a.type] : 9;
      const ob = order[b.type] !== undefined ? order[b.type] : 9;
      return oa !== ob ? oa - ob : b.count - a.count;
    });
    return out;
  }

  function downloadImage(item, idx) {
    if (item.inline && item.svg) {
      const url = URL.createObjectURL(new Blob([item.svg], { type: "image/svg+xml;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `svg-${idx + 1}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return Promise.resolve();
    }
    let filename = `image-${idx + 1}`;
    try {
      const candidate = new URL(item.src, location.href).pathname.split("/").pop() || filename;
      filename = /\.[a-z0-9]{2,5}$/i.test(candidate) ? candidate : `${candidate}.bin`;
    } catch (_) {}
    window.postMessage({ __h2f: "download", url: item.src, filename }, "*");
    return Promise.resolve();
  }

  function copyImageItemToClipboard(item) {
    if (item.inline && item.svg) {
      return navigator.clipboard.writeText(item.svg).then(() => ({ ok: true, kind: "svg" })).catch(() => ({ ok: false }));
    }
    if (item.type === "svg" && item.src) {
      return fetch(item.src)
        .then((r) => r.text())
        .then((text) => navigator.clipboard.writeText(text))
        .then(() => ({ ok: true, kind: "svg" }))
        .catch(() =>
          navigator.clipboard.writeText(item.src).then(() => ({ ok: true, kind: "url" })).catch(() => ({ ok: false }))
        );
    }
    if (item.type === "lottie" || item.type === "video") {
      return navigator.clipboard.writeText(item.src).then(() => ({ ok: true, kind: "url" })).catch(() => ({ ok: false }));
    }

    const bitmapMimeRe = /^image\/(png|jpe?g|webp)$/;
    function viaCanvas() {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth || 800;
            canvas.height = img.naturalHeight || 600;
            canvas.getContext("2d").drawImage(img, 0, 0);
            canvas.toBlob((blob) => {
              if (!blob) return reject(new Error("canvas toBlob null"));
              try {
                const clipItem = new ClipboardItem({ "image/png": blob });
                navigator.clipboard.write([clipItem]).then(() => resolve({ ok: true, kind: "image" }), reject);
              } catch (_) {
                reject(new Error("ClipboardItem unsupported"));
              }
            }, "image/png");
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error("img load failed"));
        img.src = item.src;
      });
    }

    return fetch(item.src, { mode: "cors" })
      .then((res) => {
        if (!res.ok) throw new Error("fetch " + res.status);
        return res.blob();
      })
      .then((blob) => {
        if (bitmapMimeRe.test(blob.type)) {
          return navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]).then(() => ({ ok: true, kind: "image" }));
        }
        return viaCanvas();
      })
      .catch(() =>
        viaCanvas().catch(() =>
          navigator.clipboard.writeText(item.src).then(() => ({ ok: true, kind: "url" })).catch(() => ({ ok: false }))
        )
      );
  }

  function inlineUseTargets(svgEl) {
    const uses = svgEl.querySelectorAll ? svgEl.querySelectorAll("use") : [];
    if (!uses.length) return;
    let defs = svgEl.querySelector("defs");
    const seen = {};
    for (let i = 0; i < uses.length; i++) {
      const use = uses[i];
      const ref =
        use.getAttribute("href") ||
        (use.getAttributeNS ? use.getAttributeNS(XLINK_NS, "href") : "") ||
        use.getAttribute("xlink:href") ||
        "";
      if (!ref || ref.charAt(0) !== "#") continue;
      const id = ref.slice(1);
      if (seen[id]) continue;
      const target = document.getElementById(id);
      if (!target) continue;
      if (!defs) {
        defs = document.createElementNS(SVG_NS, "defs");
        svgEl.insertBefore(defs, svgEl.firstChild);
      }
      try {
        defs.appendChild(target.cloneNode(true));
        seen[id] = true;
      } catch (_) {}
    }
  }

  function serializeStyledSvg(svgEl) {
    let clone;
    try {
      clone = svgEl.cloneNode(true);
    } catch (_) {
      return null;
    }
    const srcNodes = [svgEl, ...svgEl.querySelectorAll("*")];
    const dstNodes = [clone, ...clone.querySelectorAll("*")];
    const len = Math.min(srcNodes.length, dstNodes.length);
    for (let i = 0; i < len; i++) {
      const dst = dstNodes[i];
      if (!dst || !dst.style || !dst.setAttribute) continue;
      let cs;
      try {
        cs = window.getComputedStyle(srcNodes[i]);
      } catch (_) {
        continue;
      }
      if (!cs) continue;
      for (let j = 0; j < SVG_STYLE_PROPS.length; j++) {
        const val = cs.getPropertyValue(SVG_STYLE_PROPS[j]);
        if (val) dst.style.setProperty(SVG_STYLE_PROPS[j], val);
      }
    }
    inlineUseTargets(clone);
    if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", SVG_NS);
    if (!clone.getAttribute("xmlns:xlink")) clone.setAttribute("xmlns:xlink", XLINK_NS);
    try {
      return new XMLSerializer().serializeToString(clone);
    } catch (_) {
      return null;
    }
  }

  function downloadAllImages(items, btn, statusHost) {
    const { t, nFmt, numFmt } = NS.state;
    if (!items || !items.length || window.__h2fBulkBusy) return;

    const sigOf = (item) => (item ? item.src || "inline:" + (item.svg || "").length : "");
    const batchSig = `${items.length}|${sigOf(items[0])}|${sigOf(items[items.length - 1])}`;
    const last = window.__h2fLastBulk;
    if (last && last.sig === batchSig && Date.now() - last.ts < 8000) return;

    window.__h2fBulkBusy = true;
    window.__h2fLastBulk = { sig: batchSig, ts: Date.now() };

    const totalCount = items.length;
    const hostSlug = (location.hostname || "page").replace(/[^a-z0-9.\-]/gi, "_");
    const zipItems = [];

    const categoryFor = (item) => {
      switch (item.type) {
        case "svg": return "SVGs";
        case "video": return "Videos";
        case "lottie": return "Lottie";
        case "image": return "Images";
        default: return "Other";
      }
    };

    items.forEach((item, idx) => {
      const path = `${categoryFor(item)}/${nameFor(item, idx)}`;
      if (item.inline && item.svg) {
        const markup = (item.element && serializeStyledSvg(item.element)) || item.svg;
        zipItems.push({ path, markup });
      } else if (item.src && !/^blob:/.test(item.src)) {
        zipItems.push({ path, url: item.src });
      }
    });

    if (!zipItems.length) {
      window.__h2fBulkBusy = false;
      return;
    }

    let labelEl = null;
    let countEl = null;
    let fillEl = null;

    if (btn) {
      btn.disabled = true;
      btn.style.opacity = "0.6";
    }

    if (statusHost) {
      statusHost.replaceChildren();
      const box = document.createElement("div");
      css(box, { padding: "2px 0 12px", display: "flex", flexDirection: "column", gap: "7px" });
      const row = document.createElement("div");
      css(row, { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" });

      labelEl = document.createElement("span");
      css(labelEl, { fontSize: "11px", fontWeight: "600", color: THEME.fg, fontFamily: THEME.font });
      labelEl.textContent = nFmt("zipPreparingAssets", totalCount, "Preparing {n} assets…", { n: totalCount });

      countEl = document.createElement("span");
      css(countEl, { fontSize: "11px", color: THEME.fgMuted, fontFamily: THEME.font, fontVariantNumeric: "tabular-nums" });
      countEl.textContent = `0 / ${totalCount}`;

      row.appendChild(labelEl);
      row.appendChild(countEl);

      const bar = document.createElement("div");
      css(bar, { height: "6px", borderRadius: "999px", background: "rgba(255,255,255,0.1)", overflow: "hidden" });
      fillEl = document.createElement("div");
      css(fillEl, { height: "100%", width: "0%", background: THEME.accent, borderRadius: "999px", transition: "width .2s ease" });
      bar.appendChild(fillEl);

      box.appendChild(row);
      box.appendChild(bar);
      statusHost.appendChild(box);
    }

    function finish() {
      window.__h2fBulkBusy = false;
      window.removeEventListener("message", onMsg, true);
      clearTimeout(timeoutId);
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = "";
      }
    }

    function showError(msg) {
      if (!statusHost) return;
      statusHost.replaceChildren();
      const errEl = document.createElement("div");
      css(errEl, { padding: "6px 0 12px", fontSize: "11px", color: THEME.fgMuted, fontFamily: THEME.font });
      errEl.textContent = msg;
      statusHost.appendChild(errEl);
      setTimeout(() => {
        if (errEl.parentNode) errEl.parentNode.removeChild(errEl);
      }, 5000);
    }

    function triggerDownload(blobUrl, payload) {
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = payload.filename || `images-${hostSlug}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    function showDone(payload, blobUrl) {
      if (btn) {
        const prevBg = btn.style.background;
        btn.style.background = "rgba(34,197,94,0.9)";
        setTimeout(() => { btn.style.background = prevBg; }, 700);
      }
      if (!statusHost) {
        triggerDownload(blobUrl, payload);
        return;
      }

      statusHost.replaceChildren();
      const wrap = document.createElement("div");
      css(wrap, { padding: "2px 0 12px", display: "flex", flexDirection: "column", gap: "8px" });

      const fmtSize = (b) =>
        !b || b < 1024 ? `${numFmt(b || 0)} B` : b < 1048576 ? `${numFmt(b / 1024, 0)} KB` : `${numFmt(b / 1048576, 1)} MB`;

      const info = document.createElement("div");
      css(info, { fontSize: "11px", color: THEME.fgMuted, fontFamily: THEME.font });
      info.textContent =
        nFmt("zipReadyFiles", payload.count, "✓ Ready — {n} files", { n: payload.count }) +
        " · " +
        fmtSize(payload.bytes) +
        (payload.failed ? "  ·  " + t("zipSkipped", "{n} skipped", { n: payload.failed }) : "");

      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      css(dlBtn, {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        width: "100%",
        height: "30px",
        padding: "0 12px",
        border: "none",
        borderRadius: "6px",
        cursor: "pointer",
        background: THEME.accent,
        color: "#fff",
        fontSize: "11.5px",
        fontWeight: "600",
        fontFamily: THEME.font,
      });

      const dlIcon = document.createElementNS(SVG_NS, "svg");
      dlIcon.setAttribute("viewBox", "0 0 24 24");
      dlIcon.setAttribute("fill", "none");
      dlIcon.setAttribute("stroke", "currentColor");
      dlIcon.setAttribute("stroke-width", "2");
      dlIcon.setAttribute("stroke-linecap", "round");
      dlIcon.setAttribute("stroke-linejoin", "round");
      css(dlIcon, { width: "13px", height: "13px", flexShrink: "0", pointerEvents: "none" });
      [
        { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
        { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
        { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } },
      ].forEach((spec) => {
        const node = document.createElementNS(SVG_NS, spec.tag);
        Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
        dlIcon.appendChild(node);
      });

      const dlText = document.createElement("span");
      dlText.textContent = t("zipDownload", "Download ZIP");
      dlBtn.appendChild(dlIcon);
      dlBtn.appendChild(dlText);
      dlBtn.addEventListener("mouseenter", () => { dlBtn.style.filter = "brightness(1.08)"; });
      dlBtn.addEventListener("mouseleave", () => { dlBtn.style.filter = ""; });
      dlBtn.addEventListener("click", () => {
        triggerDownload(blobUrl, payload);
        dlText.textContent = t("zipDownloaded", "Downloaded");
        setTimeout(() => {
          dlText.textContent = t("zipDownloadAgain", "Download ZIP again");
        }, 1400);
      });

      wrap.appendChild(info);
      wrap.appendChild(dlBtn);
      statusHost.appendChild(wrap);
    }

    function onMsg(ev) {
      if (ev.source !== window) return;
      const data = ev.data;
      if (!data || !data.__h2f) return;
      const payload = data.payload || {};

      if (data.__h2f === "h2f_zip_progress") {
        if (labelEl) labelEl.textContent = t("zipZipping", "Zipping assets…");
        if (countEl) countEl.textContent = `${payload.done} / ${payload.total}`;
        if (fillEl) fillEl.style.width = (payload.total ? Math.round((payload.done / payload.total) * 100) : 0) + "%";
      } else if (data.__h2f === "h2f_zip_error") {
        const msg =
          payload.code === "noImages"
            ? t("zipErrNoImages", "Couldn't fetch any images.")
            : payload.message || t("zipErrFailed", "Zip failed.");
        showError(msg);
        finish();
      } else if (data.__h2f === "h2f_zip_result") {
        if (labelEl) labelEl.textContent = t("zipBundling", "Bundling…");
        if (fillEl) fillEl.style.width = "100%";
        let blobUrl;
        try {
          const binStr = atob(payload.b64);
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
          blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
        } catch (_) {
          showError(t("zipErrCouldNotBuild", "Could not build the zip."));
          finish();
          return;
        }
        setTimeout(() => URL.revokeObjectURL(blobUrl), 300000);
        showDone(payload, blobUrl);
        finish();
      }
    }

    window.addEventListener("message", onMsg, true);
    const timeoutId = setTimeout(() => {
      showError(t("zipErrTimedOut", "Zip timed out — please try again."));
      finish();
    }, 180000);

    try {
      window.postMessage(
        { __h2f: "zip", payload: { host: hostSlug, sourceUrl: location.href, items: zipItems } },
        "*"
      );
    } catch (_) {
      showError(t("zipErrCouldNotStart", "Could not start the zip."));
      finish();
    }
  }

  /**
   * Runs a cross-frame scan via `inspect-scan.js` (`window.__h2fScan`) and
   * `window.__h2fGatherFrames`, falling back cleanly to top-frame-only scans.
   */
  function gatherScan(kind) {
    const scanApi = window.__h2fScan;
    if (!scanApi || typeof scanApi[kind] !== "function" || typeof window.__h2fGatherFrames !== "function") {
      if (kind === "colors") return Promise.resolve(scanPage());
      if (kind === "fonts") return Promise.resolve(scanPageFonts());
      if (kind === "images") return Promise.resolve(scanPageImages());
      return Promise.resolve(null);
    }
    const mainRes = scanApi[kind]();
    return window
      .__h2fGatherFrames(kind)
      .then((frameResults) =>
        kind === "fonts" ? scanApi.finalizeFonts(scanApi.merge.fonts(mainRes, frameResults)) : scanApi.merge[kind](mainRes, frameResults)
      )
      .catch(() => (kind === "fonts" ? scanApi.finalizeFonts(mainRes) : mainRes));
  }

  NS.scanners = {
    parseColor,
    colorToHex,
    rgbToOklab,
    colorToOklch,
    nearestTailwind,
    rgbToHslValues,
    formatColor,
    splitGradients,
    getGradientKind,
    scanPage,
    buildZip,
    buildAco,
    buildSketchPalette,
    buildFigmaJson,
    downloadZipBlob,
    exportColorsZip,
    firstFamily,
    hasDirectText,
    genericFromStack,
    scanPageFonts,
    wcagLuminance,
    contrastRatio,
    contrastRating,
    contrastScanDetailed,
    slugify,
    buildFontsCss,
    buildFontsMd,
    buildFontsReadme,
    nameFor,
    extFromSrc,
    isOurOverlay,
    classifyExt,
    forEachElementDeep,
    pickBestSrc,
    scanPageImages,
    downloadImage,
    copyImageItemToClipboard,
    inlineUseTargets,
    serializeStyledSvg,
    downloadAllImages,
    gatherScan,
    hatch,
  };
})();
