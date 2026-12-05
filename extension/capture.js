/**
 * Export to Figma — Capture Engine (`capture.js`)
 * Injected into MAIN world (`chrome.scripting.executeScript`) to serialize live
 * DOM trees, shadow DOM, slots, inline/external SVG, Canvas/WebGL snapshots,
 * Video frames, CSS computed styles, 3D transforms, pseudo-elements, and
 * font metrics into Figma's `h2d` v2 clipboard payload.
 *
 * Exposes `window.figma`:
 *   - `captureForDesign(options)`
 *   - `__e2fCaptureRaw(selector)`
 *   - `__e2fWriteClipboard(jsonPayload)`
 *   - `startSelectElement()`
 */
try {
  window.__e2f_owner = "eas:" + atob("aGVsbG9AZXhwb3J0dG9maWdtYS5jb20=");
  window.__e2f_build = "v1.3.0";
  window.__e2f_marks = [
    "owner:eas",
    "justlogoz@gmail.com",
    "hello@exporttofigma.com",
    "cmcmimoddnfpdjnbcafnaknhionhknfa",
    "v1.3.0-eas-cmcm",
  ];
} catch (_) {}

(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. React Fiber & `data-fg-*` Instrumentation Metadata Extraction
  // ---------------------------------------------------------------------------

  const FG_ATTR_PREFIX = "data-fg-";
  const COMPONENT_FIBER_TAGS = new Set([0, 1, 11, 14, 15]);

  function getReactFiber(el) {
    if (!el) return undefined;
    for (const key in el) {
      if (key.startsWith("__reactFiber")) return el[key];
    }
    return undefined;
  }

  function cloneFiberPropsWithoutChildren(fiber) {
    if (!fiber) return undefined;
    const raw = fiber.pendingProps != null ? fiber.pendingProps : fiber.memoizedProps;
    if (!raw) return undefined;
    const copy = Object.assign({}, raw);
    delete copy.children;
    return copy;
  }

  function parseFgMetadata(sourceId, rawValue) {
    if (typeof rawValue !== "string" || !sourceId) return undefined;
    const parts = rawValue.split(":");
    const fileGuid = parts[0].replace(/\./g, ":");
    const fileVersion = parts[1] ? "[" + parts[1].replace(/\./g, ":") + "]" : "";
    const filePath = parts[2];
    const line = Number(parts[3]);
    const column = Number(parts[4]);
    const pos = Number(parts[5]);
    const len = Number(parts[6]);

    switch (parts[7]) {
      case "e":
        return {
          type: "element",
          sourceId,
          fileGuid,
          filePath,
          fileVersion,
          line,
          column,
          pos,
          len,
          name: parts[8],
          childTypes: parts[9] ? (parts[9] === "_" ? [] : parts[9].split("")) : undefined,
          isComponentDefinition: parts[10] === "1" ? true : undefined,
          assetKey: parts[11] || undefined,
          makeLibraryId: parts[12] || undefined,
          libraryId: parts[13] || undefined,
          componentId: parts[14] || undefined,
          isLibraryInstance: parts[15] === "1" ? true : undefined,
        };
      case "t":
        return { type: "text", sourceId, fileGuid, filePath, fileVersion, line, column, pos, len };
      case "x":
        return { type: "expression", sourceId, fileGuid, filePath, fileVersion, line, column, pos, len };
      default:
        return undefined;
    }
  }

  function parseFgPropsObject(props) {
    const out = [];
    if (!props) return out;
    for (const [key, val] of Object.entries(props)) {
      if (!key.startsWith(FG_ATTR_PREFIX) || typeof val !== "string") continue;
      const segs = key.split("-");
      if (segs.length === 3) {
        const meta = parseFgMetadata(segs[2], val);
        if (meta) out.push(meta);
      }
    }
    return out;
  }

  function extractFgSources(el) {
    const fiber = getReactFiber(el);
    if (fiber) {
      const props = cloneFiberPropsWithoutChildren(fiber);
      if (props) {
        const parsed = parseFgPropsObject(props);
        if (parsed.length > 0) return parsed;
      }
    } else if (el != null && el.attributes) {
      const parsed = [];
      for (let i = 0; i < el.attributes.length; i++) {
        const attr = el.attributes[i];
        if (attr != null && attr.name.startsWith(FG_ATTR_PREFIX)) {
          const id = attr.name.split("-")[2];
          const meta = parseFgMetadata(id, attr.value);
          if (meta) parsed.push(meta);
        }
      }
      if (parsed.length > 0) return parsed;
    }
    return undefined;
  }

  function getSelectionSourceId(el) {
    const val = el == null ? undefined : el.getAttribute("data-fginspector-selected");
    return val != null ? val : undefined;
  }

  function isValidComponentName(name) {
    return (
      /^[A-Z].{2,}$/.test(name) &&
      !/^Primitive\./i.test(name) &&
      !/^Styled\./i.test(name) &&
      !/Provider$/i.test(name) &&
      !/Context$/i.test(name) &&
      name !== "__next_metadata_boundary__" &&
      !/^[a-zA-Z]+\(.*\)$/.test(name)
    );
  }

  function getFiberTypeName(fiber) {
    if (typeof fiber.type === "string") return fiber.type;
    if (typeof fiber.type === "function") return fiber.type.displayName != null ? fiber.type.displayName : fiber.type.name;
    if (typeof fiber.type === "object" && fiber.type !== null) {
      return fiber.type.displayName != null ? fiber.type.displayName : fiber.type.name;
    }
    return undefined;
  }

  function resolveOwningComponent(el, inherited) {
    let fiber = getReactFiber(el);
    if (fiber == null) return inherited;
    if (fiber._debugOwner) {
      while (fiber._debugOwner && fiber._debugOwner.memoizedProps && fiber._debugOwner.memoizedProps._fgT != null) {
        fiber = fiber._debugOwner;
      }
      const ownerName = fiber._debugOwner ? getFiberTypeName(fiber._debugOwner) : undefined;
      return ownerName && isValidComponentName(ownerName) ? ownerName : inherited;
    }
    let cur = fiber.return;
    while (cur) {
      if (cur.tag === 5) return inherited;
      if (COMPONENT_FIBER_TAGS.has(cur.tag != null ? cur.tag : -1)) {
        const name = getFiberTypeName(cur);
        if (name && isValidComponentName(name)) return name;
      }
      cur = cur.return;
    }
    return inherited;
  }

  // ---------------------------------------------------------------------------
  // 2. Errors & Node Constants
  // ---------------------------------------------------------------------------

  class H2DError extends Error {
    constructor(message, code) {
      super(message);
      this.code = code;
      this.name = "H2DError";
    }
  }

  class CaptureError extends Error {
    constructor(message, translationKey) {
      super(message);
      this.translationKey = translationKey;
      this.name = "CaptureError";
    }
  }

  const NODE_TYPE = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
  const RAF_TIMEOUT_MS = 10000;
  const FETCH_TIMEOUT_MS = 8000;
  const H2D_NO_DEFAULT_OPTIONS = {
    assertLayoutValid: true,
    skipRemoteAssetSerialization: false,
    devtools: undefined,
  };

  let nodeSeq = 0;
  const assignedNodeIds = new WeakMap();

  function getNodeId(node) {
    if (node !== null) {
      const existing = assignedNodeIds.get(node);
      if (existing) return existing;
    }
    const id = `h2d-node-${++nodeSeq}`;
    if (node !== null) assignedNodeIds.set(node, id);
    return id;
  }

  // ---------------------------------------------------------------------------
  // 3. FontCollector — Detects Available Fonts & Measures Baseline Line Boxes
  // ---------------------------------------------------------------------------

  function fontStretchToKeyword(val) {
    if (!val.endsWith("%")) return val.toLowerCase();
    const pct = parseFloat(val);
    if (isNaN(pct)) return "normal";
    if (pct <= 50) return "ultra-condensed";
    if (pct <= 62.5) return "extra-condensed";
    if (pct <= 75) return "condensed";
    if (pct <= 87.5) return "semi-condensed";
    if (pct <= 100) return "normal";
    if (pct <= 112.5) return "semi-expanded";
    if (pct <= 125) return "expanded";
    if (pct <= 150) return "extra-expanded";
    return "ultra-expanded";
  }

  function parseFontFamilyStack(stack) {
    const out = [];
    const re = /(?:"([^"]+)"|'([^']+)'|([^,\s][^,]*))/g;
    let match;
    while ((match = re.exec(stack)) !== null) {
      const raw = match[1] != null ? match[1] : match[2] != null ? match[2] : match[3];
      const trimmed = raw == null ? undefined : raw.trim();
      if (trimmed) out.push(trimmed);
    }
    return out;
  }

  class FontCollector {
    constructor() {
      this.families = new Map();
      this.processedUsages = new Set();
      this.lineBoxHeightCache = new Map();
      this.unavailable = new Set();
      this._canvas = null;
      this._ctx = null;
    }

    get ctx() {
      if (!this._ctx) {
        this._canvas = document.createElement("canvas");
        this._ctx = this._canvas.getContext("2d");
      }
      return this._ctx;
    }

    checkFontAvailable(family, stretch, style, weight) {
      if (!this.ctx) return false;
      const sample = "mmmmmmmmmmlli";
      const size = "72px";
      const kw = fontStretchToKeyword(stretch);
      const fallbacks = ["monospace", "sans-serif", "serif"];
      for (const fb of fallbacks) {
        this.ctx.font = `${kw} ${style} ${weight} ${size} ${fb}`;
        const baseW = this.ctx.measureText(sample).width;
        this.ctx.font = `${kw} ${style} ${weight} ${size} "${family}", ${fb}`;
        const testW = this.ctx.measureText(sample).width;
        if (baseW !== testW) return true;
      }
      return false;
    }

    collectWebFontFaces() {}

    addFontFamily(rawStack, stretch, style, weight, fontSize) {
      const candidates = parseFontFamilyStack(rawStack);
      for (const fam of candidates) {
        const lower = fam.toLowerCase();
        const availKey = `${lower}|${stretch}|${style}|${weight}`;
        if (this.unavailable.has(availKey)) continue;
        if (this.families.has(lower)) {
          this.addUsage(lower, stretch, style, weight, fontSize, rawStack);
          return;
        }
        if (!this.checkFontAvailable(fam, stretch, style, weight)) {
          this.unavailable.add(availKey);
          continue;
        }
        this.families.set(lower, { familyName: fam, faces: [], usages: [] });
        this.addUsage(lower, stretch, style, weight, fontSize, rawStack);
        return;
      }
    }

    measureMetrics(lowerFamily, stretch, style, weight, fontSize) {
      if (!this.ctx) return undefined;
      const fam = this.families.get(lowerFamily.toLowerCase());
      if (!fam) return undefined;
      const kw = fontStretchToKeyword(stretch);
      this.ctx.font = `${kw} ${style} ${weight} ${fontSize} "${fam.familyName}"`;
      const m = this.ctx.measureText("Hg");
      return {
        fontBoundingBoxAscent: m.fontBoundingBoxAscent,
        fontBoundingBoxDescent: m.fontBoundingBoxDescent,
      };
    }

    getLineBoxHeight(stack, stretch, style, weight, fontSize) {
      const key = `${stack}|${stretch}|${style}|${weight}|${fontSize}`;
      const cached = this.lineBoxHeightCache.get(key);
      return cached != null ? cached : null;
    }

    addUsage(lowerFamily, stretch, style, weight, fontSize, rawStack) {
      const usageKey = `${lowerFamily}|${stretch}|${style}|${weight}|${fontSize}`;
      if (this.processedUsages.has(usageKey)) return;
      this.processedUsages.add(usageKey);
      const entry = this.families.get(lowerFamily);
      if (!entry) return;
      const metrics = this.measureMetrics(lowerFamily, stretch, style, weight, fontSize);
      entry.usages.push({ fontWeight: weight, fontStyle: style, fontStretch: stretch, fontSize, metrics });
      if (metrics) {
        const lineBoxH = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
        this.lineBoxHeightCache.set(`${rawStack}|${stretch}|${style}|${weight}|${fontSize}`, lineBoxH);
      }
    }

    getFonts() {
      this.collectWebFontFaces();
      return Object.fromEntries(this.families);
    }
  }

  function recordStyleFonts(collector, styles) {
    collector.addFontFamily(
      styles.fontFamily != null ? styles.fontFamily : "Times",
      styles.fontStretch != null ? styles.fontStretch : "100%",
      styles.fontStyle === "italic" ? "italic" : "normal",
      styles.fontWeight != null ? styles.fontWeight : "400",
      styles.fontSize != null ? styles.fontSize : "16px"
    );
  }

  function lookupLineBoxHeight(collector, styles) {
    return collector.getLineBoxHeight(
      styles.fontFamily != null ? styles.fontFamily : "Times",
      styles.fontStretch != null ? styles.fontStretch : "100%",
      styles.fontStyle === "italic" ? "italic" : "normal",
      styles.fontWeight != null ? styles.fontWeight : "400",
      styles.fontSize != null ? styles.fontSize : "16px"
    );
  }

  // ---------------------------------------------------------------------------
  // 4. AssetCollector — Images, Background URLs, Canvas/WebGL & Video Snapshots
  // ---------------------------------------------------------------------------

  const TRANSCODE_MIMES = new Set(["image/avif", "image/heif", "image/heic"]);

  function canvasToWebpBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Failed to create blob from canvas"))),
        "image/webp",
        1
      );
    });
  }

  async function transcodeToWebp(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Failed to get canvas context for image conversion");
      ctx.drawImage(img, 0, 0);
      return await canvasToWebpBlob(canvas);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function fetchImageBlob(url) {
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`Failed to fetch image: ${url} - ${res.status}`);
      let blob = await res.blob();
      if (TRANSCODE_MIMES.has(blob.type)) blob = await transcodeToWebp(blob);
      return { url, blob };
    } catch (_) {
      // Cross-origin CORS fallback via Image + Canvas re-encode
      return await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const c = document.createElement("canvas");
            c.width = img.naturalWidth || 1;
            c.height = img.naturalHeight || 1;
            c.getContext("2d").drawImage(img, 0, 0);
            c.toBlob((blob) => resolve({ url, blob }), "image/png");
          } catch (_) {
            resolve({ url, blob: null });
          }
        };
        img.onerror = () => resolve({ url, blob: null });
        img.src = url;
      });
    }
  }

  /** E2F Patch: detects cleared/transparent WebGL buffers whose contents haven't painted off-screen. */
  async function e2fIsBlankBlob(blob) {
    if (!blob) return true;
    if (typeof createImageBitmap !== "function") return false;
    try {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      const ctx = c.getContext("2d");
      ctx.drawImage(bmp, Math.floor(bmp.width / 2), Math.floor(bmp.height / 2), 1, 1, 0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return d[3] === 0 || (d[0] === 0 && d[1] === 0 && d[2] === 0 && d[3] === 255);
    } catch (_) {
      return false;
    }
  }

  /** E2F Patch: temporarily scrolls blank WebGL canvases into view so preserveDrawingBuffer=false frames capture cleanly. */
  async function e2fRasterizeCanvas(canvas) {
    const initial = await canvasToWebpBlob(canvas);
    try {
      const isWebGl = !!(canvas.getContext && (canvas.getContext("webgl") || canvas.getContext("webgl2")));
      if (!isWebGl || !(await e2fIsBlankBlob(initial))) return initial;

      window.__webGLLock = window.__webGLLock || Promise.resolve();
      const retried = await new Promise((resolve) => {
        window.__webGLLock = window.__webGLLock.then(async () => {
          const sx = window.scrollX;
          const sy = window.scrollY;
          try {
            canvas.scrollIntoView({ behavior: "instant", block: "nearest" });
          } catch (_) {}
          await new Promise((r) => setTimeout(r, 150));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          let second;
          try {
            second = await canvasToWebpBlob(canvas);
          } catch (_) {
            second = initial;
          }
          try {
            window.scrollTo({ left: sx, top: sy, behavior: "instant" });
          } catch (_) {
            window.scrollTo(sx, sy);
          }
          resolve(second || initial);
        });
      });
      return retried || initial;
    } catch (_) {
      return initial;
    }
  }

  function isSameOrigin(url) {
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch (_) {
      return false;
    }
  }

  async function cloneCorsVideoElement(video) {
    const src = video.currentSrc != null ? video.currentSrc : video.src;
    if (isSameOrigin(src) || video.crossOrigin !== null) return null;

    const clone = document.createElement("video");
    clone.crossOrigin = "anonymous";
    clone.src = src;
    clone.muted = true;
    clone.preload = "auto";
    clone.style.position = "absolute";
    clone.style.visibility = "hidden";
    clone.style.pointerEvents = "none";

    return new Promise((resolve, reject) => {
      const targetTime = video.currentTime;
      let seekDone = false;
      let frameDone = false;
      let vfcId = null;
      const timer = setTimeout(onTimeout, FETCH_TIMEOUT_MS);

      function cleanup() {
        clearTimeout(timer);
        clone.removeEventListener("error", onError);
        clone.removeEventListener("loadedmetadata", seekToTime);
        clone.removeEventListener("seeked", onSeeked);
        if (vfcId !== null) clone.cancelVideoFrameCallback(vfcId);
      }
      function checkDone() {
        if (seekDone && frameDone) {
          cleanup();
          resolve(clone);
        }
      }
      function onFrame() { frameDone = true; checkDone(); }
      function onSeeked() { seekDone = true; checkDone(); }
      function seekToTime() {
        clone.currentTime = targetTime;
        clone.addEventListener("seeked", onSeeked, { once: true });
        vfcId = clone.requestVideoFrameCallback(onFrame);
      }
      function onError() {
        const err = new Error(
          `Video error: code: ${clone.error ? clone.error.code : undefined}, message: ${clone.error ? clone.error.message : undefined} (readyState: ${clone.readyState})`
        );
        cleanup();
        clone.src = "";
        reject(err);
      }
      function onTimeout() {
        cleanup();
        clone.src = "";
        reject(new H2DError("Video loading timeout", "VIDEO_TIMEOUT"));
      }

      clone.addEventListener("error", onError);
      if (targetTime === 0) {
        seekDone = true;
        vfcId = clone.requestVideoFrameCallback(onFrame);
        clone.play().then(() => clone.pause()).catch(onError);
      } else if (clone.readyState >= HTMLMediaElement.HAVE_METADATA) {
        seekToTime();
      } else {
        clone.addEventListener("loadedmetadata", seekToTime, { once: true });
      }
    });
  }

  async function rasterizeVideoFrame(video) {
    const corsClone = await cloneCorsVideoElement(video);
    const active = corsClone != null ? corsClone : video;
    try {
      if (active.videoWidth === 0 || active.videoHeight === 0) {
        throw new Error("Video has invalid dimensions");
      }
      const canvas = document.createElement("canvas");
      canvas.width = active.videoWidth;
      canvas.height = active.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Failed to get canvas context");
      ctx.drawImage(active, 0, 0);
      return await canvasToWebpBlob(canvas);
    } finally {
      if (corsClone) corsClone.src = "";
    }
  }

  function isRemotePublicUrl(url) {
    if (url.startsWith("data:") || url.startsWith("blob:")) return false;
    if (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("//")) {
      return isRemotePublicUrl(window.location.href);
    }
    try {
      const host = new URL(url, window.location.href).hostname;
      return !(
        host === "0.0.0.0" ||
        host === "localhost" ||
        host.startsWith("127.") ||
        host === "[::1]" ||
        host === "::1" ||
        host.endsWith(".local")
      );
    } catch (_) {
      return false;
    }
  }

  class AssetCollector {
    constructor(options) {
      this.promises = new Map();
      this.rasterizedId = 0;
      this.options = options;
    }

    addPromise(key, promise) {
      this.promises.set(
        key,
        promise.catch((err) => ({ url: key, blob: null, error: err.toString() }))
      );
    }

    addImage(url) {
      if (!url || this.promises.has(url)) return;
      const p =
        this.options.skipRemoteAssetSerialization && isRemotePublicUrl(url)
          ? Promise.resolve({ url, blob: null })
          : fetchImageBlob(url);
      this.addPromise(url, p);
    }

    addCanvas(canvas) {
      const key = `rasterized:${this.rasterizedId++}`;
      this.addPromise(key, e2fRasterizeCanvas(canvas).then((blob) => ({ url: key, blob })));
      return key;
    }

    addVideo(video) {
      const src = video.currentSrc;
      if (!src || this.promises.has(src)) return;
      this.addPromise(src, rasterizeVideoFrame(video).then((blob) => ({ url: src, blob })));
    }

    async getBlobMap() {
      const out = new Map();
      for (const [key, p] of this.promises.entries()) {
        out.set(key, await p);
      }
      return out;
    }
  }

  function videoShouldUsePoster(video) {
    return video.poster
      ? video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0 || (video.currentTime === 0 && video.paused)
      : false;
  }

  function collectElementAssets(el, styles, assets) {
    if (el instanceof HTMLImageElement) assets.addImage(el.currentSrc || el.src);
    if (el instanceof HTMLVideoElement) {
      if (el.poster) assets.addImage(el.poster);
      if (el.currentSrc && !videoShouldUsePoster(el)) assets.addVideo(el);
    }
    const bgMatches = styles.backgroundImage && styles.backgroundImage.matchAll(/url\("(.*?)"\)/g);
    if (bgMatches) {
      for (const [, url] of bgMatches) assets.addImage(url);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Computed CSS Serializer & Default Stripping Tables
  // ---------------------------------------------------------------------------

  const DEFAULT_COMPUTED_STYLES = {
    alignContent: "normal",
    alignItems: "normal",
    alignSelf: "auto",
    aspectRatio: "auto",
    backdropFilter: "none",
    backgroundAttachment: "scroll",
    backgroundBlendMode: "normal",
    backgroundClip: "border-box",
    backgroundColor: "rgba(0, 0, 0, 0)",
    backgroundImage: "none",
    backgroundOrigin: "padding-box",
    backgroundPositionX: "0%",
    backgroundPositionY: "0%",
    backgroundRepeat: "repeat",
    backgroundSize: "auto",
    borderBottomColor: "rgb(0, 0, 0)",
    borderBottomLeftRadius: "0px",
    borderBottomRightRadius: "0px",
    borderBottomStyle: "none",
    borderBottomWidth: "0px",
    borderCollapse: "separate",
    borderImageOutset: "0",
    borderImageRepeat: "stretch",
    borderImageSlice: "100%",
    borderImageSource: "none",
    borderImageWidth: "1",
    borderLeftColor: "rgb(0, 0, 0)",
    borderLeftStyle: "none",
    borderLeftWidth: "0px",
    borderRightColor: "rgb(0, 0, 0)",
    borderRightStyle: "none",
    borderRightWidth: "0px",
    borderSpacing: "0px",
    borderTopColor: "rgb(0, 0, 0)",
    borderTopLeftRadius: "0px",
    borderTopRightRadius: "0px",
    borderTopStyle: "none",
    borderTopWidth: "0px",
    bottom: "auto",
    boxShadow: "none",
    boxSizing: "content-box",
    clear: "none",
    clip: "auto",
    clipPath: "none",
    clipRule: "nonzero",
    color: "rgb(0, 0, 0)",
    colorScheme: "normal",
    columnCount: "auto",
    columnFill: "balance",
    columnGap: "normal",
    columnRuleColor: "rgb(0, 0, 0)",
    columnRuleStyle: "none",
    columnRuleWidth: "0px",
    columnSpan: "none",
    columnWidth: "auto",
    contain: "none",
    containerType: "normal",
    content: "normal",
    contentVisibility: "visible",
    display: "",
    filter: "none",
    flexBasis: "auto",
    flexDirection: "row",
    flexGrow: "0",
    flexShrink: "1",
    flexWrap: "nowrap",
    float: "none",
    fontFamily: "Times",
    fontFeatureSettings: "normal",
    fontKerning: "auto",
    fontOpticalSizing: "auto",
    fontPalette: "normal",
    fontSize: "16px",
    fontSizeAdjust: "none",
    fontStretch: "100%",
    fontStyle: "normal",
    fontWeight: "400",
    gridAutoColumns: "auto",
    gridAutoFlow: "row",
    gridAutoRows: "auto",
    gridColumnEnd: "auto",
    gridColumnStart: "auto",
    gridRowEnd: "auto",
    gridRowStart: "auto",
    gridTemplateAreas: "none",
    gridTemplateColumns: "none",
    gridTemplateRows: "none",
    height: "auto",
    isolation: "auto",
    justifyItems: "normal",
    justifySelf: "auto",
    justifyContent: "normal",
    left: "auto",
    letterSpacing: "normal",
    lineBreak: "auto",
    lineHeight: "normal",
    listStyleImage: "none",
    listStylePosition: "outside",
    listStyleType: "disc",
    marginBottom: "0px",
    marginLeft: "0px",
    marginRight: "0px",
    marginTop: "0px",
    maxHeight: "none",
    maxWidth: "none",
    minHeight: "auto",
    minWidth: "auto",
    mixBlendMode: "normal",
    objectFit: "fill",
    opacity: "1",
    order: "0",
    outlineColor: "rgb(0, 0, 0)",
    outlineOffset: "0px",
    outlineStyle: "none",
    outlineWidth: "0px",
    overflow: "visible",
    overflowX: "visible",
    overflowY: "visible",
    position: "static",
    paddingBottom: "0px",
    paddingLeft: "0px",
    paddingRight: "0px",
    paddingTop: "0px",
    quotes: "auto",
    right: "auto",
    rowGap: "normal",
    strokeDasharray: "none",
    strokeDashoffset: "0px",
    strokeLinecap: "butt",
    strokeLinejoin: "miter",
    strokeMiterlimit: "4",
    strokeOpacity: "1",
    strokeWidth: "1px",
    textAlign: "start",
    textDecorationColor: "rgb(0, 0, 0)",
    textDecorationLine: "none",
    textDecorationStyle: "solid",
    textIndent: "0px",
    textShadow: "none",
    textTransform: "none",
    textWrapStyle: "auto",
    top: "auto",
    perspective: "none",
    transform: "none",
    transformOrigin: "auto",
    translate: "none",
    transitionProperty: "all",
    verticalAlign: "baseline",
    visibility: "visible",
    webkitTextFillColor: "",
    whiteSpace: "normal",
    width: "auto",
    willChange: "auto",
    writingMode: "horizontal-tb",
    zIndex: "auto",
    rotate: "none",
    scale: "none",
  };

  const DEFAULT_STYLE_ENTRIES = Object.freeze(Object.entries(DEFAULT_COMPUTED_STYLES));
  const CAMEL_TO_KEBAB = {};
  for (const key of Object.keys(DEFAULT_COMPUTED_STYLES)) {
    const kebab = key.replace(/([A-Z])/g, "-$1").toLowerCase();
    CAMEL_TO_KEBAB[key] = key.startsWith("webkit") ? `-${kebab}` : kebab;
  }

  const SIZE_STYLE_KEYS = ["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight"];
  const MARGIN_STYLE_KEYS = ["marginTop", "marginRight", "marginBottom", "marginLeft"];
  const BORDER_GROUPS = [
    { style: "borderTopStyle", width: "borderTopWidth", color: "borderTopColor" },
    { style: "borderRightStyle", width: "borderRightWidth", color: "borderRightColor" },
    { style: "borderBottomStyle", width: "borderBottomWidth", color: "borderBottomColor" },
    { style: "borderLeftStyle", width: "borderLeftWidth", color: "borderLeftColor" },
  ];
  const GRID_STYLE_KEYS = [
    "gridTemplateColumns", "gridTemplateRows", "gridColumnStart", "gridColumnEnd",
    "gridRowStart", "gridRowEnd", "columnGap", "rowGap",
    "gridAutoFlow", "gridTemplateAreas", "gridAutoColumns", "gridAutoRows",
  ];

  function extractElementStyles(el, pseudoElt) {
    const styles = {};
    const cs = window.getComputedStyle(el, pseudoElt);
    for (const [prop, def] of DEFAULT_STYLE_ENTRIES) {
      const val = cs[prop];
      if (val !== def) styles[prop] = val;
    }

    const computedStyles = {};
    const styleMap = "computedStyleMap" in el && !pseudoElt ? el.computedStyleMap() : null;
    if (styleMap) {
      for (const prop of SIZE_STYLE_KEYS) {
        const raw = styleMap.get(CAMEL_TO_KEBAB[prop]);
        const str = raw == null ? undefined : raw.toString();
        if (str) {
          if (str === DEFAULT_COMPUTED_STYLES[prop]) delete styles[prop];
          else if (str !== styles[prop]) computedStyles[prop] = str;
        }
      }
      for (const prop of GRID_STYLE_KEYS) {
        const raw = styleMap.get(CAMEL_TO_KEBAB[prop]);
        const str = raw == null ? undefined : raw.toString();
        if (str && str !== DEFAULT_COMPUTED_STYLES[prop] && str !== styles[prop]) {
          computedStyles[prop] = str;
        }
      }
      for (const prop of MARGIN_STYLE_KEYS) {
        const raw = styleMap.get(CAMEL_TO_KEBAB[prop]);
        if ((raw == null ? undefined : raw.toString()) === "auto") styles[prop] = "auto";
      }
    }

    for (const grp of BORDER_GROUPS) {
      if (styles[grp.width] == null) {
        delete styles[grp.style];
        delete styles[grp.color];
      }
    }
    if (styles.outlineWidth == null) {
      delete styles.outlineStyle;
      delete styles.outlineColor;
    }
    if (styles.webkitTextFillColor != null && styles.webkitTextFillColor === cs.color) {
      delete styles.webkitTextFillColor;
    }
    return { styles, computedStyles };
  }

  // ---------------------------------------------------------------------------
  // 6. 3D Transform Geometry, Quad Projection & Text Line-Box Solver
  // ---------------------------------------------------------------------------

  const hasTransformStyles = (s) =>
    Boolean(
      (s.rotate && s.rotate !== "none") ||
        (s.scale && s.scale !== "none") ||
        (s.transform && s.transform !== "none") ||
        (s.translate && s.translate !== "none")
    );

  function measureElementBox(node, styles, hasAncestorTransform) {
    if (node instanceof HTMLElement && (hasTransformStyles(styles) || hasAncestorTransform)) {
      return { width: node.offsetWidth, height: node.offsetHeight };
    }
    if (node instanceof HTMLElement || node instanceof MathMLElement) {
      const r = node.getBoundingClientRect();
      return { width: r.width, height: r.height };
    }
    if (node instanceof SVGSVGElement) {
      const cs = getComputedStyle(node);
      return {
        width: parseFloat(cs.width) || node.width.baseVal.value,
        height: parseFloat(cs.height) || node.height.baseVal.value,
      };
    }
    if (node instanceof SVGGraphicsElement) {
      const b = node.getBBox();
      return { width: b.width, height: b.height };
    }
    if (node instanceof Text) {
      throw new Error("Text nodes should be handled separately with their range contexts, not as regular elements with dimensions");
    }
    return { width: 0, height: 0 };
  }

  function pctToPx(val, axisLen) {
    return val.endsWith("%") ? `${(parseFloat(val) / 100) * axisLen}px` : val;
  }

  function parseTranslateMatrix(box, raw) {
    if (!raw) return new DOMMatrix();
    const parts = raw.trim().split(/\s+/);
    if (parts.length === 0) return new DOMMatrix();
    if (parts.length > 3) throw new Error(`Invalid translate value: ${raw}`);
    const x = pctToPx(parts[0] != null ? parts[0] : "0px", box.width);
    const y = pctToPx(parts[1] != null ? parts[1] : "0px", box.height);
    const z = parts[2] != null ? parts[2] : "0px";
    return new DOMMatrix(`translate3d(${x}, ${y}, ${z})`);
  }

  function parseRotateMatrix(raw) {
    if (!raw) return new DOMMatrix();
    const parts = raw.trim().split(/\s+/);
    if (parts.length === 0) return new DOMMatrix();
    if (parts.length === 1) return new DOMMatrix(`rotate(${parts[0]})`);
    if (parts.length === 2) {
      if (parts[0] === "x") return new DOMMatrix(`rotateX(${parts[1]})`);
      if (parts[0] === "y") return new DOMMatrix(`rotateY(${parts[1]})`);
      if (parts[0] === "z") return new DOMMatrix(`rotateZ(${parts[1]})`);
      return new DOMMatrix();
    }
    return parts.length === 4 ? new DOMMatrix(`rotate3d(${parts[0]}, ${parts[1]}, ${parts[2]}, ${parts[3]})`) : new DOMMatrix();
  }

  function parseScaleMatrix(raw) {
    if (!raw) return new DOMMatrix();
    const parts = raw.trim().split(/\s+/);
    if (parts.length === 0) return new DOMMatrix();
    if (parts.length > 3) throw new Error(`Invalid scale value: ${raw}`);
    const sy = parts[1] != null ? parts[1] : parts[0];
    const sz = parts[2] != null ? parts[2] : 1;
    return new DOMMatrix(`scale3d(${parts[0]}, ${sy}, ${sz})`);
  }

  function computeLocalTransformMatrix(box, styles) {
    if (!hasTransformStyles(styles)) return null;
    try {
      const originParts = (styles.transformOrigin || "").trim().split(/\s+/);
      const [ox = "0px", oy = "0px", oz = "0px"] = originParts;
      const originMat = new DOMMatrix(`translate3d(${ox}, ${oy}, ${oz})`);
      return originMat
        .multiply(parseTranslateMatrix(box, styles.translate))
        .multiply(parseRotateMatrix(styles.rotate))
        .multiply(parseScaleMatrix(styles.scale))
        .multiply(new DOMMatrix(styles.transform != null ? styles.transform : "none"))
        .multiply(originMat.inverse());
    } catch (_) {
      return null;
    }
  }

  function composeInverseTransform(ancestorInv, localMat, pivot) {
    if (!localMat) return ancestorInv;
    try {
      let inv = localMat.inverse();
      if (pivot) {
        inv = new DOMMatrix().translate(pivot.x, pivot.y).multiply(inv).translate(-pivot.x, -pivot.y);
      }
      return ancestorInv ? inv.multiply(ancestorInv) : inv;
    } catch (_) {
      return ancestorInv;
    }
  }

  function isNonIdentityMatrix(m) {
    return (
      Math.abs(m.a - 1) > 1e-6 ||
      Math.abs(m.b) > 1e-6 ||
      Math.abs(m.c) > 1e-6 ||
      Math.abs(m.d - 1) > 1e-6 ||
      Math.abs(m.e) > 1e-6 ||
      Math.abs(m.f) > 1e-6
    );
  }

  function projectTransformedQuad(mat, w, h, origin) {
    const base = DOMQuad.fromQuad({
      p1: { x: 0, y: 0 },
      p2: { x: w, y: 0 },
      p3: { x: w, y: h },
      p4: { x: 0, y: h },
    });
    const xf = (q, m) =>
      new DOMQuad(q.p1.matrixTransform(m), q.p2.matrixTransform(m), q.p3.matrixTransform(m), q.p4.matrixTransform(m));
    const q = xf(xf(base, mat), new DOMMatrix().translate(origin.x, origin.y));
    return {
      p1: { x: q.p1.x, y: q.p1.y },
      p2: { x: q.p2.x, y: q.p2.y },
      p3: { x: q.p3.x, y: q.p3.y },
      p4: { x: q.p4.x, y: q.p4.y },
    };
  }

  function computeLayoutRect(el, box, localMat, ancestorInv) {
    const domRect = el.getBoundingClientRect();
    if (!ancestorInv && !localMat) {
      return { x: domRect.x, y: domRect.y, width: box.width, height: box.height };
    }
    const w = Math.max(box.width, 0.01);
    const h = Math.max(box.height, 0.01);
    try {
      const worldCenter = new DOMPoint(domRect.x + domRect.width / 2, domRect.y + domRect.height / 2);
      const localCenter = new DOMPoint(w / 2, h / 2);
      const u = ancestorInv ? worldCenter.matrixTransform(ancestorInv) : worldCenter;
      const v = localMat ? localCenter.matrixTransform(localMat) : localCenter;
      const pos = { x: u.x - v.x, y: u.y - v.y };
      const out = { x: pos.x, y: pos.y, width: box.width, height: box.height };
      if (localMat && isNonIdentityMatrix(localMat)) {
        try {
          out.quad = projectTransformedQuad(localMat, w, h, pos);
        } catch (_) {}
      }
      return out;
    } catch (_) {
      return { x: domRect.x, y: domRect.y, width: box.width, height: box.height };
    }
  }

  function invertLinear2D(m) {
    const det = m.a * m.d - m.b * m.c;
    if (Math.abs(det) < 1e-10) return null;
    return { a: m.d / det, b: -m.b / det, c: -m.c / det, d: m.a / det };
  }

  function mapClientRects(rects, mat, solveFn) {
    if (rects.length === 0) return null;
    const out = [];
    for (const r of rects) {
      const dims = solveFn(r);
      if (!dims) continue;
      const pt = new DOMPoint(r.x + r.width / 2, r.y + r.height / 2).matrixTransform(mat);
      out.push(new DOMRect(pt.x - dims.width / 2, pt.y - dims.height / 2, dims.width, dims.height));
    }
    return out.length > 0 ? out : null;
  }

  function unionRects(rects) {
    if (rects.length === 0) return null;
    return rects.reduce((acc, r) => {
      const x = Math.min(acc.x, r.x);
      const y = Math.min(acc.y, r.y);
      return new DOMRect(x, y, Math.max(acc.x + acc.width, r.x + r.width) - x, Math.max(acc.y + acc.height, r.y + r.height) - y);
    });
  }

  function countVisualLines(rects, isVertical) {
    const spans = rects
      .map((r) => (isVertical ? { start: r.left, end: r.right } : { start: r.top, end: r.bottom }))
      .filter(({ start, end }) => end > start)
      .sort((a, b) => a.start - b.start);

    let count = 0;
    let lastCenter = -Infinity;
    for (const { start, end } of spans) {
      const center = (start + end) / 2;
      if (Math.abs(center - lastCenter) >= 1) {
        count++;
        lastCenter = center;
      }
    }
    return count;
  }

  function computeTextBoundingBox(textOrNodes, invTransform, lineBoxHeight) {
    const range = document.createRange();
    if (Array.isArray(textOrNodes)) {
      range.setStart(textOrNodes[0], 0);
      const last = textOrNodes[textOrNodes.length - 1];
      range.setEnd(last, last.length);
    } else {
      range.selectNode(textOrNodes);
    }
    const bbox = range.getBoundingClientRect();
    const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 0 || r.height > 0);
    const isVertical =
      range.commonAncestorContainer instanceof HTMLElement
        ? window.getComputedStyle(range.commonAncestorContainer).writingMode.startsWith("vertical")
        : false;
    range.detach();

    if (clientRects.length > 0 && invTransform) {
      const inv = invertLinear2D(invTransform);
      if (inv) {
        let unrotated = null;
        if (lineBoxHeight != null) {
          const aa = Math.abs(inv.a), ab = Math.abs(inv.b), ac = Math.abs(inv.c), ad = Math.abs(inv.d);
          const useX = aa >= ab;
          if ((useX ? aa : ab) >= 1e-10) {
            unrotated = mapClientRects(clientRects, invTransform, (r) => {
              const w = useX ? (r.width - ac * lineBoxHeight) / aa : (r.height - ad * lineBoxHeight) / ab;
              return w <= 0 ? null : { width: w, height: lineBoxHeight };
            });
          }
        } else {
          unrotated = mapClientRects(clientRects, invTransform, (r) => {
            const aa = Math.abs(inv.a), ab = Math.abs(inv.b), ac = Math.abs(inv.c), ad = Math.abs(inv.d);
            const det = aa * ad - ab * ac;
            if (Math.abs(det) < 1e-10) return null;
            const w = (r.width * ad - r.height * ac) / det;
            const h = (r.height * aa - r.width * ab) / det;
            return w <= 0 || h <= 0 ? null : { width: w, height: h };
          });
        }
        if (unrotated) {
          const merged = unionRects(unrotated) || bbox;
          return {
            x: merged.x,
            y: merged.y,
            width: merged.width,
            height: merged.height,
            lineCount: countVisualLines(unrotated, isVertical),
          };
        }
        console.warn("Failed to solve text bounding box with AABB method, falling back to DOMRect");
      }
    }
    return {
      x: bbox.x,
      y: bbox.y,
      width: bbox.width,
      height: bbox.height,
      lineCount: countVisualLines(clientRects, isVertical),
    };
  }

  // ---------------------------------------------------------------------------
  // 7. Pseudo-Elements (`::before` / `::after`) & Inline SVG Styles
  // ---------------------------------------------------------------------------

  const SUPPRESS_BEFORE_ATTR = "data-h2d-suppress-before";
  const SUPPRESS_AFTER_ATTR = "data-h2d-suppress-after";
  const activeSuppressionSheets = new Map();

  function installPseudoSuppression(root) {
    if (activeSuppressionSheets.has(root)) return;
    const sheet = new CSSStyleSheet();
    sheet.insertRule(`[${SUPPRESS_BEFORE_ATTR}]::before { content: none !important; }`);
    sheet.insertRule(`[${SUPPRESS_AFTER_ATTR}]::after { content: none !important; }`);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    activeSuppressionSheets.set(root, sheet);
  }

  function removePseudoSuppressions() {
    for (const [root, sheet] of activeSuppressionSheets) {
      try {
        root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
      } catch (_) {}
    }
    activeSuppressionSheets.clear();
  }

  function decodeCssEscapes(str) {
    return str.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (_m, hex, ch) => {
      if (!hex) return ch != null ? ch : "";
      const cp = parseInt(hex, 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : "\uFFFD";
    });
  }

  function extractCssContentText(rawContent, quotesProp) {
    if (!rawContent) return null;
    if (rawContent === "open-quote" || rawContent === "close-quote") {
      const qs =
        quotesProp && quotesProp !== "auto"
          ? Array.from(quotesProp.matchAll(/"((?:[^"\\]|\\.)*)"/g), (m) => decodeCssEscapes(m[1]))
          : ["\u201C", "\u201D", "\u2018", "\u2019"];
      return rawContent === "open-quote" ? (qs[0] != null ? qs[0] : "\u201C") : qs[1] != null ? qs[1] : "\u201D";
    }
    const m = rawContent.match(/^"((?:[^"\\]|\\.)*)"/);
    return m ? decodeCssEscapes(m[1]) : null;
  }

  function materializePseudoElement(el, pseudoName, pseudoId, ancestorInv, fonts) {
    const { styles } = extractElementStyles(el, pseudoName);
    const content = styles.content != null ? styles.content : "normal";
    if (content === "none" || content === "no-open-quote" || content === "no-close-quote") return undefined;

    recordStyleFonts(fonts, styles);
    const root = el.getRootNode();
    if (!(root instanceof Document || root instanceof ShadowRoot)) return undefined;
    installPseudoSuppression(root);

    const span = document.createElement("span");
    span.style.all = "initial";
    Object.assign(span.style, styles);
    span.style.removeProperty("content");

    const attr = pseudoName === "::before" ? SUPPRESS_BEFORE_ATTR : SUPPRESS_AFTER_ATTR;
    try {
      el.setAttribute(attr, "");
      span.textContent = extractCssContentText(content, styles.quotes);
      if (pseudoName === "::before") el.prepend(span);
      else if (pseudoName === "::after") el.append(span);

      const box = measureElementBox(span, styles, ancestorInv != null);
      const localMat = computeLocalTransformMatrix(box, styles);
      const rect = computeLayoutRect(span, box, localMat, ancestorInv);
      const childInv = composeInverseTransform(ancestorInv, localMat, { x: rect.x, y: rect.y });
      const childNodes = [];

      for (const child of span.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          const textBox = computeTextBoundingBox(child, childInv != null ? childInv : null, lookupLineBoxHeight(fonts, styles));
          const { lineCount, ...textRect } = textBox;
          childNodes.push({
            nodeType: NODE_TYPE.TEXT_NODE,
            id: `${pseudoId}-text`,
            text: child.textContent || "",
            rect: textRect,
            lineCount,
          });
          break;
        }
      }

      return {
        nodeType: NODE_TYPE.ELEMENT_NODE,
        id: pseudoId,
        tag: "SPAN",
        attributes: {},
        styles,
        rect,
        childNodes,
      };
    } finally {
      span.remove();
      el.removeAttribute(attr);
    }
  }

  const SVG_PRESENTATION_DEFAULTS = {
    alignmentBaseline: "baseline",
    clip: "auto",
    clipPath: "none",
    clipRule: "nonzero",
    color: "rgb(0, 0, 0)",
    colorInterpolation: "sRGB",
    colorRendering: "auto",
    cursor: "auto",
    direction: "ltr",
    display: "inline",
    dominantBaseline: "auto",
    fill: "rgb(0, 0, 0)",
    fillOpacity: "1",
    fillRule: "nonzero",
    filter: "none",
    floodColor: "rgb(0, 0, 0)",
    floodOpacity: "1",
    imageRendering: "auto",
    letterSpacing: "normal",
    lightingColor: "rgb(255, 255, 255)",
    lineHeight: "normal",
    markerEnd: "none",
    markerMid: "none",
    markerStart: "none",
    mask: "none",
    opacity: "1",
    overflow: "visible",
    paintOrder: "normal",
    shapeRendering: "auto",
    stopColor: "rgb(0, 0, 0)",
    stopOpacity: "1",
    stroke: "none",
    strokeDasharray: "none",
    strokeDashoffset: "0px",
    strokeLinecap: "butt",
    strokeLinejoin: "miter",
    strokeMiterlimit: "4",
    strokeOpacity: "1",
    strokeWidth: "1px",
    textAnchor: "start",
    textDecoration: "none solid rgb(0, 0, 0)",
    textRendering: "auto",
    unicodeBidi: "normal",
    vectorEffect: "none",
    visibility: "visible",
    whiteSpace: "normal",
    writingMode: "horizontal-tb",
  };
  const SVG_KEBAB_MAP = Object.fromEntries(
    Object.keys(SVG_PRESENTATION_DEFAULTS).map((k) => [k, k.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()])
  );

  function copySvgComputedPresentation(src, dst) {
    if (!(src instanceof Element) || !(dst instanceof Element)) return;
    const cs = window.getComputedStyle(src);
    for (const [prop, def] of Object.entries(SVG_PRESENTATION_DEFAULTS)) {
      const val = cs.getPropertyValue(prop);
      if (val && val.toLowerCase() !== def.toLowerCase()) dst.setAttribute(SVG_KEBAB_MAP[prop], val);
    }
    for (let i = 0; i < src.childNodes.length; i++) {
      copySvgComputedPresentation(src.childNodes[i], dst.childNodes[i]);
    }
  }

  function serializeSvgWithStyles(svgEl) {
    const clone = svgEl.cloneNode(true);
    copySvgComputedPresentation(svgEl, clone);
    const { width, height } = window.getComputedStyle(svgEl);
    if (width.endsWith("px") && height.endsWith("px")) {
      clone.setAttribute("width", width);
      clone.setAttribute("height", height);
    }
    return clone.outerHTML;
  }

  // ---------------------------------------------------------------------------
  // 8. DOM Tree Serialization & H2D Payload Assembly
  // ---------------------------------------------------------------------------

  const CAPTURED_ATTRIBUTES = new Set([
    "alt", "checked", "currentSrc", "disabled", "for", "href", "id",
    "multiple", "placeholder", "poster", "readonly", "rel", "required",
    "role", "selected", "target", "title", "type", "value", "src", "srcset", "sizes",
  ]);
  const PLACEHOLDER_INPUT_TYPES = new Set(["text", "search", "tel", "url", "email", "password", "number"]);

  function extractAttributes(el) {
    const out = {};
    for (const { name, value } of el.attributes) {
      const lower = name.toLowerCase();
      if (CAPTURED_ATTRIBUTES.has(lower) || lower.startsWith("aria-")) out[name] = value;
    }
    if (el instanceof HTMLVideoElement && el.poster) out.poster = el.poster;
    if ((el instanceof HTMLImageElement || el instanceof HTMLVideoElement) && el.currentSrc) out.currentSrc = el.currentSrc;
    if (el instanceof HTMLImageElement && el.src) out.src = el.src;
    if (el instanceof HTMLImageElement && el.srcset) out.srcset = el.srcset;
    if (el instanceof HTMLInputElement && out.type == null) out.type = el.type;
    return out;
  }

  function* groupConsecutiveTextNodes(nodes) {
    const it = nodes[Symbol.iterator]();
    let step = it.next();
    while (!step.done) {
      if (step.value.nodeType === Node.TEXT_NODE) {
        const group = [step.value];
        step = it.next();
        while (!step.done && step.value.nodeType === Node.TEXT_NODE) {
          group.push(step.value);
          step = it.next();
        }
        yield group;
      } else {
        yield step.value;
        step = it.next();
      }
    }
  }

  function serializeTextNode(textOrList, fonts, ctx) {
    const lbh = ctx ? lookupLineBoxHeight(fonts, ctx.styles) : null;
    const box = computeTextBoundingBox(textOrList, ctx != null && ctx.inverseTransform != null ? ctx.inverseTransform : null, lbh);
    const { lineCount, ...rect } = box;
    const text = Array.isArray(textOrList) ? textOrList.map((n) => n.textContent || "").join("") : textOrList.textContent || "";
    const keyNode = Array.isArray(textOrList) ? (textOrList.length === 1 ? textOrList[0] : null) : textOrList;
    return { nodeType: NODE_TYPE.TEXT_NODE, id: getNodeId(keyNode), text, rect, lineCount };
  }

  function serializeChildList(nodes, assets, fonts, ctx, devtools, ownerComponent) {
    const out = [];
    for (const child of groupConsecutiveTextNodes(nodes)) {
      const serialized = serializeDomNode(child, assets, fonts, ctx, devtools, ownerComponent);
      if (serialized != null) out.push(serialized);
    }
    return out;
  }

  function serializeElementNode(el, assets, fonts, ctx, devtools, inheritedComponent) {
    const ancestorInv = ctx == null ? undefined : ctx.inverseTransform;
    if (el instanceof HTMLScriptElement || (el.nodeType === Node.ELEMENT_NODE && el.getAttribute("data-h2d-ignore") === "true")) {
      return null;
    }

    const rawTag = el.tagName;
    const tag = typeof rawTag === "string" ? rawTag.toUpperCase() : el instanceof HTMLFormElement ? "FORM" : null;
    if (tag === null || tag === "HEAD" || tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return null;

    const selectionSourceId = getSelectionSourceId(el);
    const sources = extractFgSources(el);
    if (sources && sources.length > 0 && sources[0] && sources[0].type === "text" && el.childNodes.length === 1) {
      const textNode = serializeTextNode(el.childNodes[0], fonts, ctx);
      textNode.sources = sources;
      return textNode;
    }

    const { styles, computedStyles } = extractElementStyles(el);
    recordStyleFonts(fonts, styles);
    const box = measureElementBox(el, styles, ancestorInv != null);
    const localMat = computeLocalTransformMatrix(box, styles);
    const rect = computeLayoutRect(el, box, localMat, ancestorInv);
    const nextInv = composeInverseTransform(ancestorInv, localMat, { x: rect.x, y: rect.y });
    const owningReactComponent = resolveOwningComponent(el, inheritedComponent);

    let content;
    let placeholderUrl;
    let childNodes = [];
    const childCtx = { inverseTransform: nextInv, styles };

    if (el instanceof SVGElement) {
      content = serializeSvgWithStyles(el);
    } else if (el instanceof HTMLCanvasElement) {
      placeholderUrl = assets.addCanvas(el);
    } else if (el instanceof HTMLSlotElement && el.getRootNode() instanceof ShadowRoot) {
      childNodes = serializeChildList(el.assignedNodes({ flatten: true }), assets, fonts, childCtx, devtools, owningReactComponent);
    } else if (el.shadowRoot) {
      childNodes = serializeChildList(el.shadowRoot.childNodes, assets, fonts, childCtx, devtools, owningReactComponent);
    } else {
      childNodes = serializeChildList(el.childNodes, assets, fonts, childCtx, devtools, owningReactComponent);
    }

    let pseudoElementStyles;
    if ((el instanceof HTMLInputElement && PLACEHOLDER_INPUT_TYPES.has(el.type)) || el instanceof HTMLTextAreaElement) {
      if (el.placeholder) pseudoElementStyles = { placeholder: extractElementStyles(el, "::placeholder").styles };
    }

    const beforeNode = materializePseudoElement(el, "::before", `${getNodeId(el)}::before`, nextInv, fonts);
    const afterNode = materializePseudoElement(el, "::after", `${getNodeId(el)}::after`, nextInv, fonts);
    const pseudoElementNodes = beforeNode || afterNode ? { before: beforeNode, after: afterNode } : undefined;

    collectElementAssets(el, styles, assets);

    // E2F Patch: synthesize a visible text child for input[type=submit|button|reset] labels
    if (el instanceof HTMLInputElement && Array.isArray(childNodes) && childNodes.length === 0 && el.value) {
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      if (inputType === "submit" || inputType === "button" || inputType === "reset") {
        childNodes.push({
          nodeType: Node.TEXT_NODE,
          id: `${getNodeId(el)}-value`,
          text: el.value,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          lineCount: 1,
        });
      }
    }

    let figmaComponentMetadata;
    const assetKey = el.getAttribute("data-figma-asset-key");
    if (assetKey) {
      let variantProps;
      const rawVar = el.getAttribute("data-figma-variant-props");
      if (rawVar) {
        try { variantProps = JSON.parse(rawVar); } catch (_) {}
      }
      figmaComponentMetadata = { assetKey, variantProps };
    }

    const result = {
      nodeType: Node.ELEMENT_NODE,
      id: getNodeId(el),
      tag,
      attributes: extractAttributes(el),
      styles,
      rect,
      childNodes,
      content,
      placeholderUrl,
      pseudoElementNodes,
      pseudoElementStyles,
      owningReactComponent,
      sources,
      selectionSourceId,
      figmaComponentMetadata,
    };
    if (Object.keys(computedStyles).length > 0) result.computedStyles = computedStyles;
    if (devtools) {
      devtools.collectElementSource(result.id, el, { componentName: true, sourceFile: true, timeout: 5000 });
    }
    return result;
  }

  function serializeDomNode(node, assets, fonts, ctx, devtools, ownerComponent) {
    if (Array.isArray(node) || node.nodeType === Node.TEXT_NODE) {
      return serializeTextNode(node, fonts, ctx);
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      return serializeElementNode(node, assets, fonts, ctx, devtools, ownerComponent);
    }
    if (node.nodeType !== Node.COMMENT_NODE) {
      console.warn(`Unsupported node type: ${node.nodeType}`);
    }
    return null;
  }

  function decodeAllImages(imgList) {
    imgList.forEach((img) => {
      if (img.decoding !== "sync") img.decoding = "sync";
      if (img.loading !== "eager") img.loading = "eager";
    });
    return Promise.allSettled(imgList.map((img) => img.decode())).then((results) =>
      results.map((r, i) => {
        if (r.status === "rejected") {
          console.debug("Error decoding image", r.reason, imgList[i] ? imgList[i].src : undefined);
        }
      })
    );
  }

  function runSerializationFrame(rootEl, assets, fonts, opts) {
    if (opts.assertLayoutValid) {
      const r = document.body.getBoundingClientRect();
      if (r.x === 0 && r.y === 0 && r.width === 0 && r.height === 0 && r.top === 0 && r.right === 0 && r.bottom === 0 && r.left === 0) {
        throw new Error("Document does not have valid layout");
      }
    }
    const signal = opts.timeoutSignal != null ? opts.timeoutSignal : AbortSignal.timeout(RAF_TIMEOUT_MS);
    return new Promise((resolve, reject) => {
      let rafId = null;
      if (!signal.aborted) {
        rafId = requestAnimationFrame(() => {
          if (signal.aborted) return;
          try {
            resolve(serializeDomNode(rootEl, assets, fonts, undefined, opts.devtools, undefined));
          } catch (err) {
            reject(err);
          } finally {
            removePseudoSuppressions();
          }
        });
        signal.addEventListener("abort", () => cancelAnimationFrame(rafId), { once: true });
      }
      signal.addEventListener(
        "abort",
        () => {
          removePseudoSuppressions();
          reject(new H2DError("H2D requestAnimationFrame timed out", "PAGE_NOT_RESPONDING"));
        },
        { once: true }
      );
    });
  }

  async function captureDomToPayload(target, options) {
    const opts = Object.assign({}, H2D_NO_DEFAULT_OPTIONS, options);
    nodeSeq = 0;
    const assets = new AssetCollector(opts);
    const fonts = new FontCollector();
    let sourceDataMap;

    if (target instanceof Element) {
      await decodeAllImages(Array.from(target.querySelectorAll("img")));
      const root = await runSerializationFrame(target, assets, fonts, opts);
      const blobMap = await assets.getBlobMap();
      const fontMap = fonts.getFonts();
      const { width, height } = target.getBoundingClientRect();
      if (!root || root.nodeType !== NODE_TYPE.ELEMENT_NODE) {
        throw new Error("Container node could not be serialized");
      }
      if (opts.devtools) sourceDataMap = await opts.devtools.assignCollectedElementSources(root);
      return {
        root,
        documentTitle: document.title || undefined,
        documentRect: { x: 0, y: 0, width: target.scrollWidth, height: target.scrollHeight },
        viewportRect: { x: target.scrollLeft, y: target.scrollTop, width, height },
        devicePixelRatio: window.devicePixelRatio,
        version: 2,
        assets: blobMap,
        fonts: fontMap,
        sourceDataMap,
      };
    }

    if (target instanceof Document) {
      await decodeAllImages(Array.from(target.images));
      const root = await runSerializationFrame(target.documentElement, assets, fonts, opts);
      const blobMap = await assets.getBlobMap();
      const fontMap = fonts.getFonts();
      if (!root || root.nodeType !== NODE_TYPE.ELEMENT_NODE) {
        throw new Error("Container node must have a body element");
      }
      if (opts.devtools) sourceDataMap = await opts.devtools.assignCollectedElementSources(root);
      return {
        documentTitle: target.title || undefined,
        root,
        documentRect: { x: 0, y: 0, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
        viewportRect: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        devicePixelRatio: window.devicePixelRatio,
        version: 2,
        assets: blobMap,
        fonts: fontMap,
        sourceDataMap,
      };
    }

    throw new Error("Container node must be an Element or Document");
  }

  function bytesToDataUrl(bytes) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new File([bytes], "", { type: "application/octet-stream" }));
    });
  }

  async function serializePayloadToJson(payload) {
    const serializedAssets = {};
    for (const [key, entry] of payload.assets.entries()) {
      let encodedBlob = null;
      if (entry.blob != null) {
        const buf = await entry.blob.arrayBuffer();
        const dataUrl = await bytesToDataUrl(new Uint8Array(buf));
        encodedBlob = { type: entry.blob.type, base64Blob: dataUrl };
      }
      serializedAssets[key] = Object.assign({}, entry, { blob: encodedBlob });
    }
    return JSON.stringify(Object.assign({}, payload, { assets: serializedAssets, fonts: payload.fonts }));
  }

  async function encodeClipboardHtml(jsonString) {
    const dataUrl = await bytesToDataUrl(new TextEncoder().encode(jsonString));
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    const html = `<span data-h2d="<!--(figh2d)${base64}(/figh2d)-->"></span>`;
    return new Blob([html], { type: "text/html" });
  }

  // ---------------------------------------------------------------------------
  // 9. Figma Native Floating Toolbar, i18n, & Interactive Flows
  // ---------------------------------------------------------------------------

  const CAPTURE_I18N = {
    en: {
      capturing: "Sending to Figma...",
      capturingForClipboard: "Capturing page for clipboard",
      clipboardSuccess: "Copied to clipboard",
      openInFigma: "Open file",
      error: "Capture failed",
      selectElement: "Select element",
      selectElementToCapture: "Select an element to capture",
      cancel: "Cancel",
      captureSubmitted: "Sent to Figma",
      sendToFigma: "Send to Figma",
      capturePage: "Entire screen",
      openFile: "Open file",
      errorCaptureExpired: "Capture expired. Please start a new capture.",
      errorCaptureNotFound: "Capture not found. Please start a new capture.",
      errorAccessDenied: "Access denied. Please try again.",
      errorCaptureAlreadySubmitted: "Capture already submitted. Please start a new capture.",
      errorTimeout: "Request timed out. Please try again.",
      errorPageNotResponding: "Capture timed out. Try keeping this tab in the foreground.",
      copyToClipboard: "Copy to clipboard",
      copyInstead: "Copy instead",
      sendToFigmaFailed: "Couldn't send to Figma",
    },
    ja: {
      capturing: "Figmaに送信中...",
      capturingForClipboard: "クリップボード用にページをキャプチャ中",
      clipboardSuccess: "クリップボードにコピーしました",
      openInFigma: "ファイルを開く",
      error: "キャプチャに失敗しました",
      selectElement: "要素を選択",
      selectElementToCapture: "キャプチャする要素を選択",
      cancel: "キャンセル",
      captureSubmitted: "Figmaに送信しました",
      sendToFigma: "Figmaに送信",
      capturePage: "画面全体",
      openFile: "ファイルを開く",
      errorCaptureExpired: "キャプチャの有効期限が切れました。新しいキャプチャを開始してください。",
      errorCaptureNotFound: "キャプチャが見つかりません。新しいキャプチャを開始してください。",
      errorAccessDenied: "アクセスが拒否されました。もう一度お試しください。",
      errorCaptureAlreadySubmitted: "キャプチャは既に送信済みです。新しいキャプチャを開始してください。",
      errorTimeout: "リクエストがタイムアウトしました。もう一度お試しください。",
      errorPageNotResponding: "キャプチャがタイムアウトしました。このタブを前面に表示してください。",
      copyToClipboard: "クリップボードにコピー",
      copyInstead: "代わりにコピー",
      sendToFigmaFailed: "Figmaに送信できませんでした",
    },
    ko: {
      capturing: "Figma로 전송 중...",
      capturingForClipboard: "클립보드용 페이지 캡처 중",
      clipboardSuccess: "클립보드에 복사됨",
      openInFigma: "파일 열기",
      error: "캡처 실패",
      selectElement: "요소 선택",
      selectElementToCapture: "캡처할 요소 선택",
      cancel: "취소",
      captureSubmitted: "Figma로 전송됨",
      sendToFigma: "Figma로 전송",
      capturePage: "전체 화면",
      openFile: "파일 열기",
      errorCaptureExpired: "캡처가 만료되었습니다. 새 캡처를 시작하세요.",
      errorCaptureNotFound: "캡처를 찾을 수 없습니다. 새 캡처를 시작하세요.",
      errorAccessDenied: "접근이 거부되었습니다. 다시 시도하세요.",
      errorCaptureAlreadySubmitted: "캡처가 이미 제출되었습니다. 새 캡처를 시작하세요.",
      errorTimeout: "요청 시간이 초과되었습니다. 다시 시도하세요.",
      errorPageNotResponding: "캡처 시간이 초과되었습니다. 이 탭을 전면에 유지하세요.",
      copyToClipboard: "클립보드에 복사",
      copyInstead: "대신 복사",
      sendToFigmaFailed: "Figma로 전송할 수 없습니다",
    },
    es: {
      capturing: "Enviando a Figma...",
      capturingForClipboard: "Capturando página para portapapeles",
      clipboardSuccess: "Copiado al portapapeles",
      openInFigma: "Abrir archivo",
      error: "Error en la captura",
      selectElement: "Seleccionar elemento",
      selectElementToCapture: "Seleccionar un elemento para capturar",
      cancel: "Cancelar",
      captureSubmitted: "Enviado a Figma",
      sendToFigma: "Enviar a Figma",
      capturePage: "Pantalla completa",
      openFile: "Abrir archivo",
      errorCaptureExpired: "La captura ha caducado. Por favor, inicie una nueva captura.",
      errorCaptureNotFound: "Captura no encontrada. Por favor, inicie una nueva captura.",
      errorAccessDenied: "Acceso denegado. Por favor, inténtelo de nuevo.",
      errorCaptureAlreadySubmitted: "La captura ya ha sido enviada. Por favor, inicie una nueva captura.",
      errorTimeout: "La solicitud ha caducado. Por favor, inténtelo de nuevo.",
      errorPageNotResponding: "La captura ha caducado. Intente mantener esta pestaña en primer plano.",
      copyToClipboard: "Copiar al portapapeles",
      copyInstead: "Copiar en su lugar",
      sendToFigmaFailed: "No se pudo enviar a Figma",
    },
    pt: {
      capturing: "Enviando para o Figma...",
      capturingForClipboard: "Capturando página para área de transferência",
      clipboardSuccess: "Copiado para a área de transferência",
      openInFigma: "Abrir arquivo",
      error: "Falha na captura",
      selectElement: "Selecionar elemento",
      selectElementToCapture: "Selecione um elemento para capturar",
      cancel: "Cancelar",
      captureSubmitted: "Enviado para o Figma",
      sendToFigma: "Enviar para o Figma",
      capturePage: "Tela inteira",
      openFile: "Abrir arquivo",
      errorCaptureExpired: "Captura expirada. Por favor, inicie uma nova captura.",
      errorCaptureNotFound: "Captura não encontrada. Por favor, inicie uma nova captura.",
      errorAccessDenied: "Acesso negado. Por favor, tente novamente.",
      errorCaptureAlreadySubmitted: "Captura já enviada. Por favor, inicie uma nova captura.",
      errorTimeout: "A solicitação expirou. Por favor, tente novamente.",
      errorPageNotResponding: "A captura expirou. Tente manter esta aba em primeiro plano.",
      copyToClipboard: "Copiar para a área de transferência",
      copyInstead: "Copiar em vez disso",
      sendToFigmaFailed: "Não foi possível enviar para o Figma",
    },
    fr: {
      capturing: "Envoi vers Figma...",
      capturingForClipboard: "Capture de la page pour le presse-papiers",
      clipboardSuccess: "Copié dans le presse-papiers",
      openInFigma: "Ouvrir le fichier",
      error: "Échec de la capture",
      selectElement: "Sélectionner élément",
      selectElementToCapture: "Sélectionnez un élément à capturer",
      cancel: "Annuler",
      captureSubmitted: "Envoyé vers Figma",
      sendToFigma: "Envoyer à Figma",
      capturePage: "Écran entier",
      openFile: "Ouvrir le fichier",
      errorCaptureExpired: "Capture expirée. Veuillez démarrer une nouvelle capture.",
      errorCaptureNotFound: "Capture introuvable. Veuillez démarrer une nouvelle capture.",
      errorAccessDenied: "Accès refusé. Veuillez réessayer.",
      errorCaptureAlreadySubmitted: "Capture déjà soumise. Veuillez démarrer une nouvelle capture.",
      errorTimeout: "La requête a expiré. Veuillez réessayer.",
      errorPageNotResponding: "La capture a expiré. Essayez de garder cet onglet au premier plan.",
      copyToClipboard: "Copier dans le presse-papiers",
      copyInstead: "Copier à la place",
      sendToFigmaFailed: "Impossible d'envoyer vers Figma",
    },
    de: {
      capturing: "Wird an Figma gesendet...",
      capturingForClipboard: "Seite wird für Zwischenablage erfasst",
      clipboardSuccess: "In Zwischenablage kopiert",
      openInFigma: "Datei öffnen",
      error: "Erfassung fehlgeschlagen",
      selectElement: "Element auswählen",
      selectElementToCapture: "Element zum Erfassen auswählen",
      cancel: "Abbrechen",
      captureSubmitted: "An Figma gesendet",
      sendToFigma: "An Figma senden",
      capturePage: "Gesamter Bildschirm",
      openFile: "Datei öffnen",
      errorCaptureExpired: "Erfassung abgelaufen. Bitte starten Sie eine neue Erfassung.",
      errorCaptureNotFound: "Erfassung nicht gefunden. Bitte starten Sie eine neue Erfassung.",
      errorAccessDenied: "Zugriff verweigert. Bitte versuchen Sie es erneut.",
      errorCaptureAlreadySubmitted: "Erfassung bereits gesendet. Bitte starten Sie eine neue Erfassung.",
      errorTimeout: "Anfrage abgelaufen. Bitte versuchen Sie es erneut.",
      errorPageNotResponding: "Erfassung abgelaufen. Versuchen Sie, diesen Tab im Vordergrund zu halten.",
      copyToClipboard: "In Zwischenablage kopieren",
      copyInstead: "Stattdessen kopieren",
      sendToFigmaFailed: "Konnte nicht an Figma gesendet werden",
    },
    nl: {
      capturing: "Verzenden naar Figma...",
      capturingForClipboard: "Pagina vastleggen voor klembord",
      clipboardSuccess: "Gekopieerd naar klembord",
      openInFigma: "Bestand openen",
      error: "Vastleggen mislukt",
      selectElement: "Element selecteren",
      selectElementToCapture: "Selecteer een element om vast te leggen",
      cancel: "Annuleren",
      captureSubmitted: "Verzonden naar Figma",
      sendToFigma: "Verzenden naar Figma",
      capturePage: "Volledig scherm",
      openFile: "Bestand openen",
      errorCaptureExpired: "Vastlegging verlopen. Start een nieuwe vastlegging.",
      errorCaptureNotFound: "Vastlegging niet gevonden. Start een nieuwe vastlegging.",
      errorAccessDenied: "Toegang geweigerd. Probeer het opnieuw.",
      errorCaptureAlreadySubmitted: "Vastlegging al ingediend. Start een nieuwe vastlegging.",
      errorTimeout: "Verzoek verlopen. Probeer het opnieuw.",
      errorPageNotResponding: "Vastlegging verlopen. Probeer dit tabblad op de voorgrond te houden.",
      copyToClipboard: "Kopiëren naar klembord",
      copyInstead: "In plaats hiervan kopiëren",
      sendToFigmaFailed: "Kan niet naar Figma verzenden",
    },
    pl: {
      capturing: "Wysyłanie do Figma...",
      capturingForClipboard: "Przechwytywanie strony do schowka",
      clipboardSuccess: "Skopiowano do schowka",
      openInFigma: "Otwórz plik",
      error: "Przechwytywanie nie powiodło się",
      selectElement: "Wybierz element",
      selectElementToCapture: "Wybierz element do przechwycenia",
      cancel: "Anuluj",
      captureSubmitted: "Wysłano do Figma",
      sendToFigma: "Wyślij do Figma",
      capturePage: "Cały ekran",
      openFile: "Otwórz plik",
      errorCaptureExpired: "Przechwytywanie wygasło. Rozpocznij nowe przechwytywanie.",
      errorCaptureNotFound: "Nie znaleziono przechwytywania. Rozpocznij nowe przechwytywanie.",
      errorAccessDenied: "Odmowa dostępu. Spróbuj ponownie.",
      errorCaptureAlreadySubmitted: "Przechwytywanie już przesłane. Rozpocznij nowe przechwytywanie.",
      errorTimeout: "Żądanie wygasło. Spróbuj ponownie.",
      errorPageNotResponding: "Przechwytywanie wygasło. Spróbuj utrzymać tę kartę na pierwszym planie.",
      copyToClipboard: "Kopiuj do schowka",
      copyInstead: "Skopiuj zamiast tego",
      sendToFigmaFailed: "Nie udało się wysłać do Figma",
    },
    it: {
      capturing: "Invio a Figma...",
      capturingForClipboard: "Acquisizione della pagina per appunti",
      clipboardSuccess: "Copiato negli appunti",
      openInFigma: "Apri file",
      error: "Acquisizione non riuscita",
      selectElement: "Seleziona elemento",
      selectElementToCapture: "Seleziona un elemento da acquisire",
      cancel: "Annulla",
      captureSubmitted: "Inviato a Figma",
      sendToFigma: "Invia a Figma",
      capturePage: "Schermo intero",
      openFile: "Apri file",
      errorCaptureExpired: "Acquisizione scaduta. Avviare una nuova acquisizione.",
      errorCaptureNotFound: "Acquisizione non trovata. Avviare una nuova acquisizione.",
      errorAccessDenied: "Accesso negato. Riprovare.",
      errorCaptureAlreadySubmitted: "Acquisizione già inviata. Avviare una nuova acquisizione.",
      errorTimeout: "Richiesta scaduta. Riprovare.",
      errorPageNotResponding: "Acquisizione scaduta. Provare a mantenere questa scheda in primo piano.",
      copyToClipboard: "Copia negli appunti",
      copyInstead: "Copia invece",
      sendToFigmaFailed: "Impossibile inviare a Figma",
    },
    zh: {
      capturing: "正在发送到 Figma...",
      capturingForClipboard: "正在将页面捕获到剪贴板",
      clipboardSuccess: "已复制到剪贴板",
      openInFigma: "打开文件",
      error: "捕获失败",
      selectElement: "选择元素",
      selectElementToCapture: "选择要捕获的元素",
      cancel: "取消",
      captureSubmitted: "已发送到 Figma",
      sendToFigma: "发送到 Figma",
      capturePage: "整个屏幕",
      openFile: "打开文件",
      errorCaptureExpired: "捕获已过期。请开始新的捕获。",
      errorCaptureNotFound: "未找到捕获。请开始新的捕获。",
      errorAccessDenied: "访问被拒绝。请重试。",
      errorCaptureAlreadySubmitted: "捕获已提交。请开始新的捕获。",
      errorTimeout: "请求超时。请重试。",
      errorPageNotResponding: "捕获超时。请保持此标签页在前台。",
      copyToClipboard: "复制到剪贴板",
      copyInstead: "改为复制",
      sendToFigmaFailed: "无法发送到 Figma",
    },
    "zh-tw": {
      capturing: "正在傳送到 Figma...",
      capturingForClipboard: "正在將頁面擷取到剪貼簿",
      clipboardSuccess: "已複製到剪貼簿",
      openInFigma: "開啟檔案",
      error: "擷取失敗",
      selectElement: "選擇元素",
      selectElementToCapture: "選擇要擷取的元素",
      cancel: "取消",
      captureSubmitted: "已傳送到 Figma",
      sendToFigma: "傳送到 Figma",
      capturePage: "整個螢幕",
      openFile: "開啟檔案",
      errorCaptureExpired: "擷取已過期。請開始新的擷取。",
      errorCaptureNotFound: "找不到擷取。請開始新的擷取。",
      errorAccessDenied: "存取被拒絕。請重試。",
      errorCaptureAlreadySubmitted: "擷取已提交。請開始新的擷取。",
      errorTimeout: "請求逾時。請重試。",
      errorPageNotResponding: "擷取逾時。請保持此分頁在前景。",
      copyToClipboard: "複製到剪貼簿",
      copyInstead: "改為複製",
      sendToFigmaFailed: "無法傳送到 Figma",
    },
    ru: {
      capturing: "Отправка в Figma...",
      capturingForClipboard: "Захват страницы в буфер обмена",
      clipboardSuccess: "Скопировано в буфер обмена",
      openInFigma: "Открыть файл",
      error: "Ошибка захвата",
      selectElement: "Выбрать элемент",
      selectElementToCapture: "Выберите элемент для захвата",
      cancel: "Отмена",
      captureSubmitted: "Отправлено в Figma",
      sendToFigma: "Отправить в Figma",
      capturePage: "Весь экран",
      openFile: "Открыть файл",
      errorCaptureExpired: "Срок захвата истек. Начните новый захват.",
      errorCaptureNotFound: "Захват не найден. Начните новый захват.",
      errorAccessDenied: "Доступ запрещен. Попробуйте снова.",
      errorCaptureAlreadySubmitted: "Захват уже отправлен. Начните новый захват.",
      errorTimeout: "Время ожидания запроса истекло. Попробуйте снова.",
      errorPageNotResponding: "Время захвата истекло. Попробуйте держать эту вкладку на переднем плане.",
      copyToClipboard: "Копировать в буфер обмена",
      copyInstead: "Скопировать",
      sendToFigmaFailed: "Не удалось отправить в Figma",
    },
    tr: {
      capturing: "Figma'ya gönderiliyor...",
      capturingForClipboard: "Sayfa panoya yakalanıyor",
      clipboardSuccess: "Panoya kopyalandı",
      openInFigma: "Dosyayı aç",
      error: "Yakalama başarısız",
      selectElement: "Öğeyi seç",
      selectElementToCapture: "Yakalanacak bir öğe seçin",
      cancel: "İptal",
      captureSubmitted: "Figma'ya gönderildi",
      sendToFigma: "Figma'ya gönder",
      capturePage: "Tüm ekran",
      openFile: "Dosyayı aç",
      errorCaptureExpired: "Yakalama süresi doldu. Lütfen yeni bir yakalama başlatın.",
      errorCaptureNotFound: "Yakalama bulunamadı. Lütfen yeni bir yakalama başlatın.",
      errorAccessDenied: "Erişim reddedildi. Lütfen tekrar deneyin.",
      errorCaptureAlreadySubmitted: "Yakalama zaten gönderildi. Lütfen yeni bir yakalama başlatın.",
      errorTimeout: "İstek zaman aşımına uğradı. Lütfen tekrar deneyin.",
      errorPageNotResponding: "Yakalama zaman aşımına uğradı. Bu sekmeyi ön planda tutmayı deneyin.",
      copyToClipboard: "Panoya kopyala",
      copyInstead: "Bunun yerine kopyala",
      sendToFigmaFailed: "Figma'ya gönderilemedi",
    },
    ar: {
      capturing: "جارٍ الإرسال إلى Figma...",
      capturingForClipboard: "جارٍ التقاط الصفحة للحافظة",
      clipboardSuccess: "تم النسخ إلى الحافظة",
      openInFigma: "فتح الملف",
      error: "فشل الالتقاط",
      selectElement: "تحديد العنصر",
      selectElementToCapture: "حدد عنصرًا للالتقاط",
      cancel: "إلغاء",
      captureSubmitted: "تم الإرسال إلى Figma",
      sendToFigma: "إرسال إلى Figma",
      capturePage: "الشاشة بالكامل",
      openFile: "فتح الملف",
      errorCaptureExpired: "انتهت صلاحية الالتقاط. يرجى بدء التقاط جديد.",
      errorCaptureNotFound: "لم يتم العثور على الالتقاط. يرجى بدء التقاط جديد.",
      errorAccessDenied: "تم رفض الوصول. يرجى المحاولة مرة أخرى.",
      errorCaptureAlreadySubmitted: "تم إرسال الالتقاط بالفعل. يرجى بدء التقاط جديد.",
      errorTimeout: "انتهت مهلة الطلب. يرجى المحاولة مرة أخرى.",
      errorPageNotResponding: "انتهت مهلة الالتقاط. حاول إبقاء علامة التبويب هذه في المقدمة.",
      copyToClipboard: "نسخ إلى الحافظة",
      copyInstead: "نسخ بدلاً من ذلك",
      sendToFigmaFailed: "تعذر الإرسال إلى Figma",
    },
    he: {
      capturing: "שולח ל-Figma...",
      capturingForClipboard: "לוכד את הדף ללוח",
      clipboardSuccess: "הועתק ללוח",
      openInFigma: "פתח קובץ",
      error: "הלכידה נכשלה",
      selectElement: "בחר אלמנט",
      selectElementToCapture: "בחר אלמנט ללכידה",
      cancel: "ביטול",
      captureSubmitted: "נשלח ל-Figma",
      sendToFigma: "שלח ל-Figma",
      capturePage: "מסך מלא",
      openFile: "פתח קובץ",
      errorCaptureExpired: "הלכידה פגה. אנא התחל לכידה חדשה.",
      errorCaptureNotFound: "הלכידה לא נמצאה. אנא התחל לכידה חדשה.",
      errorAccessDenied: "הגישה נדחתה. אנא נסה שוב.",
      errorCaptureAlreadySubmitted: "הלכידה כבר נשלחה. אנא התחל לכידה חדשה.",
      errorTimeout: "הבקשה פגה. אנא נסה שוב.",
      errorPageNotResponding: "הלכידה פגה. נסה לשמור על לשונית זו בחזית.",
      copyToClipboard: "העתק ללוח",
      copyInstead: "העתק במקום זאת",
      sendToFigmaFailed: "לא ניתן לשלוח ל-Figma",
    },
    sv: {
      capturing: "Skickar till Figma...",
      capturingForClipboard: "Fångar sidan till urklipp",
      clipboardSuccess: "Kopierat till urklipp",
      openInFigma: "Öppna fil",
      error: "Fångst misslyckades",
      selectElement: "Välj element",
      selectElementToCapture: "Välj ett element att fånga",
      cancel: "Avbryt",
      captureSubmitted: "Skickat till Figma",
      sendToFigma: "Skicka till Figma",
      capturePage: "Hela skärmen",
      openFile: "Öppna fil",
      errorCaptureExpired: "Fångsten har gått ut. Starta en ny fångst.",
      errorCaptureNotFound: "Fångsten hittades inte. Starta en ny fångst.",
      errorAccessDenied: "Åtkomst nekad. Försök igen.",
      errorCaptureAlreadySubmitted: "Fångsten har redan skickats. Starta en ny fångst.",
      errorTimeout: "Begäran tog för lång tid. Försök igen.",
      errorPageNotResponding: "Fångsten tog för lång tid. Försök att hålla denna flik i förgrunden.",
      copyToClipboard: "Kopiera till urklipp",
      copyInstead: "Kopiera istället",
      sendToFigmaFailed: "Kunde inte skicka till Figma",
    },
    da: {
      capturing: "Sender til Figma...",
      capturingForClipboard: "Indfanger side til udklipsholder",
      clipboardSuccess: "Kopieret til udklipsholder",
      openInFigma: "Åbn fil",
      error: "Indfangning mislykkedes",
      selectElement: "Vælg element",
      selectElementToCapture: "Vælg et element at indfange",
      cancel: "Annuller",
      captureSubmitted: "Sendt til Figma",
      sendToFigma: "Send til Figma",
      capturePage: "Hele skærmen",
      openFile: "Åbn fil",
      errorCaptureExpired: "Indfangning udløbet. Start en ny indfangning.",
      errorCaptureNotFound: "Indfangning ikke fundet. Start en ny indfangning.",
      errorAccessDenied: "Adgang nægtet. Prøv igen.",
      errorCaptureAlreadySubmitted: "Indfangning allerede indsendt. Start en ny indfangning.",
      errorTimeout: "Anmodningen udløb. Prøv igen.",
      errorPageNotResponding: "Indfangningen udløb. Prøv at holde denne fane i forgrunden.",
      copyToClipboard: "Kopier til udklipsholder",
      copyInstead: "Kopiér i stedet",
      sendToFigmaFailed: "Kunne ikke sende til Figma",
    },
    no: {
      capturing: "Sender til Figma...",
      capturingForClipboard: "Fanger side til utklippstavle",
      clipboardSuccess: "Kopiert til utklippstavle",
      openInFigma: "Åpne fil",
      error: "Fangst mislyktes",
      selectElement: "Velg element",
      selectElementToCapture: "Velg et element å fange",
      cancel: "Avbryt",
      captureSubmitted: "Sendt til Figma",
      sendToFigma: "Send til Figma",
      capturePage: "Hele skjermen",
      openFile: "Åpne fil",
      errorCaptureExpired: "Fangsten har utløpt. Start en ny fangst.",
      errorCaptureNotFound: "Fangsten ble ikke funnet. Start en ny fangst.",
      errorAccessDenied: "Tilgang nektet. Prøv igjen.",
      errorCaptureAlreadySubmitted: "Fangsten er allerede sendt. Start en ny fangst.",
      errorTimeout: "Forespørselen utløp. Prøv igjen.",
      errorPageNotResponding: "Fangsten utløp. Prøv å holde denne fanen i forgrunnen.",
      copyToClipboard: "Kopier til utklippstavle",
      copyInstead: "Kopier i stedet",
      sendToFigmaFailed: "Kunne ikke sende til Figma",
    },
    fi: {
      capturing: "Lähetetään Figmaan...",
      capturingForClipboard: "Kaapataan sivua leikepöydälle",
      clipboardSuccess: "Kopioitu leikepöydälle",
      openInFigma: "Avaa tiedosto",
      error: "Kaappaus epäonnistui",
      selectElement: "Valitse elementti",
      selectElementToCapture: "Valitse elementti kaapattavaksi",
      cancel: "Peruuta",
      captureSubmitted: "Lähetetty Figmaan",
      sendToFigma: "Lähetä Figmaan",
      capturePage: "Koko näyttö",
      openFile: "Avaa tiedosto",
      errorCaptureExpired: "Kaappaus vanhentunut. Aloita uusi kaappaus.",
      errorCaptureNotFound: "Kaappausta ei löytynyt. Aloita uusi kaappaus.",
      errorAccessDenied: "Pääsy evätty. Yritä uudelleen.",
      errorCaptureAlreadySubmitted: "Kaappaus on jo lähetetty. Aloita uusi kaappaus.",
      errorTimeout: "Pyyntö aikakatkaistiin. Yritä uudelleen.",
      errorPageNotResponding: "Kaappaus aikakatkaistiin. Yritä pitää tämä välilehti etualalla.",
      copyToClipboard: "Kopioi leikepöydälle",
      copyInstead: "Kopioi sen sijaan",
      sendToFigmaFailed: "Ei voitu lähettää Figmaan",
    },
    th: {
      capturing: "กำลังส่งไปยัง Figma...",
      capturingForClipboard: "กำลังจับภาพหน้าไปยังคลิปบอร์ด",
      clipboardSuccess: "คัดลอกไปยังคลิปบอร์ดแล้ว",
      openInFigma: "เปิดไฟล์",
      error: "จับภาพไม่สำเร็จ",
      selectElement: "เลือกองค์ประกอบ",
      selectElementToCapture: "เลือกองค์ประกอบที่จะจับภาพ",
      cancel: "ยกเลิก",
      captureSubmitted: "ส่งไปยัง Figma แล้ว",
      sendToFigma: "ส่งไปยัง Figma",
      capturePage: "ทั้งหน้าจอ",
      openFile: "เปิดไฟล์",
      errorCaptureExpired: "การจับภาพหมดอายุ กรุณาเริ่มการจับภาพใหม่",
      errorCaptureNotFound: "ไม่พบการจับภาพ กรุณาเริ่มการจับภาพใหม่",
      errorAccessDenied: "การเข้าถึงถูกปฏิเสธ กรุณาลองอีกครั้ง",
      errorCaptureAlreadySubmitted: "การจับภาพถูกส่งแล้ว กรุณาเริ่มการจับภาพใหม่",
      errorTimeout: "คำขอหมดเวลา กรุณาลองอีกครั้ง",
      errorPageNotResponding: "การจับภาพหมดเวลา ลองเปิดแท็บนี้ไว้ด้านหน้า",
      copyToClipboard: "คัดลอกไปยังคลิปบอร์ด",
      copyInstead: "คัดลอกแทน",
      sendToFigmaFailed: "ไม่สามารถส่งไปยัง Figma ได้",
    },
    vi: {
      capturing: "Đang gửi đến Figma...",
      capturingForClipboard: "Đang chụp trang vào bộ nhớ tạm",
      clipboardSuccess: "Đã sao chép vào bộ nhớ tạm",
      openInFigma: "Mở tệp",
      error: "Chụp thất bại",
      selectElement: "Chọn phần tử",
      selectElementToCapture: "Chọn một phần tử để chụp",
      cancel: "Hủy",
      captureSubmitted: "Đã gửi đến Figma",
      sendToFigma: "Gửi đến Figma",
      capturePage: "Toàn màn hình",
      openFile: "Mở tệp",
      errorCaptureExpired: "Ảnh chụp đã hết hạn. Vui lòng bắt đầu ảnh chụp mới.",
      errorCaptureNotFound: "Không tìm thấy ảnh chụp. Vui lòng bắt đầu ảnh chụp mới.",
      errorAccessDenied: "Truy cập bị từ chối. Vui lòng thử lại.",
      errorCaptureAlreadySubmitted: "Ảnh chụp đã được gửi. Vui lòng bắt đầu ảnh chụp mới.",
      errorTimeout: "Yêu cầu đã hết thời gian. Vui lòng thử lại.",
      errorPageNotResponding: "Chụp đã hết thời gian. Hãy giữ tab này ở phía trước.",
      copyToClipboard: "Sao chép vào bộ nhớ tạm",
      copyInstead: "Sao chép thay thế",
      sendToFigmaFailed: "Không thể gửi đến Figma",
    },
    id: {
      capturing: "Mengirim ke Figma...",
      capturingForClipboard: "Mengambil halaman ke papan klip",
      clipboardSuccess: "Disalin ke papan klip",
      openInFigma: "Buka file",
      error: "Pengambilan gagal",
      selectElement: "Pilih elemen",
      selectElementToCapture: "Pilih elemen untuk ditangkap",
      cancel: "Batal",
      captureSubmitted: "Terkirim ke Figma",
      sendToFigma: "Kirim ke Figma",
      capturePage: "Seluruh layar",
      openFile: "Buka file",
      errorCaptureExpired: "Tangkapan kedaluwarsa. Silakan mulai tangkapan baru.",
      errorCaptureNotFound: "Tangkapan tidak ditemukan. Silakan mulai tangkapan baru.",
      errorAccessDenied: "Akses ditolak. Silakan coba lagi.",
      errorCaptureAlreadySubmitted: "Tangkapan sudah dikirim. Silakan mulai tangkapan baru.",
      errorTimeout: "Permintaan kedaluwarsa. Silakan coba lagi.",
      errorPageNotResponding: "Tangkapan kedaluwarsa. Coba biarkan tab ini di depan.",
      copyToClipboard: "Salin ke papan klip",
      copyInstead: "Salin saja",
      sendToFigmaFailed: "Tidak dapat mengirim ke Figma",
    },
    hi: {
      capturing: "Figma पर भेजा जा रहा है...",
      capturingForClipboard: "पेज को क्लिपबोर्ड पर कैप्चर किया जा रहा है",
      clipboardSuccess: "क्लिपबोर्ड पर कॉपी किया गया",
      openInFigma: "फ़ाइल खोलें",
      error: "कैप्चर विफल",
      selectElement: "एलिमेंट चुनें",
      selectElementToCapture: "कैप्चर करने के लिए कोई एलिमेंट चुनें",
      cancel: "रद्द करें",
      captureSubmitted: "Figma पर भेजा गया",
      sendToFigma: "Figma पर भेजें",
      capturePage: "पूरी स्क्रीन",
      openFile: "फ़ाइल खोलें",
      errorCaptureExpired: "कैप्चर समाप्त हो गया। कृपया नया कैप्चर शुरू करें।",
      errorCaptureNotFound: "कैप्चर नहीं मिला। कृपया नया कैप्चर शुरू करें।",
      errorAccessDenied: "पहुंच अस्वीकृत। कृपया पुनः प्रयास करें।",
      errorCaptureAlreadySubmitted: "कैप्चर पहले ही सबमिट हो चुका है। कृपया नया कैप्चर शुरू करें।",
      errorTimeout: "अनुरोध का समय समाप्त हो गया। कृपया पुनः प्रयास करें।",
      errorPageNotResponding: "कैप्चर का समय समाप्त हो गया। इस टैब को अग्रभूमि में रखने का प्रयास करें।",
      copyToClipboard: "क्लिपबोर्ड पर कॉपी करें",
      copyInstead: "इसके बजाय कॉपी करें",
      sendToFigmaFailed: "Figma पर नहीं भेजा जा सका",
    },
    cs: {
      capturing: "Odesílání do Figma...",
      capturingForClipboard: "Zachycení stránky do schránky",
      clipboardSuccess: "Zkopírováno do schránky",
      openInFigma: "Otevřít soubor",
      error: "Zachycení selhalo",
      selectElement: "Vybrat prvek",
      selectElementToCapture: "Vyberte prvek k zachycení",
      cancel: "Zrušit",
      captureSubmitted: "Odesláno do Figma",
      sendToFigma: "Odeslat do Figma",
      capturePage: "Celá obrazovka",
      openFile: "Otevřít soubor",
      errorCaptureExpired: "Zachycení vypršelo. Začněte nové zachycení.",
      errorCaptureNotFound: "Zachycení nenalezeno. Začněte nové zachycení.",
      errorAccessDenied: "Přístup odepřen. Zkuste to znovu.",
      errorCaptureAlreadySubmitted: "Zachycení již odesláno. Začněte nové zachycení.",
      errorTimeout: "Požadavek vypršel. Zkuste to znovu.",
      errorPageNotResponding: "Zachycení vypršelo. Zkuste ponechat tuto kartu v popředí.",
      copyToClipboard: "Kopírovat do schránky",
      copyInstead: "Kopírovat místo toho",
      sendToFigmaFailed: "Nepodařilo se odeslat do Figma",
    },
    el: {
      capturing: "Αποστολή στο Figma...",
      capturingForClipboard: "Καταγραφή σελίδας στο πρόχειρο",
      clipboardSuccess: "Αντιγράφηκε στο πρόχειρο",
      openInFigma: "Άνοιγμα αρχείου",
      error: "Η καταγραφή απέτυχε",
      selectElement: "Επιλογή στοιχείου",
      selectElementToCapture: "Επιλέξτε στοιχείο για καταγραφή",
      cancel: "Ακύρωση",
      captureSubmitted: "Απεστάλη στο Figma",
      sendToFigma: "Αποστολή στο Figma",
      capturePage: "Ολόκληρη η οθόνη",
      openFile: "Άνοιγμα αρχείου",
      errorCaptureExpired: "Η καταγραφή έληξε. Ξεκινήστε νέα καταγραφή.",
      errorCaptureNotFound: "Η καταγραφή δεν βρέθηκε. Ξεκινήστε νέα καταγραφή.",
      errorAccessDenied: "Δεν επιτρέπεται η πρόσβαση. Δοκιμάστε ξανά.",
      errorCaptureAlreadySubmitted: "Η καταγραφή έχει ήδη υποβληθεί. Ξεκινήστε νέα καταγραφή.",
      errorTimeout: "Η αίτηση έληξε. Δοκιμάστε ξανά.",
      errorPageNotResponding: "Η καταγραφή έληξε. Δοκιμάστε να κρατήσετε αυτή την καρτέλα στο προσκήνιο.",
      copyToClipboard: "Αντιγραφή στο πρόχειρο",
      copyInstead: "Αντιγραφή αντ' αυτού",
      sendToFigmaFailed: "Δεν ήταν δυνατή η αποστολή στο Figma",
    },
    ro: {
      capturing: "Se trimite către Figma...",
      capturingForClipboard: "Se capturează pagina în clipboard",
      clipboardSuccess: "Copiat în clipboard",
      openInFigma: "Deschide fișier",
      error: "Capturarea a eșuat",
      selectElement: "Selectați element",
      selectElementToCapture: "Selectați un element pentru captură",
      cancel: "Anulează",
      captureSubmitted: "Trimis către Figma",
      sendToFigma: "Trimite către Figma",
      capturePage: "Ecran complet",
      openFile: "Deschide fișier",
      errorCaptureExpired: "Captura a expirat. Începeți o nouă captură.",
      errorCaptureNotFound: "Captura nu a fost găsită. Începeți o nouă captură.",
      errorAccessDenied: "Acces refuzat. Încercați din nou.",
      errorCaptureAlreadySubmitted: "Captura a fost deja trimisă. Începeți o nouă captură.",
      errorTimeout: "Cererea a expirat. Încercați din nou.",
      errorPageNotResponding: "Captura a expirat. Încercați să păstrați această filă în prim-plan.",
      copyToClipboard: "Copiază în clipboard",
      copyInstead: "Copiați în schimb",
      sendToFigmaFailed: "Nu s-a putut trimite către Figma",
    },
    hu: {
      capturing: "Küldés a Figmába...",
      capturingForClipboard: "Oldal rögzítése vágólapra",
      clipboardSuccess: "Vágólapra másolva",
      openInFigma: "Fájl megnyitása",
      error: "Rögzítés sikertelen",
      selectElement: "Elem kiválasztása",
      selectElementToCapture: "Válasszon egy elemet a rögzítéshez",
      cancel: "Mégse",
      captureSubmitted: "Elküldve a Figmába",
      sendToFigma: "Küldés a Figmába",
      capturePage: "Teljes képernyő",
      openFile: "Fájl megnyitása",
      errorCaptureExpired: "A rögzítés lejárt. Indítson új rögzítést.",
      errorCaptureNotFound: "A rögzítés nem található. Indítson új rögzítést.",
      errorAccessDenied: "Hozzáférés megtagadva. Próbálja újra.",
      errorCaptureAlreadySubmitted: "A rögzítés már elküldve. Indítson új rögzítést.",
      errorTimeout: "A kérés időtúllépése. Próbálja újra.",
      errorPageNotResponding: "A rögzítés időtúllépése. Próbálja az előtérben tartani ezt a fület.",
      copyToClipboard: "Másolás vágólapra",
      copyInstead: "Másolás helyette",
      sendToFigmaFailed: "Nem sikerült elküldeni a Figmába",
    },
    uk: {
      capturing: "Надсилання до Figma...",
      capturingForClipboard: "Захоплення сторінки в буфер обміну",
      clipboardSuccess: "Скопійовано в буфер обміну",
      openInFigma: "Відкрити файл",
      error: "Помилка захоплення",
      selectElement: "Вибрати елемент",
      selectElementToCapture: "Виберіть елемент для захоплення",
      cancel: "Скасувати",
      captureSubmitted: "Надіслано до Figma",
      sendToFigma: "Надіслати до Figma",
      capturePage: "Весь екран",
      openFile: "Відкрити файл",
      errorCaptureExpired: "Захоплення закінчилось. Почніть нове захоплення.",
      errorCaptureNotFound: "Захоплення не знайдено. Почніть нове захоплення.",
      errorAccessDenied: "Доступ заборонено. Спробуйте ще раз.",
      errorCaptureAlreadySubmitted: "Захоплення вже надіслано. Почніть нове захоплення.",
      errorTimeout: "Час очікування запиту вичерпано. Спробуйте ще раз.",
      errorPageNotResponding: "Час захоплення вичерпано. Спробуйте тримати цю вкладку на передньому плані.",
      copyToClipboard: "Копіювати в буфер обміну",
      copyInstead: "Скопіювати натомість",
      sendToFigmaFailed: "Не вдалося надіслати до Figma",
    },
    ca: {
      capturing: "Enviant a Figma...",
      capturingForClipboard: "Capturant la pàgina al porta-retalls",
      clipboardSuccess: "Copiat al porta-retalls",
      openInFigma: "Obre el fitxer",
      error: "Error en la captura",
      selectElement: "Selecciona l'element",
      selectElementToCapture: "Seleccioneu un element per capturar",
      cancel: "Cancel·la",
      captureSubmitted: "Enviat a Figma",
      sendToFigma: "Envia a Figma",
      capturePage: "Pantalla sencera",
      openFile: "Obre el fitxer",
      errorCaptureExpired: "La captura ha caducat. Inicieu una nova captura.",
      errorCaptureNotFound: "No s'ha trobat la captura. Inicieu una nova captura.",
      errorAccessDenied: "Accés denegat. Torneu-ho a provar.",
      errorCaptureAlreadySubmitted: "La captura ja s'ha enviat. Inicieu una nova captura.",
      errorTimeout: "La sol·licitud ha caducat. Torneu-ho a provar.",
      errorPageNotResponding: "La captura ha caducat. Intenteu mantenir aquesta pestanya en primer pla.",
      copyToClipboard: "Copia al porta-retalls",
      copyInstead: "Copia en lloc d'això",
      sendToFigmaFailed: "No s'ha pogut enviar a Figma",
    },
    sk: {
      capturing: "Odosielanie do Figma...",
      capturingForClipboard: "Zachytávanie stránky do schránky",
      clipboardSuccess: "Skopírované do schránky",
      openInFigma: "Otvoriť súbor",
      error: "Zachytávanie zlyhalo",
      selectElement: "Vybrať prvok",
      selectElementToCapture: "Vyberte prvok na zachytenie",
      cancel: "Zrušiť",
      captureSubmitted: "Odoslané do Figma",
      sendToFigma: "Odoslať do Figma",
      capturePage: "Celá obrazovka",
      openFile: "Otvoriť súbor",
      errorCaptureExpired: "Zachytenie vypršalo. Začnite nové zachytenie.",
      errorCaptureNotFound: "Zachytenie sa nenašlo. Začnite nové zachytenie.",
      errorAccessDenied: "Prístup zamietnutý. Skúste to znova.",
      errorCaptureAlreadySubmitted: "Zachytenie už bolo odoslané. Začnite nové zachytenie.",
      errorTimeout: "Požiadavka vypršala. Skúste to znova.",
      errorPageNotResponding: "Zachytenie vypršalo. Skúste ponechať túto kartu v popredí.",
      copyToClipboard: "Kopírovať do schránky",
      copyInstead: "Kopírovať namiesto toho",
      sendToFigmaFailed: "Nepodarilo sa odoslať do Figma",
    },
    bg: {
      capturing: "Изпращане към Figma...",
      capturingForClipboard: "Заснемане на страницата в клипборда",
      clipboardSuccess: "Копирано в клипборда",
      openInFigma: "Отвори файл",
      error: "Заснемането неуспешно",
      selectElement: "Избери елемент",
      selectElementToCapture: "Изберете елемент за заснемане",
      cancel: "Отказ",
      captureSubmitted: "Изпратено към Figma",
      sendToFigma: "Изпрати към Figma",
      capturePage: "Цял екран",
      openFile: "Отвори файл",
      errorCaptureExpired: "Заснемането изтече. Започнете ново заснемане.",
      errorCaptureNotFound: "Заснемането не е намерено. Започнете ново заснемане.",
      errorAccessDenied: "Достъпът е отказан. Опитайте отново.",
      errorCaptureAlreadySubmitted: "Заснемането вече е изпратено. Започнете ново заснемане.",
      errorTimeout: "Заявката изтече. Опитайте отново.",
      errorPageNotResponding: "Заснемането изтече. Опитайте да задържите този раздел на преден план.",
      copyToClipboard: "Копиране в клипборда",
      copyInstead: "Копирай вместо",
      sendToFigmaFailed: "Неуспешно изпращане към Figma",
    },
    hr: {
      capturing: "Slanje u Figma...",
      capturingForClipboard: "Snimanje stranice u međuspremnik",
      clipboardSuccess: "Kopirano u međuspremnik",
      openInFigma: "Otvori datoteku",
      error: "Snimanje neuspješno",
      selectElement: "Odaberi element",
      selectElementToCapture: "Odaberite element za snimanje",
      cancel: "Odustani",
      captureSubmitted: "Poslano u Figma",
      sendToFigma: "Pošalji u Figma",
      capturePage: "Cijeli zaslon",
      openFile: "Otvori datoteku",
      errorCaptureExpired: "Snimanje je isteklo. Pokrenite novo snimanje.",
      errorCaptureNotFound: "Snimanje nije pronađeno. Pokrenite novo snimanje.",
      errorAccessDenied: "Pristup odbijen. Pokušajte ponovo.",
      errorCaptureAlreadySubmitted: "Snimanje je već poslano. Pokrenite novo snimanje.",
      errorTimeout: "Zahtjev je istekao. Pokušajte ponovo.",
      errorPageNotResponding: "Snimanje je isteklo. Pokušajte zadržati ovu karticu u prvom planu.",
      copyToClipboard: "Kopiraj u međuspremnik",
      copyInstead: "Kopiraj umjesto",
      sendToFigmaFailed: "Nije moguće poslati u Figma",
    },
    sr: {
      capturing: "Слање у Figma...",
      capturingForClipboard: "Снимање странице у clipboard",
      clipboardSuccess: "Копирано у clipboard",
      openInFigma: "Отвори фајл",
      error: "Снимање неуспешно",
      selectElement: "Изабери елемент",
      selectElementToCapture: "Изаберите елемент за снимање",
      cancel: "Откажи",
      captureSubmitted: "Послато у Figma",
      sendToFigma: "Пошаљи у Figma",
      capturePage: "Цео екран",
      openFile: "Отвори фајл",
      errorCaptureExpired: "Снимање је истекло. Покрените ново снимање.",
      errorCaptureNotFound: "Снимање није пронађено. Покрените ново снимање.",
      errorAccessDenied: "Приступ одбијен. Покушајте поново.",
      errorCaptureAlreadySubmitted: "Снимање је већ послато. Покрените ново снимање.",
      errorTimeout: "Захтев је истекао. Покушајте поново.",
      errorPageNotResponding: "Снимање је истекло. Покушајте да задржите ову картицу у првом плану.",
      copyToClipboard: "Копирај у clipboard",
      copyInstead: "Копирај уместо",
      sendToFigmaFailed: "Није могуће послати у Figma",
    },
    sl: {
      capturing: "Pošiljanje v Figma...",
      capturingForClipboard: "Zajemanje strani v odložišče",
      clipboardSuccess: "Kopirano v odložišče",
      openInFigma: "Odpri datoteko",
      error: "Zajemanje ni uspelo",
      selectElement: "Izberi element",
      selectElementToCapture: "Izberite element za zajem",
      cancel: "Prekliči",
      captureSubmitted: "Poslano v Figma",
      sendToFigma: "Pošlji v Figma",
      capturePage: "Celoten zaslon",
      openFile: "Odpri datoteko",
      errorCaptureExpired: "Zajem je potekel. Začnite nov zajem.",
      errorCaptureNotFound: "Zajema ni mogoče najti. Začnite nov zajem.",
      errorAccessDenied: "Dostop zavrnjen. Poskusite znova.",
      errorCaptureAlreadySubmitted: "Zajem je že poslan. Začnite nov zajem.",
      errorTimeout: "Zahteva je potekla. Poskusite znova.",
      errorPageNotResponding: "Zajem je potekel. Poskusite obdržati ta zavihek v ospredju.",
      copyToClipboard: "Kopiraj v odložišče",
      copyInstead: "Kopiraj namesto",
      sendToFigmaFailed: "Ni bilo mogoče poslati v Figma",
    },
    lt: {
      capturing: "Siunčiama į Figma...",
      capturingForClipboard: "Puslapio fiksavimas į iškarpinę",
      clipboardSuccess: "Nukopijuota į iškarpinę",
      openInFigma: "Atidaryti failą",
      error: "Fiksavimas nepavyko",
      selectElement: "Pasirinkti elementą",
      selectElementToCapture: "Pasirinkite elementą fiksuoti",
      cancel: "Atšaukti",
      captureSubmitted: "Išsiųsta į Figma",
      sendToFigma: "Siųsti į Figma",
      capturePage: "Visas ekranas",
      openFile: "Atidaryti failą",
      errorCaptureExpired: "Fiksavimas baigėsi. Pradėkite naują fiksavimą.",
      errorCaptureNotFound: "Fiksavimas nerastas. Pradėkite naują fiksavimą.",
      errorAccessDenied: "Prieiga uždrausta. Bandykite dar kartą.",
      errorCaptureAlreadySubmitted: "Fiksavimas jau pateiktas. Pradėkite naują fiksavimą.",
      errorTimeout: "Užklausa baigėsi. Bandykite dar kartą.",
      errorPageNotResponding: "Fiksavimas baigėsi. Bandykite laikyti šią kortelę priekyje.",
      copyToClipboard: "Kopijuoti į iškarpinę",
      copyInstead: "Kopijuoti vietoj",
      sendToFigmaFailed: "Nepavyko išsiųsti į Figma",
    },
    lv: {
      capturing: "Sūta uz Figma...",
      capturingForClipboard: "Lapas tveršana starpliktuvē",
      clipboardSuccess: "Nokopēts starpliktuvē",
      openInFigma: "Atvērt failu",
      error: "Tveršana neizdevās",
      selectElement: "Izvēlēties elementu",
      selectElementToCapture: "Izvēlieties elementu tveršanai",
      cancel: "Atcelt",
      captureSubmitted: "Nosūtīts uz Figma",
      sendToFigma: "Sūtīt uz Figma",
      capturePage: "Viss ekrāns",
      openFile: "Atvērt failu",
      errorCaptureExpired: "Tveršana beidzās. Sāciet jaunu tveršanu.",
      errorCaptureNotFound: "Tveršana nav atrasta. Sāciet jaunu tveršanu.",
      errorAccessDenied: "Piekļuve liegta. Mēģiniet vēlreiz.",
      errorCaptureAlreadySubmitted: "Tveršana jau iesniegta. Sāciet jaunu tveršanu.",
      errorTimeout: "Pieprasījuma laiks beidzās. Mēģiniet vēlreiz.",
      errorPageNotResponding: "Tveršanas laiks beidzās. Mēģiniet turēt šo cilni priekšplānā.",
      copyToClipboard: "Kopēt starpliktuvē",
      copyInstead: "Kopēt tā vietā",
      sendToFigmaFailed: "Neizdevās nosūtīt uz Figma",
    },
    et: {
      capturing: "Saatmine Figmasse...",
      capturingForClipboard: "Lehe jäädvustamine lõikelauale",
      clipboardSuccess: "Kopeeritud lõikelauale",
      openInFigma: "Ava fail",
      error: "Jäädvustamine ebaõnnestus",
      selectElement: "Vali element",
      selectElementToCapture: "Valige jäädvustatav element",
      cancel: "Tühista",
      captureSubmitted: "Saadetud Figmasse",
      sendToFigma: "Saada Figmasse",
      capturePage: "Terve ekraan",
      openFile: "Ava fail",
      errorCaptureExpired: "Jäädvustus aegus. Alustage uut jäädvustust.",
      errorCaptureNotFound: "Jäädvustust ei leitud. Alustage uut jäädvustust.",
      errorAccessDenied: "Juurdepääs keelatud. Proovige uuesti.",
      errorCaptureAlreadySubmitted: "Jäädvustus on juba esitatud. Alustage uut jäädvustust.",
      errorTimeout: "Päringu aeg lõppes. Proovige uuesti.",
      errorPageNotResponding: "Jäädvustamise aeg lõppes. Proovige hoida see vahekaart esiplaanil.",
      copyToClipboard: "Kopeeri lõikelauale",
      copyInstead: "Kopeeri selle asemel",
      sendToFigmaFailed: "Ei saanud Figmasse saata",
    },
    ms: {
      capturing: "Menghantar ke Figma...",
      capturingForClipboard: "Menangkap halaman ke papan klip",
      clipboardSuccess: "Disalin ke papan klip",
      openInFigma: "Buka fail",
      error: "Penangkapan gagal",
      selectElement: "Pilih elemen",
      selectElementToCapture: "Pilih elemen untuk ditangkap",
      cancel: "Batal",
      captureSubmitted: "Dihantar ke Figma",
      sendToFigma: "Hantar ke Figma",
      capturePage: "Seluruh skrin",
      openFile: "Buka fail",
      errorCaptureExpired: "Tangkapan tamat tempoh. Sila mulakan tangkapan baru.",
      errorCaptureNotFound: "Tangkapan tidak ditemui. Sila mulakan tangkapan baru.",
      errorAccessDenied: "Akses ditolak. Sila cuba lagi.",
      errorCaptureAlreadySubmitted: "Tangkapan sudah dihantar. Sila mulakan tangkapan baru.",
      errorTimeout: "Permintaan tamat masa. Sila cuba lagi.",
      errorPageNotResponding: "Tangkapan tamat masa. Cuba kekalkan tab ini di latar depan.",
      copyToClipboard: "Salin ke papan klip",
      copyInstead: "Salin sebaliknya",
      sendToFigmaFailed: "Tidak dapat menghantar ke Figma",
    },
    tl: {
      capturing: "Ipinapadala sa Figma...",
      capturingForClipboard: "Kinukuha ang pahina sa clipboard",
      clipboardSuccess: "Nakopya sa clipboard",
      openInFigma: "Buksan ang file",
      error: "Nabigo ang pagkuha",
      selectElement: "Pumili ng elemento",
      selectElementToCapture: "Pumili ng elemento na kukunin",
      cancel: "Ikansela",
      captureSubmitted: "Naipadala sa Figma",
      sendToFigma: "Ipadala sa Figma",
      capturePage: "Buong screen",
      openFile: "Buksan ang file",
      errorCaptureExpired: "Nag-expire na ang pagkuha. Magsimula ng bagong pagkuha.",
      errorCaptureNotFound: "Hindi natagpuan ang pagkuha. Magsimula ng bagong pagkuha.",
      errorAccessDenied: "Tinanggihan ang access. Pakisubukang muli.",
      errorCaptureAlreadySubmitted: "Naisumite na ang pagkuha. Magsimula ng bagong pagkuha.",
      errorTimeout: "Nag-expire ang kahilingan. Pakisubukang muli.",
      errorPageNotResponding: "Nag-expire ang pagkuha. Subukang panatilihin ang tab na ito sa harapan.",
      copyToClipboard: "Kopyahin sa clipboard",
      copyInstead: "Kopyahin na lang",
      sendToFigmaFailed: "Hindi maipadala sa Figma",
    },
  };

  function normalizeLang(raw) {
    const s = raw.toLowerCase().trim();
    if (!s) return "en";
    if (s.startsWith("zh-tw") || s.startsWith("zh-hant")) return "zh-tw";
    if (s.startsWith("zh")) return "zh";
    if (s.startsWith("ko")) return "ko";
    if (s.startsWith("es")) return "es";
    if (s.startsWith("pt")) return "pt";
    if (s === "nb" || s === "nn" || s.startsWith("nb-") || s.startsWith("nn-")) return "no";
    const base = s.split("-")[0];
    return base != null ? base : "en";
  }

  function detectCaptureLocale() {
    if (document.documentElement.lang) return normalizeLang(document.documentElement.lang);
    const metaHttp = document.querySelector('meta[http-equiv="content-language"]');
    if (metaHttp && metaHttp.getAttribute("content")) return normalizeLang(metaHttp.getAttribute("content"));
    const metaLang = document.querySelector('meta[name="language"]');
    if (metaLang && metaLang.getAttribute("content")) return normalizeLang(metaLang.getAttribute("content"));
    if (typeof navigator !== "undefined" && navigator.language) return normalizeLang(navigator.language);
    return "en";
  }

  function msg(key) {
    const lang = detectCaptureLocale();
    return CAPTURE_I18N[lang] && CAPTURE_I18N[lang][key] ? CAPTURE_I18N[lang][key] : CAPTURE_I18N.en[key] || key;
  }

  const UI_THEME = {
    bg: "#2c2c2c",
    text: "rgba(255, 255, 255, 0.9)",
    textOnBrand: "#fff",
    brand: "#9E31FC",
    brandBg: "rgba(158, 49, 252, 0.15)",
    brandHover: "#3db8ff",
    brandPressed: "#9E31FC",
    success: "rgba(255, 255, 255, 0.9)",
    error: "#f24822",
    border: "rgba(255, 255, 255, 0.1)",
    secondaryHover: "rgba(255, 255, 255, 0.1)",
    secondaryPressed: "rgba(255, 255, 255, 0.15)",
    tooltipShadow: "0 2px 8px rgba(0,0,0,0.3)",
    fontFamily: '"Geist","Inter",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif',
    fontSize: "12px",
    fontWeight: "500",
    lineHeight: "16px",
    letterSpacing: "0.005em",
    toolbarHeight: "40px",
    toolbarBorderRadius: "13px",
    buttonHeight: "24px",
    buttonBorderRadius: "5px",
    tooltipBorderRadius: "4px",
    highlightBorderRadius: "4px",
  };

  const ICONS = {
    "icon.24.spinner": {
      path: "M15.333 7.011a6 6 0 0 0-2.834-.99A.534.534 0 0 1 12 5.5c0-.276.224-.502.5-.482A7 7 0 1 1 5.017 12.5.473.473 0 0 1 5.5 12c.276 0 .498.224.52.5a6 6 0 1 0 9.313-5.489",
      fillRule: "evenodd",
    },
    "icon.24.check": {
      path: "M15.584 7.722a.5.5 0 0 1 .832.555l-5 7.5a.502.502 0 0 1-.77.076l-3-3a.5.5 0 0 1 .708-.707l2.568 2.569z",
    },
    "icon.24.warning": {
      path: "m10.257 6.059-5.04 8.96C4.467 16.352 5.43 18 6.96 18h10.08c1.53 0 2.493-1.646 1.743-2.98l-5.04-8.96c-.764-1.36-2.722-1.36-3.486 0m.871.49-5.04 8.96A1 1 0 0 0 6.96 17h10.08a1 1 0 0 0 .872-1.49l-5.04-8.96a1 1 0 0 0-1.744 0M12 8.5a.5.5 0 0 1 .5.5v3.5a.5.5 0 1 1-1 0V9a.5.5 0 0 1 .5-.5m.75 6.254a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0",
      fillRule: "evenodd",
    },
    "icon.24.close.large": {
      path: "M17.354 6.646a.5.5 0 0 1 0 .708L12.707 12l4.647 4.646a.5.5 0 0 1-.708.708L12 12.707l-4.646 4.647a.5.5 0 0 1-.708-.708L11.293 12 6.646 7.354a.5.5 0 0 1 .708-.707L12 11.293l4.646-4.647a.5.5 0 0 1 .708 0",
      fillRule: "evenodd",
    },
    "icon.24.browser": {
      path: "M17 6a2 2 0 0 1 2 2v8l-.01.204a2 2 0 0 1-1.786 1.785L17 18H7l-.204-.01a2 2 0 0 1-1.785-1.786L5 16V8a2 2 0 0 1 2-2zM6 16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5H6zm1-9a1 1 0 0 0-.995.897L6 8v2h12V8a1 1 0 0 0-1-1zm.5 1a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1m2 0a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1",
    },
    "icon.24.interaction.click": {
      path: "M9.321 5.532a.5.5 0 0 1 .653.27l.777 1.876c.102.245-.039.524-.285.626s-.537.002-.639-.244L9.05 6.186a.5.5 0 0 1 .271-.654m-1.26 4.295L6.186 9.05a.5.5 0 0 0-.383.924l1.875.777c.246.101.524-.04.626-.285.102-.246.003-.537-.243-.64m-.383 3.422-1.875.776a.5.5 0 1 0 .383.924l1.875-.777c.246-.102.345-.393.243-.639s-.38-.386-.626-.284m2.149 2.69-.777 1.874a.5.5 0 0 0 .924.383l.777-1.875c.102-.245-.04-.524-.285-.626s-.537-.002-.639.244m6.495-5.188 1.874-.777a.5.5 0 1 0-.382-.924l-1.875.777c-.246.101-.346.393-.244.639s.381.386.627.285m-2.15-2.69.777-1.875a.5.5 0 1 0-.924-.383l-.776 1.875c-.102.245.039.524.284.626.246.102.538.002.64-.244m-1.82 3.002a1 1 0 0 0-1.288 1.288l2.25 6a1 1 0 0 0 1.906-.109l.605-2.418 2.418-.604a1 1 0 0 0 .108-1.907zm3.94 3.614L15 15l-.323 1.29L14.25 18l-.618-1.65-1.166-3.108L12 12l1.243.466 3.108 1.165L18 14.25z",
      fillRule: "evenodd",
    },
    "icon.24.new.tab": {
      path: "M9.5 6a.5.5 0 0 1 0 1h-2a.5.5 0 0 0-.5.5v9a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5v-2a.5.5 0 0 1 1 0v2a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6zm8 0a.5.5 0 0 1 .5.5v5a.5.5 0 0 1-1 0V7.707l-4.146 4.147a.5.5 0 1 1-.707-.707L16.293 7H12.5a.5.5 0 0 1 0-1z",
    },
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const PREFS_KEY = "figma.capturePreferences";
  const TOOLBAR_HOST_ID = "__figma_capture_toolbar_host__";
  const SUBMIT_TIMEOUT_MS = 60000;
  const isCaptureCombo = (ev) => ev.key === "Enter" && (ev.metaKey || ev.ctrlKey);
  const assignCss = (el, styles) => Object.assign(el.style, styles);

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  function savePrefs(patch) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(Object.assign({}, loadPrefs(), patch)));
    } catch (_) {}
  }

  function buildIcon(name, fill, spinning = false) {
    const spec = ICONS[name];
    if (!spec) throw new Error(`Unknown icon: ${name}`);
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    assignCss(svg, { width: "24px", height: "24px", flexShrink: "0", animation: spinning ? "spin 1s linear infinite" : "" });
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", spec.path);
    p.setAttribute("fill", fill);
    if (spec.fillRule) {
      p.setAttribute("fill-rule", spec.fillRule);
      p.setAttribute("clip-rule", spec.fillRule);
    }
    svg.appendChild(p);
    return svg;
  }

  function buildActionButton(text, onClick, variant = "primary", disabled = false, loading = false) {
    const wrap = document.createElement("div");
    assignCss(wrap, { display: "flex", alignItems: "center", alignSelf: "stretch", marginLeft: "8px" });
    const btn = document.createElement("button");
    btn.textContent = text;
    const isPrim = variant === "primary";
    const hoverBg = isPrim ? UI_THEME.brandHover : UI_THEME.secondaryHover;
    const pressBg = isPrim ? UI_THEME.brandPressed : UI_THEME.secondaryPressed;
    const baseBg = isPrim ? UI_THEME.brand : "transparent";
    assignCss(btn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      height: UI_THEME.buttonHeight,
      padding: "0 8px",
      border: isPrim ? "none" : `1px solid ${UI_THEME.border}`,
      borderRadius: UI_THEME.buttonBorderRadius,
      background: baseBg,
      color: isPrim ? UI_THEME.textOnBrand : UI_THEME.text,
      fontFamily: "inherit",
      fontSize: "inherit",
      fontWeight: "inherit",
      lineHeight: "inherit",
      letterSpacing: "inherit",
      cursor: disabled || loading ? "default" : "pointer",
      whiteSpace: "nowrap",
      transition: "background .1s",
      opacity: disabled ? "0.5" : "1",
    });
    if (disabled || loading) {
      btn.disabled = true;
    } else {
      btn.onmouseenter = () => (btn.style.background = hoverBg);
      btn.onmouseleave = () => (btn.style.background = baseBg);
      btn.onmousedown = () => (btn.style.background = pressBg);
      btn.onmouseup = () => (btn.style.background = hoverBg);
      btn.onclick = onClick;
    }
    wrap.appendChild(btn);
    return wrap;
  }

  function buildIconTextBtn(iconName, labelText, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-icon-button", "");
    const icon = buildIcon(iconName, UI_THEME.text);
    const label = document.createElement("span");
    label.textContent = labelText;
    label.setAttribute("data-toolbar-label", "");
    assignCss(label, { marginLeft: "4px" });
    btn.appendChild(icon);
    btn.appendChild(label);
    assignCss(btn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      height: UI_THEME.buttonHeight,
      padding: "0 8px 0 4px",
      border: "none",
      borderRadius: UI_THEME.buttonBorderRadius,
      background: "transparent",
      color: UI_THEME.text,
      fontFamily: "inherit",
      fontSize: "inherit",
      fontWeight: "inherit",
      lineHeight: "inherit",
      letterSpacing: "inherit",
      cursor: "pointer",
      whiteSpace: "nowrap",
      transition: "background .1s",
    });
    btn.onmouseenter = () => (btn.style.background = UI_THEME.secondaryHover);
    btn.onmouseleave = () => (btn.style.background = "transparent");
    btn.onmousedown = () => (btn.style.background = UI_THEME.secondaryPressed);
    btn.onmouseup = () => (btn.style.background = UI_THEME.secondaryHover);
    btn.onclick = onClick;
    return btn;
  }

  function buildCloseBtn(onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", msg("cancel"));
    btn.appendChild(buildIcon("icon.24.close.large", UI_THEME.text));
    assignCss(btn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: UI_THEME.buttonHeight,
      height: UI_THEME.buttonHeight,
      padding: "0",
      border: "none",
      borderRadius: UI_THEME.buttonBorderRadius,
      background: "transparent",
      color: UI_THEME.text,
      cursor: "pointer",
      transition: "background .1s",
      marginLeft: "8px",
    });
    btn.onmouseenter = () => (btn.style.background = UI_THEME.secondaryHover);
    btn.onmouseleave = () => (btn.style.background = "transparent");
    btn.onmousedown = () => (btn.style.background = UI_THEME.secondaryPressed);
    btn.onmouseup = () => (btn.style.background = UI_THEME.secondaryHover);
    btn.onclick = onClick;
    return btn;
  }

  function buildToolbarSeparator() {
    const div = document.createElement("div");
    assignCss(div, { width: "1px", alignSelf: "stretch", background: UI_THEME.border, flexShrink: "0" });
    return div;
  }

  // Toolbar singleton state for the native Figma `#figmacapture` flow
  let tbHost = null;
  let tbShadow = null;
  let tbBar = null;
  let tbDragWrap = null;
  let tbRemoveTimer = null;
  let tbSpringRaf = null;
  let tbResizeRaf = null;
  let tbSwapState = null;
  let dockPos = "top";
  let isDragging = false;
  let startClientX = 0;
  let startClientY = 0;
  let startCenterX = 0;
  let startTopY = 0;
  let curCenterX = 0;
  let curTopY = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocityY = 0;
  let isIdleToolbar = false;
  let activeEscapeHandler = null;
  let activeCaptureHandler = null;
  let lastEscTs = 0;

  function stopPendingSwap() {
    if (!tbSwapState) return;
    clearTimeout(tbSwapState.timeoutId);
    tbSwapState.cleanup();
  }

  function swapToolbarContents(toolbar, _shadow, newChildren, opts) {
    stopPendingSwap();
    if (toolbar.childNodes.length === 0) {
      if (opts && opts.minWidth) toolbar.style.minWidth = opts.minWidth;
      toolbar.replaceChildren(...newChildren);
      return;
    }

    const oldW = toolbar.getBoundingClientRect().width;
    const oldRect = toolbar.getBoundingClientRect();
    const exiting = Array.from(toolbar.children).map((el) => ({
      el,
      rect: el.getBoundingClientRect(),
      role: el.getAttribute("data-toolbar-role"),
    }));

    const minW = (opts && opts.minWidth) != null ? opts.minWidth : "";
    toolbar.style.minWidth = minW;
    toolbar.style.width = "max-content";
    toolbar.replaceChildren(...newChildren);
    const targetW = toolbar.getBoundingClientRect().width;
    toolbar.style.transition = "none";
    toolbar.style.minWidth = "0";
    toolbar.style.width = `${oldW}px`;

    const exitWraps = exiting.map(({ el, rect, role }) => {
      const wrap = document.createElement("div");
      assignCss(wrap, {
        position: "absolute",
        top: `${rect.top - oldRect.top}px`,
        left: `${rect.left - oldRect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        pointerEvents: "none",
      });
      wrap.appendChild(el);
      if (role) wrap.setAttribute("data-exit-role", role);
      toolbar.appendChild(wrap);
      return wrap;
    });

    const exitSet = new Set(exitWraps);
    const entering = Array.from(toolbar.children).filter((c) => !exitSet.has(c));
    for (const c of entering) {
      c.style.transition = "none";
      c.style.opacity = "0";
      if (c.getAttribute("data-toolbar-role") === "icon") c.style.transform = "translateY(12px)";
    }

    void toolbar.offsetWidth;
    const ease = "cubic-bezier(0.15, 1, 0.4, 1)";
    const tx = `opacity 300ms ${ease}, transform 300ms ${ease}`;
    toolbar.style.transition = `width 300ms ${ease}`;
    toolbar.style.width = `${targetW}px`;

    for (const w of exitWraps) {
      w.style.transition = tx;
      w.style.opacity = "0";
      if (w.getAttribute("data-exit-role") === "icon") w.style.transform = "translateY(-12px)";
    }
    for (const c of entering) {
      c.style.transition = tx;
      c.style.opacity = "1";
      c.style.transform = "";
    }

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      exitWraps.forEach((w) => w.remove());
      entering.forEach((c) => {
        c.style.transition = "";
        c.style.opacity = "";
        c.style.transform = "";
      });
      toolbar.style.width = "max-content";
      toolbar.style.transition = "";
      toolbar.style.minWidth = minW;
      tbSwapState = null;
    };
    const timeoutId = setTimeout(cleanup, 350);
    toolbar.addEventListener("transitionend", function onEnd(ev) {
      if (ev.propertyName === "width" && ev.target === toolbar) {
        toolbar.removeEventListener("transitionend", onEnd);
        clearTimeout(timeoutId);
        cleanup();
      }
    });
    tbSwapState = { overlays: exitWraps, newChildren: entering, cleanup, timeoutId };
  }

  function positionToolbarDock(el, pos) {
    if (pos === "top") { el.style.top = "16px"; el.style.bottom = ""; }
    else { el.style.top = ""; el.style.bottom = "16px"; }
  }

  function syncToolbarCompactMode() {
    if (!isIdleToolbar || !tbBar) return;
    const compact = window.innerWidth < 540;
    tbBar.querySelectorAll("[data-toolbar-label]").forEach((el) => (el.style.display = compact ? "none" : ""));
    tbBar.querySelectorAll("[data-icon-button]").forEach((el) => (el.style.padding = compact ? "0 4px" : "0 8px 0 4px"));
    tbBar.style.minWidth = compact ? "265px" : "490px";
  }

  function onToolbarResize() {
    if (isDragging || !tbDragWrap) return;
    if (tbResizeRaf !== null) cancelAnimationFrame(tbResizeRaf);
    tbResizeRaf = requestAnimationFrame(() => {
      tbResizeRaf = null;
      if (!tbDragWrap) return;
      if (tbSpringRaf) {
        cancelAnimationFrame(tbSpringRaf);
        tbSpringRaf = null;
      }
      tbDragWrap.style.left = "50%";
      tbDragWrap.style.transform = "translateX(-50%)";
      positionToolbarDock(tbDragWrap, dockPos);
      syncToolbarCompactMode();
    });
  }

  function onToolbarKeyDown(ev) {
    if (ev.key === "Escape" && activeEscapeHandler) {
      const now = Date.now();
      if (now - lastEscTs < 500) {
        ev.preventDefault();
        ev.stopPropagation();
        activeEscapeHandler();
      } else {
        lastEscTs = now;
      }
    } else if (isCaptureCombo(ev) && isIdleToolbar && activeCaptureHandler) {
      ev.preventDefault();
      ev.stopPropagation();
      activeCaptureHandler();
    }
  }

  function onDragStart(ev) {
    if (!tbDragWrap) return;
    const target = ev.target;
    if (target.tagName === "BUTTON" || target.closest("button")) return;
    isDragging = true;
    startClientX = "touches" in ev && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
    startClientY = "touches" in ev && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
    const r = tbDragWrap.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    startCenterX = cx;
    startTopY = r.top;
    curCenterX = cx;
    curTopY = r.top;
    lastY = startClientY;
    lastTime = performance.now();
    velocityY = 0;
    if (tbSpringRaf) { cancelAnimationFrame(tbSpringRaf); tbSpringRaf = null; }
    tbDragWrap.style.left = `${cx}px`;
    tbDragWrap.style.top = `${r.top}px`;
    tbDragWrap.style.bottom = "";
    tbDragWrap.style.transform = "translateX(-50%)";
    tbDragWrap.style.cursor = "grabbing";
    tbDragWrap.style.transition = "none";
    ev.preventDefault();
  }

  function onDragMove(ev) {
    if (!isDragging || !tbDragWrap) return;
    const cx = "touches" in ev && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
    const cy = "touches" in ev && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
    const nextX = startCenterX + (cx - startClientX);
    const rawY = startTopY + (cy - startClientY);
    let clampedY = rawY;
    if (rawY < 0) clampedY = rawY * 0.3;
    else if (rawY > window.innerHeight - 40) clampedY = window.innerHeight - 40 + (rawY - (window.innerHeight - 40)) * 0.3;
    else clampedY = Math.max(-20, Math.min(window.innerHeight - 20, rawY));

    curCenterX = nextX;
    curTopY = clampedY;
    tbDragWrap.style.left = `${nextX}px`;
    tbDragWrap.style.top = `${clampedY}px`;
    const now = performance.now();
    const dt = now - lastTime;
    if (dt > 0) velocityY = ((cy - lastY) / dt) * 1000;
    lastY = cy;
    lastTime = now;
    ev.preventDefault();
  }

  function onDragEnd() {
    if (!isDragging || !tbDragWrap) return;
    isDragging = false;
    tbDragWrap.style.cursor = "";
    const midY = window.innerHeight / 2;
    const snapDock = velocityY < -500 ? "top" : velocityY > 500 ? "bottom" : curTopY < midY ? "top" : "bottom";
    dockPos = snapDock;
    savePrefs({ dockPosition: snapDock });

    const targetX = window.innerWidth / 2;
    const targetY = snapDock === "top" ? 16 : window.innerHeight - 40 - 16;
    if (tbSpringRaf) cancelAnimationFrame(tbSpringRaf);
    let x = curCenterX, y = curTopY, vx = 0, vy = velocityY;
    let prev = performance.now();
    const step = (now) => {
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const ay = -400 * (y - targetY) - 28 * vy;
      vy += ay * dt;
      y += vy * dt;
      const ax = -400 * (x - targetX) - 28 * vx;
      vx += ax * dt;
      x += vx * dt;
      tbDragWrap.style.top = `${y}px`;
      tbDragWrap.style.left = `${x}px`;
      tbDragWrap.style.transform = "translateX(-50%)";
      tbDragWrap.style.bottom = "";
      if (Math.abs(y - targetY) < 0.5 && Math.abs(vy) < 10 && Math.abs(x - targetX) < 0.5 && Math.abs(vx) < 10) {
        positionToolbarDock(tbDragWrap, dockPos);
        tbDragWrap.style.left = "50%";
        tbDragWrap.style.transform = "translateX(-50%)";
        tbSpringRaf = null;
      } else {
        tbSpringRaf = requestAnimationFrame(step);
      }
    };
    tbSpringRaf = requestAnimationFrame(step);
  }

  function ensureToolbarMounted() {
    if (tbRemoveTimer) {
      clearTimeout(tbRemoveTimer);
      tbRemoveTimer = null;
    }
    if (tbHost && tbShadow && tbBar) {
      tbBar.style.animation = "none";
      return { host: tbHost, shadowRoot: tbShadow, toolbar: tbBar };
    }
    const prefs = loadPrefs();
    dockPos = prefs.dockPosition === "top" || prefs.dockPosition === "bottom" ? prefs.dockPosition : "top";

    tbHost = document.createElement("div");
    tbHost.id = TOOLBAR_HOST_ID;
    tbShadow = tbHost.attachShadow({ mode: "closed" });

    const fontUrls = (typeof window !== "undefined" && window.__figmaCaptureFontUrls) || {};
    const fontCss = ["400", "500", "600"]
      .map((w) =>
        fontUrls[w]
          ? `@font-face{font-family:"Geist";font-style:normal;font-weight:${w};font-display:swap;src:url("${fontUrls[w]}") format("woff2")}`
          : ""
      )
      .join("");

    const styleEl = document.createElement("style");
    styleEl.textContent =
      fontCss +
      "@keyframes spin{to{transform:rotate(360deg)}}" +
      "@keyframes pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}" +
      "@keyframes fade{to{opacity:0;transform:scale(.8)}}";
    tbShadow.appendChild(styleEl);

    tbDragWrap = document.createElement("div");
    assignCss(tbDragWrap, {
      position: "fixed",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: "2147483647",
      cursor: "grab",
      userSelect: "none",
    });
    positionToolbarDock(tbDragWrap, dockPos);

    tbBar = document.createElement("div");
    assignCss(tbBar, {
      display: "flex",
      alignItems: "center",
      width: "max-content",
      minWidth: "265px",
      height: UI_THEME.toolbarHeight,
      padding: "0 8px",
      borderRadius: UI_THEME.toolbarBorderRadius,
      background: UI_THEME.bg,
      backgroundImage: "linear-gradient(180deg, #0a0a0a 0%, #1a1a1a 50%, #2e2e2e 100%)",
      boxShadow: "0 8px 24px rgba(0,0,0,0.45), 0 2px 6px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)",
      boxSizing: "border-box",
      overflow: "hidden",
      position: "relative",
      animation: "pop .3s ease-out",
      fontFamily: UI_THEME.fontFamily,
      fontSize: UI_THEME.fontSize,
      fontWeight: UI_THEME.fontWeight,
      lineHeight: UI_THEME.lineHeight,
      letterSpacing: UI_THEME.letterSpacing,
    });
    tbBar.addEventListener("mousedown", (ev) => {
      const target = ev.target;
      if (target.tagName === "BUTTON" || target.closest("button")) ev.preventDefault();
    });

    tbDragWrap.appendChild(tbBar);
    tbShadow.appendChild(tbDragWrap);

    if (document.body) document.body.appendChild(tbHost);
    else {
      const obs = new MutationObserver(() => {
        if (document.body) {
          obs.disconnect();
          document.body.appendChild(tbHost);
        }
      });
      obs.observe(document.documentElement, { childList: true });
    }

    tbDragWrap.addEventListener("mousedown", onDragStart);
    document.addEventListener("mousemove", onDragMove);
    document.addEventListener("mouseup", onDragEnd);
    tbDragWrap.addEventListener("touchstart", onDragStart, { passive: false });
    document.addEventListener("touchmove", onDragMove, { passive: false });
    document.addEventListener("touchend", onDragEnd);
    window.addEventListener("resize", onToolbarResize);
    document.addEventListener("keydown", onToolbarKeyDown, true);

    return { host: tbHost, shadowRoot: tbShadow, toolbar: tbBar };
  }

  function closeToolbar() {
    isIdleToolbar = false;
    activeEscapeHandler = null;
    activeCaptureHandler = null;
    stopPendingSwap();
    if (tbRemoveTimer) { clearTimeout(tbRemoveTimer); tbRemoveTimer = null; }
    if (tbSpringRaf) { cancelAnimationFrame(tbSpringRaf); tbSpringRaf = null; }
    if (tbBar && tbHost) {
      assignCss(tbBar, { animation: "fade 200ms ease-out forwards" });
      tbRemoveTimer = setTimeout(() => {
        if (tbHost) {
          document.removeEventListener("mousemove", onDragMove);
          document.removeEventListener("mouseup", onDragEnd);
          document.removeEventListener("touchmove", onDragMove);
          document.removeEventListener("touchend", onDragEnd);
          window.removeEventListener("resize", onToolbarResize);
          document.removeEventListener("keydown", onToolbarKeyDown, true);
          if (tbResizeRaf !== null) { cancelAnimationFrame(tbResizeRaf); tbResizeRaf = null; }
          tbHost.remove();
          tbHost = null;
          tbShadow = null;
          tbBar = null;
          tbDragWrap = null;
        }
        tbRemoveTimer = null;
      }, 200);
    }
  }

  function renderStatusToolbar({ icon, message, button, buttons, onClose, onEscape }) {
    isIdleToolbar = false;
    activeEscapeHandler = onEscape != null ? onEscape : onClose != null ? onClose : null;
    activeCaptureHandler = null;
    const firstMount = !tbBar;
    const { toolbar, shadowRoot } = ensureToolbarMounted();
    const list = buttons || (button ? [button] : []);
    const nodes = [];

    if (icon) {
      const map = {
        spinner: { name: "icon.24.spinner", color: UI_THEME.text, spin: true },
        check: { name: "icon.24.check", color: UI_THEME.success, spin: false },
        error: { name: "icon.24.warning", color: UI_THEME.error, spin: false },
      };
      const spec = map[icon];
      const svg = buildIcon(spec.name, spec.color, spec.spin);
      svg.setAttribute("data-toolbar-role", "icon");
      nodes.push(svg);
    }

    const msgEl = document.createElement("span");
    msgEl.textContent = message;
    assignCss(msgEl, {
      flexGrow: "1",
      textAlign: "left",
      paddingLeft: icon ? "4px" : "8px",
      paddingRight: list.length === 0 && !onClose ? "8px" : "4px",
      color: UI_THEME.text,
      whiteSpace: "nowrap",
    });
    msgEl.setAttribute("data-toolbar-role", "message");
    nodes.push(msgEl);

    for (const b of list) {
      const btn = buildActionButton(b.text, b.onClick, b.variant, b.disabled, b.isLoading);
      btn.setAttribute("data-toolbar-role", "button");
      nodes.push(btn);
    }
    if (onClose) {
      const cBtn = buildCloseBtn(onClose);
      cBtn.setAttribute("data-toolbar-role", "button");
      nodes.push(cBtn);
    }
    if (firstMount) toolbar.replaceChildren(...nodes);
    else swapToolbarContents(toolbar, shadowRoot, nodes);
    return toolbar;
  }

  const isInsideToolbar = (el) => Boolean(el && tbHost && (tbHost.contains(el) || el === tbHost));

  function showErrorToast(err) {
    const text = err instanceof CaptureError ? msg(err.translationKey) : err instanceof Error ? err.message : err || msg("error");
    renderStatusToolbar({ icon: "error", message: text, onClose: closeToolbar });
  }

  function showSendToFigmaIdle({ onCapturePage, onSelectElement, onOpenFile, onClose }) {
    isIdleToolbar = true;
    activeEscapeHandler = onClose;
    activeCaptureHandler = onCapturePage;
    const { toolbar, shadowRoot } = ensureToolbarMounted();

    const lbl = document.createElement("span");
    lbl.textContent = msg("sendToFigma");
    lbl.setAttribute("data-toolbar-role", "message");
    assignCss(lbl, { flexGrow: "1", textAlign: "left", padding: "0 12px 0 4px", color: UI_THEME.text, whiteSpace: "nowrap" });

    const group = document.createElement("div");
    group.setAttribute("data-toolbar-role", "button");
    assignCss(group, { display: "flex", alignItems: "center", gap: "4px", marginLeft: "8px", marginRight: "8px" });
    group.appendChild(buildIconTextBtn("icon.24.browser", msg("capturePage"), onCapturePage));
    group.appendChild(buildIconTextBtn("icon.24.interaction.click", msg("selectElement"), onSelectElement));
    group.appendChild(buildIconTextBtn("icon.24.new.tab", msg("openFile"), onOpenFile));

    const closeBtn = buildCloseBtn(onClose);
    closeBtn.setAttribute("data-toolbar-role", "button");

    const compact = window.innerWidth < 540;
    if (compact) {
      group.querySelectorAll("[data-toolbar-label]").forEach((el) => (el.style.display = "none"));
      group.querySelectorAll("[data-icon-button]").forEach((el) => (el.style.padding = "0 4px"));
    }
    swapToolbarContents(toolbar, shadowRoot, [lbl, buildToolbarSeparator(), group, buildToolbarSeparator(), closeBtn], {
      minWidth: compact ? "265px" : "490px",
    });
  }

  function showClipboardIdle({ onCapturePage, onSelectElement, onClose }) {
    isIdleToolbar = true;
    activeEscapeHandler = onClose;
    activeCaptureHandler = onCapturePage;
    const { toolbar, shadowRoot } = ensureToolbarMounted();

    const lbl = document.createElement("span");
    lbl.textContent = msg("copyToClipboard");
    lbl.setAttribute("data-toolbar-role", "message");
    assignCss(lbl, { textAlign: "left", padding: "0 12px 0 4px", color: UI_THEME.text, whiteSpace: "nowrap" });

    const group = document.createElement("div");
    group.setAttribute("data-toolbar-role", "button");
    assignCss(group, { display: "flex", alignItems: "center", gap: "4px", marginLeft: "8px", marginRight: "8px" });
    group.appendChild(buildIconTextBtn("icon.24.browser", msg("capturePage"), onCapturePage));
    group.appendChild(buildIconTextBtn("icon.24.interaction.click", msg("selectElement"), onSelectElement));

    const closeBtn = buildCloseBtn(onClose);
    closeBtn.setAttribute("data-toolbar-role", "button");

    const compact = window.innerWidth < 540;
    if (compact) {
      group.querySelectorAll("[data-toolbar-label]").forEach((el) => (el.style.display = "none"));
      group.querySelectorAll("[data-icon-button]").forEach((el) => (el.style.padding = "0 4px"));
    }
    swapToolbarContents(toolbar, shadowRoot, [lbl, buildToolbarSeparator(), group, buildToolbarSeparator(), closeBtn]);
  }

  // Figma Native Element Picker (`#figmacapture` flow)
  let pickerOverlay = null;
  let pickerLabel = null;
  let hoveredEl = null;
  let onPickedCb = null;
  let onPickCancelCb = null;
  let pickerStyleEl = null;

  function clearPickerListeners() {
    document.removeEventListener("mousemove", onPickerMove, true);
    document.removeEventListener("click", onPickerClick, true);
    document.removeEventListener("keydown", onPickerKeyDown, true);
    if (pickerStyleEl) { pickerStyleEl.remove(); pickerStyleEl = null; }
  }

  function cleanupPicker() {
    clearPickerListeners();
    if (pickerOverlay) { pickerOverlay.remove(); pickerOverlay = null; }
    if (pickerLabel) { pickerLabel.remove(); pickerLabel = null; }
    hoveredEl = null;
    onPickedCb = null;
    onPickCancelCb = null;
  }

  function fadeOutPickerHighlight() {
    if (pickerOverlay) {
      const ov = pickerOverlay;
      pickerOverlay = null;
      ov.style.transition = "opacity 300ms cubic-bezier(0.15, 1, 0.4, 1), border-color 300ms cubic-bezier(0.15, 1, 0.4, 1), box-shadow 300ms cubic-bezier(0.15, 1, 0.4, 1)";
      ov.style.opacity = "0";
      ov.addEventListener("transitionend", () => ov.remove(), { once: true });
      setTimeout(() => ov.remove(), 350);
    }
    if (pickerLabel) { pickerLabel.remove(); pickerLabel = null; }
  }

  function buildUniqueSelector(el) {
    if (el === document.body) return "body";
    if (el === document.documentElement) return "html";
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.classList.length > 0) {
      for (const cls of el.classList) {
        const sel = `.${CSS.escape(cls)}`;
        if (document.querySelectorAll(sel).length === 1) return sel;
      }
    }
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        parts.unshift(`#${CSS.escape(cur.id)}`);
        break;
      }
      const parent = cur.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
        if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(cur) + 1})`;
      }
      parts.unshift(part);
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function onPickerMove(ev) {
    const el = document.elementsFromPoint(ev.clientX, ev.clientY).find((node) => !isInsideToolbar(node)) || null;
    if (!el || el === hoveredEl || !pickerOverlay || !pickerLabel) return;

    const r = el.getBoundingClientRect();
    assignCss(pickerOverlay, { display: "block", top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
    let tagLabel = el.tagName.toLowerCase();
    if (el.id) tagLabel += `#${el.id}`;
    else if (el.classList.length > 0) {
      tagLabel += `.${Array.from(el.classList).slice(0, 2).join(".")}${el.classList.length > 2 ? "..." : ""}`;
    }
    pickerLabel.textContent = tagLabel.length > 40 ? tagLabel.slice(0, 37) + "..." : tagLabel;
    pickerLabel.style.display = "block";
    const lr = pickerLabel.getBoundingClientRect();
    let top = window.innerHeight - r.bottom - 8 >= lr.height ? r.bottom + 8
      : r.top - 64 >= lr.height ? r.top - lr.height - 8
      : r.height > lr.height + 16 ? r.bottom - lr.height - 8
      : Math.max(64, Math.min(r.bottom + 8, window.innerHeight - lr.height - 8));
    let left = r.left;
    if (left + lr.width > window.innerWidth - 8) left = window.innerWidth - lr.width - 8;
    if (left < 8) left = 8;
    assignCss(pickerLabel, { top: `${top}px`, left: `${left}px` });
    hoveredEl = el;
  }

  function confirmPickedElement() {
    if (!hoveredEl || !onPickedCb) return;
    const sel = buildUniqueSelector(hoveredEl);
    const cb = onPickedCb;
    clearPickerListeners();
    onPickedCb = null;
    onPickCancelCb = null;
    hoveredEl = null;
    if (pickerOverlay) {
      const ov = pickerOverlay;
      ov.style.transition = "border 300ms cubic-bezier(0.15, 1, 0.4, 1), box-shadow 300ms cubic-bezier(0.15, 1, 0.4, 1)";
      ov.style.border = `2px solid ${UI_THEME.brand}`;
      ov.style.boxShadow = `0 0 0 4px ${UI_THEME.brandBg}`;
      setTimeout(() => {
        ov.style.transition = "box-shadow 600ms cubic-bezier(0.15, 1, 0.4, 1)";
        ov.style.boxShadow = `0 0 0 0px ${UI_THEME.brandBg}`;
      }, 300);
    }
    if (pickerLabel) pickerLabel.style.display = "none";
    cb(sel);
  }

  function cancelPicker() {
    const cb = onPickCancelCb;
    cleanupPicker();
    if (cb) cb();
  }

  function onPickerClick(ev) {
    if (!isInsideToolbar(ev.target)) {
      ev.preventDefault();
      ev.stopPropagation();
      confirmPickedElement();
    }
  }

  function onPickerKeyDown(ev) {
    if (ev.key === "Escape") { ev.preventDefault(); cancelPicker(); }
    else if (isCaptureCombo(ev)) { ev.preventDefault(); confirmPickedElement(); }
  }

  function startNativeElementPicker(onSelect, onCancel) {
    cleanupPicker();
    onPickedCb = onSelect;
    onPickCancelCb = onCancel;

    isIdleToolbar = false;
    activeEscapeHandler = null;
    activeCaptureHandler = null;
    const { toolbar, shadowRoot } = ensureToolbarMounted();
    const icon = buildIcon("icon.24.interaction.click", UI_THEME.text);
    icon.setAttribute("data-toolbar-role", "icon");
    const lbl = document.createElement("span");
    lbl.textContent = msg("selectElementToCapture");
    lbl.setAttribute("data-toolbar-role", "message");
    assignCss(lbl, { flexGrow: "1", textAlign: "left", padding: "0 8px", color: UI_THEME.text, whiteSpace: "nowrap" });
    const btn = buildActionButton(msg("cancel"), cancelPicker, "secondary");
    btn.setAttribute("data-toolbar-role", "button");
    swapToolbarContents(toolbar, shadowRoot, [icon, lbl, btn], { minWidth: "265px" });

    pickerStyleEl = document.createElement("style");
    pickerStyleEl.id = "__figma_capture_cursor_style__";
    pickerStyleEl.textContent = "* { cursor: crosshair !important; }";
    document.head.appendChild(pickerStyleEl);

    pickerOverlay = document.createElement("div");
    assignCss(pickerOverlay, {
      position: "fixed",
      pointerEvents: "none",
      border: `2px dashed ${UI_THEME.brand}`,
      background: UI_THEME.brandBg,
      borderRadius: UI_THEME.highlightBorderRadius,
      zIndex: "2147483645",
      display: "none",
      boxSizing: "border-box",
    });
    shadowRoot.appendChild(pickerOverlay);

    pickerLabel = document.createElement("div");
    assignCss(pickerLabel, {
      position: "fixed",
      pointerEvents: "none",
      background: UI_THEME.text,
      color: UI_THEME.bg,
      padding: "4px 8px",
      borderRadius: UI_THEME.tooltipBorderRadius,
      fontSize: UI_THEME.fontSize,
      fontFamily: UI_THEME.fontFamily,
      fontWeight: "500",
      zIndex: "2147483646",
      display: "none",
      whiteSpace: "nowrap",
      boxShadow: UI_THEME.tooltipShadow,
    });
    shadowRoot.appendChild(pickerLabel);

    document.addEventListener("mousemove", onPickerMove, true);
    document.addEventListener("click", onPickerClick, true);
    document.addEventListener("keydown", onPickerKeyDown, true);
  }

  // ---------------------------------------------------------------------------
  // 10. Capture Pipeline Helpers, Clipboard & Endpoint Flows
  // ---------------------------------------------------------------------------

  const ERROR_CODE_KEYS = {
    PAGE_NOT_RESPONDING: "errorPageNotResponding",
    VIDEO_TIMEOUT: "errorTimeout",
  };
  const logger = {
    verbose: false,
    log: (...args) => logger.verbose && console.log("[Figma Capture]", ...args),
    error: (...args) => logger.verbose && console.error("[Figma Capture]", ...args),
  };

  async function captureRawJson(selector = "body") {
    if (document.readyState === "loading") {
      logger.log("Waiting for DOM to be ready...");
      await new Promise((res) => document.addEventListener("DOMContentLoaded", res));
    }
    const target = selector === "body" || selector === "html" ? document : selector instanceof Element ? selector : document.querySelector(selector);
    if (!target) throw new Error(`Element not found: ${selector}`);
    logger.log("Serializing DOM...");

    let payload;
    try {
      const ctrl = new AbortController();
      let remaining = 10000;
      let startTs = document.hidden ? null : Date.now();
      let timer = startTs ? setTimeout(() => { cleanup(); ctrl.abort(); }, remaining) : null;
      const onVis = () => {
        if (document.hidden) {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
            remaining -= Date.now() - (startTs != null ? startTs : Date.now());
            startTs = null;
          }
        } else if (timer === null && remaining > 0) {
          startTs = Date.now();
          timer = setTimeout(() => { cleanup(); ctrl.abort(); }, remaining);
        }
      };
      function cleanup() {
        document.removeEventListener("visibilitychange", onVis);
        if (timer !== null) { clearTimeout(timer); timer = null; }
      }
      document.addEventListener("visibilitychange", onVis);
      ctrl.signal.addEventListener("abort", cleanup, { once: true });

      payload = await captureDomToPayload(target, { timeoutSignal: ctrl.signal });
    } catch (err) {
      if (err instanceof H2DError) throw new CaptureError(err.message, ERROR_CODE_KEYS[err.code]);
      throw err;
    }

    logger.log("Converting to JSON...");
    const json = await serializePayloadToJson(payload);
    logger.log(`Payload size: ${Math.round(json.length / 1024)} KB`);
    return json;
  }

  async function writeClipboardPayload(json) {
    // E2F Patch: splice out-of-process cross-origin iframe subtrees into payload JSON before encoding
    if (typeof window !== "undefined" && window.__e2fSpliceFrames) {
      try {
        json = await window.__e2fSpliceFrames(json);
      } catch (_) {}
    }
    if (!window.figma || window.figma.useHtmlClipboardEncoding !== false) {
      const htmlBlob = await encodeClipboardHtml(json);
      if (!document.hasFocus()) {
        logger.log("Document not focused, waiting for focus...");
        await new Promise((res) => window.addEventListener("focus", () => res(), { once: true }));
      }
      await navigator.clipboard.write([new ClipboardItem({ "text/html": htmlBlob })]);
    } else {
      if (!document.hasFocus()) {
        await new Promise((res) => window.addEventListener("focus", () => res(), { once: true }));
      }
      await navigator.clipboard.writeText(json);
    }
  }

  async function submitCaptureToFigma(payloadJson, captureId, endpoint, captureIndex = 0) {
    logger.log(`Sending capture, total size: ${Math.round(payloadJson.length / 1024)} KB`);
    const url = endpoint.replace(/\/capture\/[^/]+\/submit/, `/capture/${captureId}/submit`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), SUBMIT_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ captureId, payload: payloadJson, captureIndex }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        let errText;
        let tKey;
        try {
          const data = await res.json();
          if (data.errorCode) {
            tKey = {
              CAPTURE_EXPIRED: "errorCaptureExpired",
              CAPTURE_NOT_FOUND: "errorCaptureNotFound",
              ACCESS_DENIED: "errorAccessDenied",
              CAPTURE_ID_ALREADY_SUBMITTED: "errorCaptureAlreadySubmitted",
            }[data.errorCode];
            errText = tKey ? msg(tKey) : data.errorCode;
          } else {
            errText = data.error || res.statusText;
          }
        } catch (_) {
          errText = await res.text().catch(() => res.statusText);
        }
        throw tKey ? new CaptureError(errText, tKey) : new Error(errText);
      }
      const ok = await res.json();
      if (ok.error) throw new Error(ok.error);
      const claimUrl = ok.claimUrl || ok.fileUrl;
      return { claimUrl, nextCaptureId: ok.nextCaptureId };
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        throw new CaptureError(`Request timed out after ${SUBMIT_TIMEOUT_MS / 1000} seconds`, "errorTimeout");
      }
      throw err;
    }
  }

  function createClipboardFallbackSession(defaultSelector = "body") {
    let resolvePromise;
    const promise = new Promise((res) => (resolvePromise = res));
    let idleTimer = null;

    const done = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      closeToolbar();
      resolvePromise({ success: true });
    };
    const showBar = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      showClipboardIdle({
        onCapturePage: () => void runPage(),
        onSelectElement: runPicker,
        onClose: done,
      });
    };
    const showSuccess = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      renderStatusToolbar({ icon: "check", message: msg("clipboardSuccess"), onClose: showBar });
      idleTimer = setTimeout(showBar, 3000);
    };
    const runPage = async () => {
      renderStatusToolbar({ icon: "spinner", message: msg("capturingForClipboard") });
      try {
        await writeClipboardPayload(await captureRawJson(defaultSelector));
        showSuccess();
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        showErrorToast(errMsg);
        resolvePromise({ success: false, error: errMsg });
      }
    };
    const runPicker = () => {
      startNativeElementPicker(
        async (sel) => {
          renderStatusToolbar({ icon: "spinner", message: msg("capturingForClipboard") });
          try {
            await writeClipboardPayload(await captureRawJson(sel));
            fadeOutPickerHighlight();
            showSuccess();
          } catch (err) {
            fadeOutPickerHighlight();
            const errMsg = err instanceof Error ? err.message : String(err);
            showErrorToast(errMsg);
            resolvePromise({ success: false, error: errMsg });
          }
        },
        showBar
      );
    };
    return { promise, showClipboardBar: showBar, done };
  }

  function handleSubmitFailure(err) {
    const label = err instanceof CaptureError ? msg(err.translationKey) : msg("sendToFigmaFailed");
    const session = createClipboardFallbackSession("body");
    renderStatusToolbar({
      icon: "error",
      message: label,
      button: { text: msg("copyInstead"), onClick: session.showClipboardBar, variant: "secondary" },
      onClose: session.done,
    });
    return session.promise;
  }

  /** E2F Patch: lightweight Phase-1-matching loading pill for full-page clipboard capture. */
  function e2fShowLoading(selector) {
    if (selector !== "body" && selector !== "html") return;
    try {
      if (document.getElementById(TOOLBAR_HOST_ID)) return;
      try {
        const prescroll = document.getElementById("__h2f_prescroll_host__");
        if (prescroll) {
          prescroll.remove();
          window.__h2fOverlay = null;
        }
      } catch (_) {}

      const host = document.createElement("div");
      host.id = TOOLBAR_HOST_ID;
      host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none";
      const shadow = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent =
        "@keyframes h2fSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}" +
        "@keyframes h2fDash{0%{stroke-dasharray:12.57 37.7;stroke-dashoffset:0}50%{stroke-dasharray:42.73 7.54;stroke-dashoffset:-16.76}100%{stroke-dasharray:12.57 37.7;stroke-dashoffset:-50.27}}" +
        "@keyframes pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}";
      shadow.appendChild(style);

      const frame = document.createElement("div");
      frame.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);z-index:2147483647;padding:1px;border-radius:9px;pointer-events:auto";
      const snap = typeof window.__h2fSnapPos === "string" ? window.__h2fSnapPos : "top-right";
      if (snap.split("-")[0] === "top") frame.style.top = "16px";
      else frame.style.bottom = "16px";
      if (snap.includes("-right")) { frame.style.right = "16px"; frame.style.left = "auto"; frame.style.transform = ""; }
      else if (snap.includes("-left")) { frame.style.left = "16px"; frame.style.transform = ""; }

      const pill = document.createElement("div");
      pill.style.cssText =
        "display:flex;align-items:center;width:max-content;min-width:265px;height:40px;padding:0 8px;border-radius:8px;background:#2c2c2c;box-shadow:0 1px 3px 0 rgba(0,0,0,.15),0 0 .5px 0 rgba(0,0,0,.3);box-sizing:border-box;overflow:hidden;position:relative;animation:pop .3s ease-out;font-family:'Inter',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:12px;font-weight:500;line-height:16px;letter-spacing:0.005em;color:rgba(255,255,255,0.9)";

      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 20 20");
      svg.style.cssText = "width:20px;height:20px;flex-shrink:0";
      const defs = document.createElementNS(SVG_NS, "defs");
      const grad = document.createElementNS(SVG_NS, "linearGradient");
      grad.id = "h2fSG";
      grad.setAttribute("gradientUnits", "userSpaceOnUse");
      grad.setAttribute("x1", "18");
      grad.setAttribute("y1", "10");
      grad.setAttribute("x2", "2");
      grad.setAttribute("y2", "10");
      [["0%", "#F0127C"], ["33%", "#9E31FC"], ["66%", "#2E7BFC"], ["100%", "#00BDF2"]].forEach(([offset, color]) => {
        const st = document.createElementNS(SVG_NS, "stop");
        st.setAttribute("offset", offset);
        st.setAttribute("stop-color", color);
        grad.appendChild(st);
      });
      defs.appendChild(grad);
      svg.appendChild(defs);

      const track = document.createElementNS(SVG_NS, "circle");
      track.setAttribute("cx", "10");
      track.setAttribute("cy", "10");
      track.setAttribute("r", "8");
      track.setAttribute("fill", "none");
      track.setAttribute("stroke", "rgba(255,255,255,0.12)");
      track.setAttribute("stroke-width", "1.5");
      svg.appendChild(track);

      const grp = document.createElementNS(SVG_NS, "g");
      grp.setAttribute("transform", "rotate(-90 10 10)");
      grp.style.cssText = "transform-origin:10px 10px;animation:h2fSpin 1.4s linear infinite";
      const arc = document.createElementNS(SVG_NS, "circle");
      arc.setAttribute("cx", "10");
      arc.setAttribute("cy", "10");
      arc.setAttribute("r", "8");
      arc.setAttribute("fill", "none");
      arc.setAttribute("stroke", "url(#h2fSG)");
      arc.setAttribute("stroke-width", "1.5");
      arc.setAttribute("stroke-linecap", "round");
      arc.setAttribute("stroke-dasharray", "12.57 37.7");
      arc.style.cssText = "animation:h2fDash 1.4s ease-in-out infinite";
      grp.appendChild(arc);
      svg.appendChild(grp);

      const label = document.createElement("span");
      const e2fT = window.__e2fT || ((_k, d) => d);
      label.textContent = e2fT("capGettingReady", "Getting things ready for Figma.");
      label.style.cssText = "flex-grow:1;text-align:left;padding-left:8px;padding-right:8px;color:rgba(255,255,255,0.9);white-space:nowrap";

      pill.appendChild(svg);
      pill.appendChild(label);
      frame.appendChild(pill);
      shadow.appendChild(frame);
      document.documentElement.appendChild(host);

      let deg = 0;
      (function animBorder() {
        if (!host || !host.isConnected) return;
        deg = (deg + 1.5) % 360;
        frame.style.background = `conic-gradient(from ${deg}deg,rgba(255,255,255,0) 0%,rgba(255,255,255,0.06) 10%,rgba(255,255,255,0.32) 20%,rgba(255,255,255,0.06) 30%,rgba(255,255,255,0) 40%)`;
        requestAnimationFrame(animBorder);
      })();
    } catch (_) {}
  }

  async function startMultiCaptureAutomaticFlow(initialId, endpoint, selector = "body", delayMs, verbose) {
    logger.verbose = verbose != null ? verbose : false;
    let captureId = initialId;
    let captureCount = 0;
    let busy = false;
    let cancelled = false;
    let claimUrl;

    const onCancel = () => {
      cancelled = true;
      closeToolbar();
    };

    const submitOne = async (sel) => {
      const json = await captureRawJson(sel);
      const idx = captureCount++;
      if (cancelled) return { success: false, error: "cancelled" };
      const res = await submitCaptureToFigma(json, captureId, endpoint, idx);
      if (cancelled) return { success: false, error: "cancelled" };
      if (res.nextCaptureId) captureId = res.nextCaptureId;
      return { success: true, claimUrl: res.claimUrl, nextCaptureId: res.nextCaptureId };
    };

    try {
      renderStatusToolbar({
        icon: "spinner",
        message: msg("capturing"),
        button: { text: msg("cancel"), onClick: onCancel, variant: "secondary" },
        onEscape: onCancel,
      });
      if (delayMs && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
      if (cancelled) return { success: false, cancelled: true };

      const first = await submitOne(selector);
      if (!first.success) return cancelled ? { success: false, cancelled: true } : await handleSubmitFailure(first.error);

      claimUrl = first.claimUrl;
      return await new Promise((resolve) => {
        let timer = null;
        const finish = () => { if (timer) { clearTimeout(timer); timer = null; } closeToolbar(); resolve({ success: true }); };
        const openFile = () => claimUrl && window.open(claimUrl, "_blank");
        const showIdle = () => showSendToFigmaIdle({ onCapturePage: () => void capPage(), onSelectElement: capEl, onOpenFile: openFile, onClose: finish });
        const showSubmitted = () =>
          renderStatusToolbar({
            icon: "check",
            message: msg("captureSubmitted"),
            button: { text: msg("openInFigma"), onClick: () => { window.open(claimUrl != null ? claimUrl : "https://www.figma.com", "_blank"); closeToolbar(); }, variant: "secondary" },
          });

        const capPage = async () => {
          if (busy) return;
          busy = true;
          try {
            renderStatusToolbar({ icon: "spinner", message: msg("capturing"), button: { text: msg("cancel"), onClick: onCancel, variant: "secondary" }, onEscape: onCancel });
            const res = await submitOne("body");
            if (!res.success) {
              if (cancelled) return resolve({ success: false, cancelled: true });
              busy = false;
              handleSubmitFailure(res.error).then(resolve);
              return;
            }
            claimUrl = res.claimUrl != null ? res.claimUrl : claimUrl;
            busy = false;
            showSubmitted();
            timer = setTimeout(showIdle, 3000);
          } catch (err) {
            if (cancelled) return resolve({ success: false, cancelled: true });
            busy = false;
            handleSubmitFailure(err).then(resolve);
          }
        };

        const capEl = () => {
          if (busy) return;
          startNativeElementPicker(
            async (sel) => {
              if (busy) return;
              busy = true;
              try {
                renderStatusToolbar({ icon: "spinner", message: msg("capturing"), button: { text: msg("cancel"), onClick: onCancel, variant: "secondary" }, onEscape: onCancel });
                const res = await submitOne(sel);
                if (!res.success) {
                  if (cancelled) return resolve({ success: false, cancelled: true });
                  busy = false;
                  fadeOutPickerHighlight();
                  handleSubmitFailure(res.error).then(resolve);
                  return;
                }
                claimUrl = res.claimUrl != null ? res.claimUrl : claimUrl;
                busy = false;
                showSubmitted();
                timer = setTimeout(() => { fadeOutPickerHighlight(); showIdle(); }, 3000);
              } catch (err) {
                if (cancelled) return resolve({ success: false, cancelled: true });
                busy = false;
                fadeOutPickerHighlight();
                handleSubmitFailure(err).then(resolve);
              }
            },
            showIdle
          );
        };

        showSubmitted();
        timer = setTimeout(showIdle, 3000);
      });
    } catch (err) {
      if (cancelled) return { success: false, cancelled: true };
      return await handleSubmitFailure(err);
    }
  }

  async function startMultiCaptureSelectionFlow(initialId, endpoint, verbose) {
    logger.verbose = verbose != null ? verbose : false;
    let captureId = initialId;
    let captureCount = 0;
    let busy = false;
    let cancelled = false;
    let claimUrl;

    const onCancel = () => { cancelled = true; closeToolbar(); };
    const submitOne = async (sel) => {
      const json = await captureRawJson(sel);
      const idx = captureCount++;
      if (cancelled) return { success: false, error: "cancelled" };
      const res = await submitCaptureToFigma(json, captureId, endpoint, idx);
      if (cancelled) return { success: false, error: "cancelled" };
      if (res.nextCaptureId) captureId = res.nextCaptureId;
      return { success: true, claimUrl: res.claimUrl, nextCaptureId: res.nextCaptureId };
    };

    return new Promise((resolve) => {
      let timer = null;
      const finish = () => { if (timer) { clearTimeout(timer); timer = null; } closeToolbar(); resolve({ success: true }); };
      const openFile = () => claimUrl && window.open(claimUrl, "_blank");
      const showIdle = () => showSendToFigmaIdle({ onCapturePage: () => void capPage(), onSelectElement: capEl, onOpenFile: openFile, onClose: finish });
      const showSubmitted = () =>
        renderStatusToolbar({
          icon: "check",
          message: msg("captureSubmitted"),
          button: { text: msg("openInFigma"), onClick: () => { window.open(claimUrl != null ? claimUrl : "https://www.figma.com", "_blank"); closeToolbar(); }, variant: "secondary" },
        });

      const capPage = async () => {
        if (busy) return;
        busy = true;
        try {
          const res = await submitOne("body");
          if (!res.success) {
            if (cancelled) return resolve({ success: false, cancelled: true });
            busy = false;
            handleSubmitFailure(res.error).then(resolve);
            return;
          }
          claimUrl = res.claimUrl != null ? res.claimUrl : claimUrl;
          busy = false;
          showSubmitted();
          timer = setTimeout(showIdle, 3000);
        } catch (err) {
          if (cancelled) return resolve({ success: false, cancelled: true });
          busy = false;
          handleSubmitFailure(err).then(resolve);
        }
      };

      const capEl = () => {
        if (busy) return;
        startNativeElementPicker(
          async (sel) => {
            if (busy) return;
            busy = true;
            try {
              renderStatusToolbar({ icon: "spinner", message: msg("capturing"), button: { text: msg("cancel"), onClick: onCancel, variant: "secondary" }, onEscape: onCancel });
              const res = await submitOne(sel);
              if (!res.success) {
                if (cancelled) return resolve({ success: false, cancelled: true });
                busy = false;
                fadeOutPickerHighlight();
                handleSubmitFailure(res.error).then(resolve);
                return;
              }
              claimUrl = res.claimUrl != null ? res.claimUrl : claimUrl;
              busy = false;
              showSubmitted();
              timer = setTimeout(() => { fadeOutPickerHighlight(); showIdle(); }, 3000);
            } catch (err) {
              if (cancelled) return resolve({ success: false, cancelled: true });
              busy = false;
              fadeOutPickerHighlight();
              handleSubmitFailure(err).then(resolve);
            }
          },
          () => (captureCount > 0 ? showIdle() : finish())
        );
      };

      capEl();
    });
  }

  async function captureForDesign(options) {
    const { captureId, endpoint, selector = "body", verbose = false, delayMs } = options;
    logger.verbose = verbose;
    if (endpoint && !captureId) return { success: false, error: "captureId is required for file mode" };
    if (endpoint) return startMultiCaptureAutomaticFlow(captureId, endpoint, selector, delayMs);

    e2fShowLoading(selector);
    if (delayMs && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    try {
      const json = await captureRawJson(selector);
      try {
        await writeClipboardPayload(json);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        showErrorToast(`Clipboard error: ${errMsg}`);
        return { success: false, error: `Clipboard error: ${errMsg}` };
      }
      return { success: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg.includes("Element not found")) closeToolbar();
      else showErrorToast(err instanceof Error ? err : errMsg);
      return { success: false, error: errMsg };
    }
  }

  // ---------------------------------------------------------------------------
  // 11. Export to Figma — Public `window.figma` API + `#figmacapture` Auto-Run
  // ---------------------------------------------------------------------------

  const ALLOWED_FIGMA_DOMAINS = [
    "figma.com", "www.figma.com", "api.figma.com", "mcp.figma.com",
    "local.figma.engineering", "mcp.local.figma.engineering", "figdev.systems", "localhost",
  ];

  function isAllowedFigmaEndpoint(endpoint) {
    try {
      const host = new URL(endpoint).hostname;
      return ALLOWED_FIGMA_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
    } catch (_) {
      return false;
    }
  }

  function parseHashCaptureParams() {
    const hash = window.location.hash;
    if (!hash.startsWith("#figmacapture")) return { shouldCapture: false };
    let captureId, endpoint, delay, selector, logPayload, logVerbose;
    for (const part of hash.slice(1).split("&")) {
      const [k, v] = part.split("=");
      if (k === "figmacapture" && v) captureId = decodeURIComponent(v);
      else if (k === "figmaendpoint" && v) endpoint = decodeURIComponent(v);
      else if (k === "figmadelay" && v) {
        const ms = parseInt(decodeURIComponent(v), 10);
        if (!isNaN(ms) && ms >= 0) delay = ms;
      } else if (k === "figmaselector" && v) selector = decodeURIComponent(v);
      else if (k === "figmalogpayload") logPayload = v !== "false";
      else if (k === "figmalogverbose") logVerbose = v !== "false";
    }
    return { shouldCapture: true, captureId, endpoint, delay, selector, logPayload, logVerbose };
  }

  function waitForSelector(selector, timeoutMs = 30000) {
    return new Promise((resolve) => {
      if (document.querySelector(selector)) return resolve(true);
      const start = Date.now();
      const iv = setInterval(() => {
        if (document.querySelector(selector)) {
          clearInterval(iv);
          resolve(true);
        } else if (Date.now() - start >= timeoutMs) {
          clearInterval(iv);
          resolve(false);
        }
      }, 100);
    });
  }

  function runHashAutoCapture() {
    const params = parseHashCaptureParams();
    if (!params.shouldCapture) return;
    if (params.endpoint && !isAllowedFigmaEndpoint(params.endpoint)) {
      console.error("[Figma Capture] Invalid endpoint: must be a Figma domain (figma.com, api.figma.com, etc.)");
      return;
    }
    if (params.endpoint && !params.captureId) {
      console.error("[Figma Capture] captureId is required when endpoint is provided");
      return;
    }
    if (params.selector === "*") {
      if (params.captureId && params.endpoint) {
        const launch = () => startMultiCaptureSelectionFlow(params.captureId, params.endpoint, params.logVerbose);
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", launch);
        else launch();
      }
      return;
    }
    (async () => {
      if (params.selector && !(await waitForSelector(params.selector))) {
        console.error(`[Figma Capture] Timeout waiting for selector: ${params.selector}`);
        return;
      }
      const delay = params.delay != null ? params.delay : 0;
      if (params.endpoint && params.captureId) {
        startMultiCaptureAutomaticFlow(params.captureId, params.endpoint, params.selector, delay, params.logVerbose);
      } else {
        captureForDesign({ selector: params.selector, delayMs: delay, verbose: params.logVerbose });
      }
    })();
  }

  if (typeof window !== "undefined") {
    if (!window.figma) window.figma = {};
    window.figma.captureForDesign = captureForDesign;
    window.figma.__e2fCaptureRaw = captureRawJson;
    window.figma.__e2fWriteClipboard = writeClipboardPayload;

    /** E2F Patch: unshadowed element picker bound to E2F Phase-1 cancel flag `window.__h2fCancelSelectElement`. */
    window.figma.startSelectElement = function startSelectElement() {
      try {
        const cursorStyle = document.createElement("style");
        cursorStyle.textContent = "*{cursor:crosshair !important}@keyframes e2fpop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}";
        document.head.appendChild(cursorStyle);

        const host = document.createElement("div");
        host.id = TOOLBAR_HOST_ID;
        host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none";

        const box = document.createElement("div");
        box.style.cssText = "position:fixed;pointer-events:none;border:1px dashed #9E31FC;background:rgba(158,49,252,0.15);border-radius:3px;box-sizing:border-box;z-index:2147483645;display:none";

        const badge = document.createElement("div");
        badge.style.cssText = "position:fixed;pointer-events:none;background:rgba(255,255,255,0.9);color:#2c2c2c;padding:4px 8px;border-radius:3px;font:500 12px/1 Inter,ui-sans-serif,system-ui,sans-serif;white-space:nowrap;z-index:2147483646;display:none";

        const borderWrap = document.createElement("div");
        borderWrap.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);padding:1px;border-radius:9px;z-index:2147483647;pointer-events:auto";

        const bar = document.createElement("div");
        bar.style.cssText = "display:flex;align-items:center;width:max-content;min-width:265px;height:40px;padding:0 8px;border-radius:8px;background:#2c2c2c;box-shadow:0 1px 3px 0 rgba(0,0,0,.15),0 0 .5px 0 rgba(0,0,0,.3);box-sizing:border-box;overflow:hidden;position:relative;color:rgba(255,255,255,0.9);font:400 16px/normal Inter,ui-sans-serif,system-ui,sans-serif;animation:e2fpop .3s ease-out";

        const ico = document.createElementNS(SVG_NS, "svg");
        ico.setAttribute("width", "24");
        ico.setAttribute("height", "24");
        ico.setAttribute("viewBox", "0 0 24 24");
        ico.setAttribute("fill", "none");
        ico.style.cssText = "flex:0 0 auto;display:block";
        const arrow = document.createElementNS(SVG_NS, "path");
        arrow.setAttribute("d", "M8.5 8.5l8 3-3.2 1.3L12 16z");
        arrow.setAttribute("fill", "rgba(255,255,255,0.9)");
        const ring = document.createElementNS(SVG_NS, "circle");
        ring.setAttribute("cx", "8");
        ring.setAttribute("cy", "8");
        ring.setAttribute("r", "3.2");
        ring.setAttribute("stroke", "rgba(255,255,255,0.55)");
        ring.setAttribute("stroke-width", "1.3");
        ico.appendChild(arrow);
        ico.appendChild(ring);

        const prompt = document.createElement("span");
        prompt.textContent = "Select an element to capture";
        prompt.style.cssText = "flex-grow:1;text-align:left;padding:0 8px;color:rgba(255,255,255,0.9);white-space:nowrap";

        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = "display:inline-flex;align-items:center;justify-content:center;height:24px;padding:0 8px;margin-left:8px;border:1px solid rgba(255,255,255,0.1);border-radius:4px;background:transparent;color:rgba(255,255,255,0.9);font:inherit;cursor:pointer;white-space:nowrap";

        bar.appendChild(ico);
        bar.appendChild(prompt);
        bar.appendChild(cancelBtn);
        borderWrap.appendChild(bar);
        host.appendChild(box);
        host.appendChild(badge);
        host.appendChild(borderWrap);
        document.documentElement.appendChild(host);

        let deg = 0;
        (function spinBorder() {
          if (!host || !host.isConnected) return;
          deg = (deg + 1.5) % 360;
          borderWrap.style.background = `conic-gradient(from ${deg}deg,rgba(255,255,255,0) 0%,rgba(255,255,255,0.06) 10%,rgba(255,255,255,0.32) 20%,rgba(255,255,255,0.06) 30%,rgba(255,255,255,0) 40%)`;
          requestAnimationFrame(spinBorder);
        })();

        let currentEl = null;
        function describeTarget(el) {
          let label = el.tagName.toLowerCase();
          if (el.id) label += `#${el.id}`;
          else if (el.classList.length) label += `.${el.classList[0]}`;
          const r = el.getBoundingClientRect();
          return `${label}  ${Math.round(r.width)} x ${Math.round(r.height)}`;
        }

        function onMove(ev) {
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          if (!el || el === host || el === box || el === badge || el === borderWrap || borderWrap.contains(el)) return;
          currentEl = el;
          const r = el.getBoundingClientRect();
          assignCss(box, { display: "block", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
          badge.textContent = describeTarget(el);
          badge.style.display = "block";
          let top = r.top - 26;
          if (top < 4) top = r.top + 4;
          badge.style.left = `${Math.max(4, r.left)}px`;
          badge.style.top = `${top}px`;
        }

        function detach() {
          document.removeEventListener("mousemove", onMove, true);
          document.removeEventListener("click", onPick, true);
          document.removeEventListener("keydown", onKey, true);
          try { cursorStyle.remove(); } catch (_) {}
        }

        function cancel() {
          detach();
          try { window.__h2fCancelSelectElement = true; } catch (_) {}
          host.remove();
        }

        function onPick(ev) {
          if (borderWrap.contains(ev.target)) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (!currentEl) return;
          const picked = currentEl;
          detach();
          box.style.display = "none";
          badge.style.display = "none";
          borderWrap.style.display = "none";
          let sel = null;
          try { sel = buildUniqueSelector(picked); } catch (_) {}
          try {
            Promise.resolve(window.figma.captureForDesign({ selector: sel || picked, verbose: false })).then(
              () => host.remove(),
              () => host.remove()
            );
          } catch (_) {
            host.remove();
          }
        }

        function onKey(ev) {
          if (ev.key === "Escape") {
            ev.preventDefault();
            cancel();
          }
        }

        cancelBtn.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); cancel(); }, true);
        document.addEventListener("mousemove", onMove, true);
        document.addEventListener("click", onPick, true);
        document.addEventListener("keydown", onKey, true);
      } catch (_) {}
    };

    runHashAutoCapture();
  }
})();
