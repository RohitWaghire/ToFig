import {
  DEFAULT_ICONS,
  ICON_ANIM_DIR,
  ICON_ANIM_INTERVAL_MS,
  ICON_BUSY_FRAMES,
  ICON_BUSY_STATIC_FRAME,
  ICON_DIM_ALPHA,
  ICON_DONE_FRAMES,
  POPUP_VERSION,
  RESTRICTED_URL_PREFIXES,
} from "./constants.js";

let iconTimer = null;
let cachedFramesPromise = null;
let cachedDimPromise = null;
let animRunId = 0;
let reducedMotion = false;
let isSettling = false;
let isBusy = false;

export function isRestrictedUrl(url) {
  if (!url) return true;
  return RESTRICTED_URL_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export function isFileUrl(url) {
  return !!url && url.startsWith("file://");
}

export function hasFileAccess() {
  return new Promise((resolve) => {
    try {
      chrome.extension.isAllowedFileSchemeAccess((allowed) => resolve(!!allowed));
    } catch {
      resolve(false);
    }
  });
}

function getFramePath(kind, size, index) {
  return `${ICON_ANIM_DIR}${kind}-${size}-${String(index + 1).padStart(2, "0")}.png`;
}

async function decodeFrame(relativePath, size, alpha) {
  const response = await fetch(chrome.runtime.getURL(relativePath));
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const ctx = new OffscreenCanvas(size, size).getContext("2d");
    if (alpha != null) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = alpha;
    }
    ctx.drawImage(bitmap, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size);
  } finally {
    bitmap.close();
  }
}

function getDimIcons() {
  if (!cachedDimPromise) {
    cachedDimPromise = (async () => ({
      16: await decodeFrame("icons/icon128.png", 16, ICON_DIM_ALPHA),
      32: await decodeFrame("icons/icon128.png", 32, ICON_DIM_ALPHA),
    }))().catch(() => {
      cachedDimPromise = null;
      return null;
    });
  }
  return cachedDimPromise;
}

function getAnimationFrames() {
  if (!cachedFramesPromise) {
    cachedFramesPromise = (async () => {
      const loadSequence = async (kind, count) => {
        const frames = [];
        for (let i = 0; i < count; i++) {
          frames.push({
            16: await decodeFrame(getFramePath(kind, 16, i), 16),
            32: await decodeFrame(getFramePath(kind, 32, i), 32),
          });
        }
        return frames;
      };
      return {
        busy: await loadSequence("busy", ICON_BUSY_FRAMES),
        done: await loadSequence("done", ICON_DONE_FRAMES),
      };
    })().catch(() => {
      cachedFramesPromise = null;
      return null;
    });
  }
  return cachedFramesPromise;
}

function stopIconAnimation() {
  animRunId++;
  if (iconTimer) {
    clearTimeout(iconTimer);
    iconTimer = null;
  }
}

export async function restoreDefaultIcon() {
  stopIconAnimation();
  isSettling = false;
  isBusy = false;
  try {
    await chrome.action.setIcon({ path: DEFAULT_ICONS });
  } catch {
    // Ignore tab/window disposal races.
  }
}

async function readPrefersReducedMotion(tabId) {
  try {
    const result = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: () => {
        try {
          return matchMedia("(prefers-reduced-motion: reduce)").matches;
        } catch {
          return false;
        }
      },
    });
    return !!(result && result[0] && result[0].result);
  } catch {
    return false;
  }
}

async function startBusyAnimation() {
  const frames = await getAnimationFrames();
  if (!frames) return;
  stopIconAnimation();
  const runId = ++animRunId;
  isBusy = true;
  let frameIndex = reducedMotion ? ICON_BUSY_STATIC_FRAME : 0;

  const step = async () => {
    if (runId !== animRunId) return;
    try {
      await chrome.action.setIcon({
        imageData: frames.busy[frameIndex % frames.busy.length],
      });
    } catch {
      // Ignore icon update failures.
    }
    if (runId !== animRunId || reducedMotion) return;
    frameIndex++;
    iconTimer = setTimeout(step, ICON_ANIM_INTERVAL_MS);
  };

  await step();
}

export function beginBusyIcon(tabId) {
  (async () => {
    reducedMotion = await readPrefersReducedMotion(tabId);
    await startBusyAnimation();
  })().catch(() => {});
}

export async function playSuccessIcon() {
  const frames = await getAnimationFrames();
  if (!frames || reducedMotion) return restoreDefaultIcon();

  stopIconAnimation();
  const runId = ++animRunId;
  isSettling = true;

  try {
    for (let i = 0; i < frames.done.length; i++) {
      if (runId !== animRunId) return;
      try {
        await chrome.action.setIcon({ imageData: frames.done[i] });
      } catch {
        // Ignore transient errors.
      }
      await new Promise((resolve) => setTimeout(resolve, ICON_ANIM_INTERVAL_MS));
    }
    if (runId === animRunId) {
      await restoreDefaultIcon();
    }
  } finally {
    isSettling = false;
  }
}

export function settleIcon() {
  if (!isSettling) {
    restoreDefaultIcon().catch(() => {});
  }
}

export async function syncActionPopup(tabId, url, isActive) {
  let popup = "";
  let unsupported = false;

  if (isRestrictedUrl(url)) {
    popup = `unsupported.html?v=${POPUP_VERSION}`;
    unsupported = true;
  } else if (isFileUrl(url) && !(await hasFileAccess())) {
    popup = `unsupported.html?reason=file&v=${POPUP_VERSION}`;
    unsupported = true;
  }

  try {
    await chrome.action.setPopup({ tabId, popup });
  } catch {
    // Tab may have closed.
  }

  if (!isActive || isBusy || isSettling) return;
  if (!unsupported) {
    try {
      await chrome.action.setIcon({ path: DEFAULT_ICONS });
    } catch {}
    return;
  }

  const dimIcons = await getDimIcons();
  try {
    if (dimIcons) {
      await chrome.action.setIcon({ imageData: dimIcons });
    } else {
      await chrome.action.setIcon({ path: DEFAULT_ICONS });
    }
  } catch {}
}
