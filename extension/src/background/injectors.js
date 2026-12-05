/**
 * Self-contained functions serialized and injected into target tab MAIN world
 * via `chrome.scripting.executeScript({ func })`.
 *
 * IMPORTANT: Each exported function below MUST remain completely self-contained
 * (no references to outer module imports or shared closures) because Chrome
 * serializes only `func.toString()` into the page realm.
 */

export function showEdgeGlow() {
  try {
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
  } catch {}

  const existing = document.getElementById("__h2f_edge_glow_host__");
  if (existing) existing.remove();

  const host = document.createElement("div");
  host.id = "__h2f_edge_glow_host__";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent =
    "@keyframes h2fGlowFade { 0% { opacity: 0; } 18% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }" +
    ".h2f-glow-wrap { position: fixed; inset: 0; pointer-events: none; z-index: 2147483646; overflow: hidden; animation: h2fGlowFade 2.5s ease-in-out forwards; }" +
    ".h2f-wave-canvas { position: absolute; inset: 0; pointer-events: none; width: 100%; height: 100%; display: block; -webkit-mask-image: linear-gradient(to bottom, transparent 0%, transparent 65%, rgba(0,0,0,0.5) 68%, black 72%); mask-image: linear-gradient(to bottom, transparent 0%, transparent 65%, rgba(0,0,0,0.5) 68%, black 72%); }" +
    ".h2f-wave-logo { position: absolute; left: 50%; bottom: 6%; transform: translateX(-50%); width: 180px; height: auto; max-width: 40vw; pointer-events: none; user-select: none; filter: drop-shadow(0 4px 24px rgba(0,0,0,0.35)); }";
  shadow.appendChild(style);

  const wrap = document.createElement("div");
  wrap.className = "h2f-glow-wrap";

  const canvas = document.createElement("canvas");
  canvas.className = "h2f-wave-canvas";
  wrap.appendChild(canvas);

  if (window.__h2fE2fLogoUrl) {
    const logo = document.createElement("img");
    logo.className = "h2f-wave-logo";
    logo.src = window.__h2fE2fLogoUrl;
    logo.alt = "";
    wrap.appendChild(logo);
  }

  shadow.appendChild(wrap);
  host.style.cssText =
    "position: fixed; top: 0; left: 0; width: 0; height: 0; pointer-events: none; z-index: 2147483646;";
  document.documentElement.appendChild(host);

  (function hardenHost(el) {
    Object.assign(el.style, {
      position: "fixed",
      top: "0",
      left: "0",
      right: "auto",
      bottom: "auto",
      width: "0",
      height: "0",
      maxWidth: "none",
      maxHeight: "none",
      margin: "0",
      border: "0",
      padding: "0",
      background: "transparent",
      overflow: "visible",
      pointerEvents: "none",
    });
    try {
      if (typeof el.showPopover === "function") {
        el.setAttribute("popover", "manual");
        el.showPopover();
      }
    } catch {
      try {
        el.removeAttribute("popover");
      } catch {}
    }
    try {
      const obs = new MutationObserver(() => {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
        if (el.getAttribute("aria-hidden") === "true")
          el.removeAttribute("aria-hidden");
        if (el.hasAttribute("popover") && typeof el.showPopover === "function") {
          try {
            if (!el.matches(":popover-open")) el.showPopover();
          } catch {}
        }
      });
      obs.observe(el, {
        attributes: true,
        attributeFilter: ["inert", "aria-hidden", "popover"],
      });
      el.__e2fGuardObs = obs;
    } catch {}
    try {
      [
        "pointerdown",
        "pointerup",
        "mousedown",
        "mouseup",
        "click",
        "dblclick",
        "touchstart",
        "touchend",
        "focusin",
        "focusout",
      ].forEach((evName) => {
        el.addEventListener(evName, (ev) => ev.stopPropagation(), false);
      });
      el.addEventListener(
        "mousedown",
        (ev) => {
          const path = ev.composedPath();
          for (let i = 0; i < path.length; i++) {
            if (path[i] === el) return;
            if (path[i].nodeName === "BUTTON") {
              ev.preventDefault();
              return;
            }
          }
        },
        true
      );
    } catch {}
  })(host);

  const ctx = canvas.getContext("2d", { alpha: true });
  const startMs = Date.now();
  let rafId = null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0;
  let height = 0;

  const palette = [
    "#F0127C",
    "#FF5CA8",
    "#9E31FC",
    "#B968FF",
    "#2E7BFC",
    "#6FA8FF",
    "#00BDF2",
    "#5FE8FF",
  ].slice();
  for (let i = palette.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [palette[i], palette[j]] = [palette[j], palette[i]];
  }

  const waveCount = 3 + Math.floor(3 * Math.random());
  const waves = [];
  for (let i = 0; i < waveCount; i++) {
    waves.push({
      height: 0.1 + 0.18 * Math.random(),
      freq: 0.6 + 1.2 * Math.random(),
      amplitude: 0.015 + 0.04 * Math.random(),
      speedX: 0.2 + 0.45 * Math.random(),
      phase: Math.random() * Math.PI * 2,
      c1: palette[i % palette.length],
      c2: palette[(i + 1) % palette.length],
      c3: palette[(i + 2) % palette.length],
    });
  }
  waves.sort((a, b) => b.height - a.height);

  function resize() {
    const rect = wrap.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const onResize = () => resize();
  window.addEventListener("resize", onResize);
  resize();

  const twoPi = 2 * Math.PI;
  rafId = requestAnimationFrame(function tick() {
    const elapsedSec = 0.001 * (Date.now() - startMs);
    ctx.clearRect(0, 0, width, height);
    ctx.filter = "blur(14px)";
    ctx.globalAlpha = 0.92;

    const baseBottom = height + 30;
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      const baseY = height - w.height * height;
      ctx.beginPath();
      ctx.moveTo(-30, baseBottom);
      for (let s = 0; s <= 64; s++) {
        const u = s / 64;
        const px = u * width;
        const py =
          baseY +
          Math.sin(u * w.freq * twoPi + elapsedSec * w.speedX + w.phase) *
            w.amplitude *
            height;
        if (s === 0) ctx.lineTo(-30, py);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(width + 30, baseBottom);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, w.c1);
      grad.addColorStop(0.5, w.c2);
      grad.addColorStop(1, w.c3);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    rafId = requestAnimationFrame(tick);
  });

  setTimeout(() => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener("resize", onResize);
    const el = document.getElementById("__h2f_edge_glow_host__");
    if (el) el.remove();
  }, 2600);
}

export function showScrollOverlay() {
  const t =
    window.__e2fT ||
    function (_key, def, params) {
      return params
        ? String(def).replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m))
        : def;
    };

  if (window.__h2fOverlay) return;
  window.__h2fCancelCapture = false;

  const host = document.createElement("div");
  host.id = "__h2f_prescroll_host__";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent =
    "@keyframes h2fSpin{from{transform:rotate(-90deg)}to{transform:rotate(270deg)}}" +
    "@keyframes h2fDash{0%{stroke-dasharray:12.57 37.7;stroke-dashoffset:0}50%{stroke-dasharray:42.73 7.54;stroke-dashoffset:-16.76}100%{stroke-dasharray:12.57 37.7;stroke-dashoffset:-50.27}}" +
    '.wrap{position:fixed;max-width:min(400px,calc(100vw - 32px));display:flex;align-items:center;gap:10px;padding:0 14px;min-height:40px;box-sizing:border-box;border-radius:8px;background:#2c2c2c;box-shadow:0 2px 14px 0 rgba(0,0,0,.15),0 0 .5px 0 rgba(0,0,0,.3);font-family:"Inter",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Hiragino Sans","Yu Gothic UI",Meiryo,"Apple SD Gothic Neo","Malgun Gothic","PingFang SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif;font-size:12px;font-weight:500;line-height:16px;letter-spacing:0.005em;color:rgba(255,255,255,0.9);pointer-events:none;z-index:2147483647}' +
    ".info{flex:1;min-width:0}.lbl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".bar{height:2px;background:rgba(255,255,255,.12);border-radius:1px;margin-top:5px;overflow:hidden}" +
    ".fill{height:100%;background:linear-gradient(90deg,#F0127C,#9E31FC,#2E7BFC,#00BDF2);border-radius:1px;width:0%;transition:width .35s ease}" +
    ".cancel{flex:0 0 auto;pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;min-height:24px;padding:0 8px;border:1px solid rgba(255,255,255,0.1);border-radius:4px;background:transparent;color:rgba(255,255,255,0.9);font-family:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap}" +
    ".cancel:hover{background:rgba(255,255,255,0.1)}.cancel:disabled{opacity:.5;cursor:default}";
  shadow.appendChild(style);

  const SVG_NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.style.cssText = "width:20px;height:20px;flex-shrink:0;overflow:visible";

  const defs = document.createElementNS(SVG_NS, "defs");
  const grad = document.createElementNS(SVG_NS, "linearGradient");
  grad.id = "h2fOvSG";
  grad.setAttribute("gradientUnits", "userSpaceOnUse");
  grad.setAttribute("x1", "18");
  grad.setAttribute("y1", "10");
  grad.setAttribute("x2", "2");
  grad.setAttribute("y2", "10");
  [
    ["0%", "#F0127C"],
    ["33%", "#9E31FC"],
    ["66%", "#2E7BFC"],
    ["100%", "#00BDF2"],
  ].forEach(([offset, color]) => {
    const stop = document.createElementNS(SVG_NS, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    grad.appendChild(stop);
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

  const spinnerGroup = document.createElementNS(SVG_NS, "g");
  spinnerGroup.style.cssText =
    "transform-origin:10px 10px;animation:h2fSpin 1.4s linear infinite";
  const arc = document.createElementNS(SVG_NS, "circle");
  arc.setAttribute("cx", "10");
  arc.setAttribute("cy", "10");
  arc.setAttribute("r", "8");
  arc.setAttribute("fill", "none");
  arc.setAttribute("stroke", "url(#h2fOvSG)");
  arc.setAttribute("stroke-width", "1.5");
  arc.setAttribute("stroke-linecap", "round");
  arc.setAttribute("stroke-dasharray", "12.57 37.7");
  arc.style.cssText = "animation:h2fDash 1.4s ease-in-out infinite";
  spinnerGroup.appendChild(arc);
  svg.appendChild(spinnerGroup);

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  const info = document.createElement("div");
  info.className = "info";
  const lbl = document.createElement("div");
  lbl.className = "lbl";
  lbl.textContent = t("preProgress", "Preparing page... {p}%", { p: 0 });
  const bar = document.createElement("div");
  bar.className = "bar";
  const fill = document.createElement("div");
  fill.className = "fill";
  bar.appendChild(fill);
  info.appendChild(lbl);
  info.appendChild(bar);
  wrap.appendChild(svg);
  wrap.appendChild(info);

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "cancel";
  cancelBtn.type = "button";
  cancelBtn.textContent = t("preCancel", "Cancel");
  cancelBtn.addEventListener("click", () => {
    window.__h2fCancelCapture = true;
    cancelBtn.disabled = true;
    const ov = window.__h2fOverlay;
    if (ov && ov.lbl) ov.lbl.textContent = t("preCancelling", "Cancelling…");
  });
  wrap.appendChild(cancelBtn);

  shadow.appendChild(wrap);
  document.documentElement.appendChild(host);

  (function hardenHost(el) {
    Object.assign(el.style, {
      position: "fixed",
      top: "0",
      left: "0",
      right: "auto",
      bottom: "auto",
      width: "0",
      height: "0",
      maxWidth: "none",
      maxHeight: "none",
      margin: "0",
      border: "0",
      padding: "0",
      background: "transparent",
      overflow: "visible",
      pointerEvents: "none",
    });
    try {
      if (typeof el.showPopover === "function") {
        el.setAttribute("popover", "manual");
        el.showPopover();
      }
    } catch {
      try {
        el.removeAttribute("popover");
      } catch {}
    }
    try {
      const obs = new MutationObserver(() => {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
        if (el.getAttribute("aria-hidden") === "true")
          el.removeAttribute("aria-hidden");
        if (el.hasAttribute("popover") && typeof el.showPopover === "function") {
          try {
            if (!el.matches(":popover-open")) el.showPopover();
          } catch {}
        }
      });
      obs.observe(el, {
        attributes: true,
        attributeFilter: ["inert", "aria-hidden", "popover"],
      });
      el.__e2fGuardObs = obs;
    } catch {}
    try {
      [
        "pointerdown",
        "pointerup",
        "mousedown",
        "mouseup",
        "click",
        "dblclick",
        "touchstart",
        "touchend",
        "focusin",
        "focusout",
      ].forEach((evName) => {
        el.addEventListener(evName, (ev) => ev.stopPropagation(), false);
      });
      el.addEventListener(
        "mousedown",
        (ev) => {
          const path = ev.composedPath();
          for (let i = 0; i < path.length; i++) {
            if (path[i] === el) return;
            if (path[i].nodeName === "BUTTON") {
              ev.preventDefault();
              return;
            }
          }
        },
        true
      );
    } catch {}
  })(host);

  const snapPos = window.__h2fSnapPos || "top-right";
  const horiz = snapPos.split("-")[1];
  if (snapPos.indexOf("bottom") === 0) {
    wrap.style.top = "auto";
    wrap.style.bottom = "16px";
  } else {
    wrap.style.bottom = "auto";
    wrap.style.top = "16px";
  }
  if (horiz === "left") {
    wrap.style.right = "auto";
    wrap.style.left = "16px";
    wrap.style.transform = "";
  } else if (horiz === "right") {
    wrap.style.left = "auto";
    wrap.style.right = "16px";
    wrap.style.transform = "";
  } else {
    wrap.style.right = "auto";
    wrap.style.left = "50%";
    wrap.style.transform = "translateX(-50%)";
  }

  window.__h2fOverlay = { host, lbl, fill };
}

export function showSuccessCard(durationMs) {
  const t =
    window.__e2fT ||
    function (_key, def, params) {
      return params
        ? String(def).replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m))
        : def;
    };
  const lifeMs = durationMs || 8000;

  try {
    const capToolbar = document.getElementById("__figma_capture_toolbar_host__");
    if (capToolbar) capToolbar.remove();
  } catch {}
  try {
    const prevSuccess = document.getElementById("__h2f_success_host__");
    if (prevSuccess) prevSuccess.remove();
  } catch {}
  if (window.__h2fSuccessTimers) {
    try {
      window.__h2fSuccessTimers.forEach(clearTimeout);
    } catch {}
  }
  window.__h2fSuccessTimers = [];

  const FONT_STACK =
    '"Inter",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Hiragino Sans","Yu Gothic UI",Meiryo,"Apple SD Gothic Neo","Malgun Gothic","PingFang SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';
  const SVG_NS = "http://www.w3.org/2000/svg";
  const snapPos = window.__h2fSnapPos || "top-right";
  const isTop = snapPos.indexOf("bottom") !== 0;
  const horiz = snapPos.split("-")[1];
  const originX = horiz === "left" ? "0%" : horiz === "right" ? "100%" : "50%";
  const originY = isTop ? "0%" : "100%";

  ["--h2fGlowAngle", "--h2fGlowAngle2"].forEach((name) => {
    try {
      CSS.registerProperty({
        name,
        syntax: "<angle>",
        initialValue: "0deg",
        inherits: false,
      });
    } catch {}
  });

  const glowColors = [
    "#F0127C",
    "#9E31FC",
    "#2E7BFC",
    "#00BDF2",
    "#FF5CA8",
    "#B968FF",
  ];
  function glowStops() {
    const shuffled = glowColors.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const count = 6 + Math.floor(4 * Math.random());
    const stops = [];
    let angle = 0;
    for (let i = 0; i < count; i++) {
      const slice = (360 - angle) / (count - i);
      const start = angle + slice * (0.3 + 0.35 * Math.random());
      const end = start + Math.max(6, slice * (0.12 + 0.25 * Math.random()));
      if (end > 355) break;
      stops.push(
        `${shuffled[i % shuffled.length]} ${Math.round(start)}deg ${Math.round(end)}deg`
      );
      angle = end;
    }
    stops.push(`${shuffled[0]} 360deg`);
    return stops.join(", ");
  }

  const conic1 = `conic-gradient(from var(--h2fGlowAngle) at ${originX} ${originY}, ${glowStops()})`;
  const conic2 = `conic-gradient(from var(--h2fGlowAngle2) at ${originX} ${originY}, ${glowStops()})`;
  const dur1 = `${(3.4 + 0.8 * Math.random()).toFixed(2)}s`;
  const dur2 = `${(5.2 + 1.5 * Math.random()).toFixed(2)}s`;

  ["--h2fBlobR1X", "--h2fBlobR1Y", "--h2fBlobR2X", "--h2fBlobR2Y"].forEach(
    (name) => {
      try {
        CSS.registerProperty({
          name,
          syntax: "<length-percentage>",
          initialValue: "80%",
          inherits: false,
        });
      } catch {}
    }
  );

  const maskGrad =
    `radial-gradient(var(--h2fBlobR1X) var(--h2fBlobR1Y) at ${originX} ${originY},#000 0%,#000 34%,rgba(0,0,0,.4) 60%,transparent 78%),` +
    `radial-gradient(var(--h2fBlobR2X) var(--h2fBlobR2Y) at ${originX} ${originY},#000 0%,#000 26%,rgba(0,0,0,.35) 56%,transparent 74%)`;

  const isDarkPage = (() => {
    function parseRgb(str) {
      if (!str) return null;
      const m = str.match(
        /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/
      );
      if (!m) return null;
      const a = m[4] === undefined ? 1 : parseFloat(m[4]);
      return a === 0 ? null : [+m[1], +m[2], +m[3]];
    }
    try {
      let rgb = parseRgb(
        getComputedStyle(document.documentElement).backgroundColor
      );
      if (!rgb && document.body) {
        rgb = parseRgb(getComputedStyle(document.body).backgroundColor);
      }
      return rgb
        ? 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < 128
        : false;
    } catch {
      return false;
    }
  })();

  let stopDots = null;
  const host = document.createElement("div");
  host.id = "__h2f_success_host__";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent =
    "@keyframes h2fSuccPop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}" +
    "@keyframes h2fSuccBar{from{width:100%}to{width:0%}}" +
    ".pos{position:fixed;z-index:2147483647}" +
    `.glow{position:fixed;inset:0;pointer-events:none;--h2fBlobR1X:34%;--h2fBlobR1Y:40%;--h2fBlobR2X:26%;--h2fBlobR2Y:48%;z-index:2147483646;animation:h2fGlowIn .5s ease-out,h2fGlowBlob 11s ease-in-out infinite;transition:opacity .4s ease;-webkit-mask-image:${maskGrad};mask-image:${maskGrad};-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}` +
    "@keyframes h2fGlowIn{from{opacity:0}to{opacity:1}}" +
    `.glowRing{position:absolute;inset:0;--h2fGlowAngle:0deg;--h2fGlowAngle2:0deg;background-blend-mode:lighten;filter:blur(50px) saturate(1.12);opacity:.85;animation:h2fGlowSpin ${dur1} linear infinite,h2fGlowSpin2 ${dur2} cubic-bezier(.45,.05,.55,.95) infinite}` +
    "@keyframes h2fGlowSpin{to{--h2fGlowAngle:360deg}}@keyframes h2fGlowSpin2{to{--h2fGlowAngle2:-360deg}}" +
    ".glowDots{position:absolute;inset:0;pointer-events:none}" +
    `.stack{display:flex;flex-direction:${isTop ? "column" : "column-reverse"};align-items:center;gap:12px;font-family:${FONT_STACK};animation:h2fSuccPop .28s cubic-bezier(.22,.61,.36,1);transition:opacity .3s ease}` +
    `.pill{display:flex;flex-direction:column;background:#2c2c2c;border:1px solid rgba(255,255,255,0.08);max-width:min(360px,calc(100vw - 32px));border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,0.30),0 0 .5px 0 rgba(0,0,0,0.4);overflow:hidden;font-family:${FONT_STACK};color:rgba(255,255,255,0.92)}` +
    ".pillrow{display:flex;align-items:center;gap:10px;min-height:40px;padding:0 14px;white-space:normal;font-size:13px;font-weight:500;letter-spacing:.005em}" +
    ".bar{height:3px;background:rgba(255,255,255,0.12);width:100%}" +
    `.fill{height:100%;background:linear-gradient(90deg,#F0127C,#9E31FC,#2E7BFC,#00BDF2);animation:h2fSuccBar ${lifeMs}ms linear forwards}` +
    ".float{display:flex;flex-direction:column;align-items:center;gap:10px}" +
    ".hint{font-size:12px;font-weight:500;color:rgba(255,255,255,0.9);white-space:normal;max-width:min(300px,calc(100vw - 32px));text-shadow:0 1px 3px rgba(0,0,0,0.6),0 0 2px rgba(0,0,0,0.45)}" +
    ".keys{display:flex;align-items:center;gap:8px}" +
    `.cap{display:inline-flex;align-items:center;justify-content:center;height:40px;box-sizing:border-box;background:#18181b;color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:8px;box-shadow:0 0 0 1px #000,0 6px 16px rgba(0,0,0,0.45),inset 0 1px 0 rgba(255,255,255,0.08);font-family:${FONT_STACK};font-weight:500;line-height:1;-webkit-user-select:none;user-select:none}` +
    ".cap.sq{width:40px;font-size:16px}.cap.cmd{width:40px;font-size:20px}.cap.wide{padding:0 14px;min-width:40px;font-size:15px;white-space:nowrap}" +
    "@keyframes h2fGlowBlob{0%,100%{--h2fBlobR1X:34%;--h2fBlobR1Y:40%;--h2fBlobR2X:26%;--h2fBlobR2Y:48%}33%{--h2fBlobR1X:28%;--h2fBlobR1Y:50%;--h2fBlobR2X:34%;--h2fBlobR2Y:38%}66%{--h2fBlobR1X:40%;--h2fBlobR1Y:44%;--h2fBlobR2X:24%;--h2fBlobR2Y:46%}}";
  shadow.appendChild(style);

  const pos = document.createElement("div");
  pos.className = "pos";
  const glow = document.createElement("div");
  glow.className = "glow";
  const glowRing = document.createElement("div");
  glowRing.className = "glowRing";
  glowRing.style.background = `${conic1}, ${conic2}`;
  glow.appendChild(glowRing);

  const dotsCanvas = document.createElement("canvas");
  dotsCanvas.className = "glowDots";
  glow.appendChild(dotsCanvas);

  const stack = document.createElement("div");
  stack.className = "stack";

  const pill = document.createElement("div");
  pill.className = "pill";
  const pillRow = document.createElement("div");
  pillRow.className = "pillrow";
  const checkSvg = document.createElementNS(SVG_NS, "svg");
  checkSvg.setAttribute("viewBox", "0 0 24 24");
  checkSvg.setAttribute("fill", "none");
  checkSvg.setAttribute("stroke", "#00BDF2");
  checkSvg.setAttribute("stroke-width", "2");
  checkSvg.setAttribute("stroke-linecap", "round");
  checkSvg.setAttribute("stroke-linejoin", "round");
  checkSvg.style.cssText = "width:18px;height:18px;flex-shrink:0";
  const checkPath = document.createElementNS(SVG_NS, "path");
  checkPath.setAttribute("d", "M20 6 9 17l-5-5");
  checkSvg.appendChild(checkPath);
  const readySpan = document.createElement("span");
  readySpan.textContent = t("cardReady", "All set! Ready to paste in Figma.");
  pillRow.appendChild(checkSvg);
  pillRow.appendChild(readySpan);

  const bar = document.createElement("div");
  bar.className = "bar";
  const fill = document.createElement("div");
  fill.className = "fill";
  bar.appendChild(fill);
  pill.appendChild(pillRow);
  pill.appendChild(bar);

  const floatBox = document.createElement("div");
  floatBox.className = "float";
  const hint = document.createElement("div");
  hint.className = "hint";
  hint.textContent = t("cardHint", "Open Figma, then paste your design");
  const keys = document.createElement("div");
  keys.className = "keys";

  function makeKeyCap(label, cls) {
    const cap = document.createElement("div");
    cap.className = `cap ${cls}`;
    cap.textContent = label;
    return cap;
  }

  const uaPlatform = `${navigator.userAgent || ""} ${navigator.platform || ""}`;
  if (/Mac|iPhone|iPad|iPod/i.test(uaPlatform) && !/Windows/i.test(uaPlatform)) {
    keys.appendChild(makeKeyCap("⌘", "cmd"));
    keys.appendChild(makeKeyCap("V", "sq"));
  } else {
    keys.appendChild(makeKeyCap(t("cardKeyCtrl", "Ctrl"), "wide"));
    keys.appendChild(makeKeyCap("V", "sq"));
  }

  floatBox.appendChild(hint);
  floatBox.appendChild(keys);
  stack.appendChild(pill);
  stack.appendChild(floatBox);
  pos.appendChild(stack);
  shadow.appendChild(glow);
  shadow.appendChild(pos);
  document.documentElement.appendChild(host);

  (function hardenHost(el) {
    Object.assign(el.style, {
      position: "fixed",
      top: "0",
      left: "0",
      right: "auto",
      bottom: "auto",
      width: "0",
      height: "0",
      maxWidth: "none",
      maxHeight: "none",
      margin: "0",
      border: "0",
      padding: "0",
      background: "transparent",
      overflow: "visible",
      pointerEvents: "none",
    });
    try {
      if (typeof el.showPopover === "function") {
        el.setAttribute("popover", "manual");
        el.showPopover();
      }
    } catch {
      try {
        el.removeAttribute("popover");
      } catch {}
    }
    try {
      const obs = new MutationObserver(() => {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
        if (el.getAttribute("aria-hidden") === "true")
          el.removeAttribute("aria-hidden");
        if (el.hasAttribute("popover") && typeof el.showPopover === "function") {
          try {
            if (!el.matches(":popover-open")) el.showPopover();
          } catch {}
        }
      });
      obs.observe(el, {
        attributes: true,
        attributeFilter: ["inert", "aria-hidden", "popover"],
      });
      el.__e2fGuardObs = obs;
    } catch {}
  })(host);

  if (isTop) {
    pos.style.bottom = "auto";
    pos.style.top = "16px";
  } else {
    pos.style.top = "auto";
    pos.style.bottom = "16px";
  }
  if (horiz === "left") {
    pos.style.right = "auto";
    pos.style.left = "16px";
    pos.style.transform = "";
  } else if (horiz === "right") {
    pos.style.left = "auto";
    pos.style.right = "16px";
    pos.style.transform = "";
  } else {
    pos.style.right = "auto";
    pos.style.left = "50%";
    pos.style.transform = "translateX(-50%)";
  }

  try {
    stopDots = (function initDotField(canvasEl, getBounds, dark) {
      const ctx = canvasEl.getContext("2d", { alpha: true });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let dots = [];
      let w = 0;
      let h = 0;
      let frame = 0;
      let rafId = null;
      const twoPi = 2 * Math.PI;
      const cStart = dark ? "#1a1a2e" : "#ffffff";
      const cEnd = dark ? "#0a0a1a" : "#f0f0f5";

      function resize() {
        const b = getBounds();
        w = b.w;
        h = b.h;
        canvasEl.width = Math.max(1, Math.floor(w * dpr));
        canvasEl.height = Math.max(1, Math.floor(h * dpr));
        canvasEl.style.width = `${w}px`;
        canvasEl.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const step = 20.2;
        const cols = Math.floor(w / step);
        const rows = Math.floor(h / step);
        const ox = (w % step) / 2;
        const oy = (h % step) / 2;
        dots = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            dots.push({ ax: ox + c * step + 10.1, ay: oy + r * step + 10.1 });
          }
        }
      }

      const onResize = () => resize();
      window.addEventListener("resize", onResize);
      resize();

      rafId = requestAnimationFrame(function tick() {
        const phase = 0.02 * ++frame;
        ctx.clearRect(0, 0, w, h);
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, cStart);
        grad.addColorStop(1, cEnd);
        ctx.fillStyle = grad;
        ctx.beginPath();
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const px = d.ax + 24 * Math.cos(0.03 * d.ay + 0.7 * phase) * 0.5;
          const py = d.ay + 24 * Math.sin(0.03 * d.ax + phase);
          let radius = 1.1;
          if (((2654435761 * i) ^ (frame >> 3)) >>> 0 % 100 < 3) {
            radius = 1.1 * 1.8;
          }
          ctx.moveTo(px + radius, py);
          ctx.arc(px, py, radius, 0, twoPi);
        }
        ctx.fill();
        rafId = requestAnimationFrame(tick);
      });

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("resize", onResize);
      };
    })(
      dotsCanvas,
      () => {
        const rect = glow.getBoundingClientRect();
        return { w: rect.width, h: rect.height };
      },
      isDarkPage
    );
  } catch {}

  window.__h2fSuccessTimers.push(
    setTimeout(() => {
      try {
        stack.style.opacity = "0";
        glow.style.opacity = "0";
      } catch {}
    }, lifeMs - 300)
  );

  window.__h2fSuccessTimers.push(
    setTimeout(() => {
      if (window.__h2fSuccessTimers) {
        try {
          window.__h2fSuccessTimers.forEach(clearTimeout);
        } catch {}
        window.__h2fSuccessTimers = [];
      }
      try {
        if (stopDots) stopDots();
      } catch {}
      try {
        host.remove();
      } catch {}
    }, lifeMs)
  );
}

export function installI18n(bundle) {
  const dict = (bundle && bundle.m) || {};
  const bcp = (bundle && bundle.bcp) || "en";
  let defaultNumFmt = null;
  let pluralRules = null;

  function formatNumber(val, decimals) {
    try {
      if (decimals == null) {
        defaultNumFmt ||= new Intl.NumberFormat(bcp);
        return defaultNumFmt.format(val);
      }
      return new Intl.NumberFormat(bcp, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(val);
    } catch {
      return decimals == null ? String(val) : Number(val).toFixed(decimals);
    }
  }

  function interpolate(template, params) {
    if (!params) return template;
    return String(template).replace(/\{(\w+)\}/g, (match, key) => {
      if (!(key in params)) return match;
      const val = params[key];
      return typeof val === "number" ? formatNumber(val) : String(val);
    });
  }

  window.__E2F_I18N = bundle;
  window.__e2fT = (key, fallback, params) =>
    interpolate(dict[key] != null ? dict[key] : fallback, params);

  window.__e2fN = (key, count, fallback, params) => {
    let category = "other";
    try {
      pluralRules ||= new Intl.PluralRules(bcp);
      category = pluralRules.select(count);
    } catch {}
    let msg = dict[`${key}_${category}`];
    if (msg == null) msg = dict[`${key}_other`];
    if (msg == null) msg = fallback;
    return interpolate(msg, params);
  };

  window.__e2fNum = formatNumber;
  window.__e2fRich = (key, fallback, nodes) => {
    const template = dict[key] != null ? dict[key] : fallback;
    const out = [];
    const regex = /\{(\w+)\}/g;
    let last = 0;
    let match;
    while ((match = regex.exec(template))) {
      if (match.index > last) {
        out.push(document.createTextNode(template.slice(last, match.index)));
      }
      const replacement = nodes && nodes[match[1]];
      out.push(
        replacement && replacement.nodeType
          ? replacement
          : document.createTextNode(
              replacement == null ? match[0] : String(replacement)
            )
      );
      last = regex.lastIndex;
    }
    if (last < template.length) {
      out.push(document.createTextNode(template.slice(last)));
    }
    return out;
  };
}

export function installButtonTextNormalizer() {
  const BUTTON_INPUT_TYPES = { submit: 1, button: 1, reset: 1 };

  if (typeof window.__e2fAlignInputButtonText !== "function") {
    window.__e2fAlignInputButtonText = function alignInputButtons(rootNode) {
      if (!rootNode || typeof rootNode !== "object") return;

      let cachedLiveButtons = null;
      const matchedIndices = {};

      function parseNum(val) {
        const n = parseFloat(val);
        return isFinite(n) ? n : 0;
      }

      function matchLiveButton(textValue) {
        if (!cachedLiveButtons) {
          cachedLiveButtons = [];
          try {
            const inputs = document.getElementsByTagName("input");
            for (let i = 0; i < inputs.length; i++) {
              const inp = inputs[i];
              const type = (inp.getAttribute("type") || "").toLowerCase();
              if (
                BUTTON_INPUT_TYPES[type] &&
                inp.value &&
                inp.getClientRects &&
                inp.getClientRects().length > 0
              ) {
                cachedLiveButtons.push(inp);
              }
            }
          } catch {}
        }
        for (let i = 0; i < cachedLiveButtons.length; i++) {
          if (!matchedIndices[i] && cachedLiveButtons[i].value === textValue) {
            matchedIndices[i] = 1;
            return cachedLiveButtons[i];
          }
        }
        for (let i = 0; i < cachedLiveButtons.length; i++) {
          if (cachedLiveButtons[i].value === textValue) {
            return cachedLiveButtons[i];
          }
        }
        return null;
      }

      function measureTextRect(text, style) {
        let probe = null;
        try {
          probe = document.createElement("span");
          probe.textContent = text;
          const ps = probe.style;
          ps.cssText =
            "position:absolute;left:-99999px;top:0;margin:0;padding:0;border:0;white-space:pre;visibility:hidden;pointer-events:none;";
          const fontProps = [
            "fontFamily",
            "fontSize",
            "fontWeight",
            "fontStyle",
            "fontStretch",
            "fontVariant",
            "fontKerning",
            "fontFeatureSettings",
            "fontVariationSettings",
            "lineHeight",
            "letterSpacing",
            "wordSpacing",
            "textTransform",
          ];
          for (const prop of fontProps) {
            if (style[prop]) {
              try {
                ps[prop] = style[prop];
              } catch {}
            }
          }
          (document.body || document.documentElement).appendChild(probe);
          const range = document.createRange();
          range.selectNodeContents(probe);
          const rect = range.getBoundingClientRect();
          try {
            range.detach();
          } catch {}
          const w = rect.width > 0 ? rect.width : probe.offsetWidth;
          const h = rect.height > 0 ? rect.height : probe.offsetHeight;
          return w > 0 && h > 0 ? { width: w, height: h } : null;
        } catch {
          return null;
        } finally {
          if (probe && probe.parentNode) {
            try {
              probe.parentNode.removeChild(probe);
            } catch {}
          }
        }
      }

      function alignChild(textNode, inputRect, style) {
        const measured = measureTextRect(textNode.text || "", style);
        if (!measured) return;

        const innerX =
          inputRect.x +
          parseNum(style.borderLeftWidth) +
          parseNum(style.paddingLeft);
        const innerY =
          inputRect.y +
          parseNum(style.borderTopWidth) +
          parseNum(style.paddingTop);
        const innerW = Math.max(
          0,
          inputRect.width -
            parseNum(style.borderLeftWidth) -
            parseNum(style.borderRightWidth) -
            parseNum(style.paddingLeft) -
            parseNum(style.paddingRight)
        );
        const innerH = Math.max(
          0,
          inputRect.height -
            parseNum(style.borderTopWidth) -
            parseNum(style.borderBottomWidth) -
            parseNum(style.paddingTop) -
            parseNum(style.paddingBottom)
        );

        const clampedW = Math.min(measured.width, innerW);
        const measuredH = measured.height;
        let align = style.textAlign || "center";
        const dir = style.direction || "ltr";
        if (align === "start") align = dir === "rtl" ? "right" : "left";
        else if (align === "end") align = dir === "rtl" ? "left" : "right";
        else if (align !== "left" && align !== "right") align = "center";

        const x =
          align === "left"
            ? innerX
            : align === "right"
              ? innerX + innerW - clampedW
              : innerX + (innerW - clampedW) / 2;
        const y = innerY + (innerH - measuredH) / 2;
        textNode.rect = { x, y, width: clampedW, height: measuredH };
      }

      (function walk(node) {
        if (!node || typeof node !== "object") return;
        if (node.tag === "INPUT") {
          try {
            const children = node.childNodes;
            const rect = node.rect;
            if (children && rect && rect.width > 0 && rect.height > 0) {
              const t = node.relativeTransform;
              const isTransformed =
                !!t && (t.a !== 1 || t.b !== 0 || t.c !== 0 || t.d !== 1);
              if (!rect.quad && !isTransformed) {
                const valueText = children.find(
                  (c) =>
                    c &&
                    c.nodeType === 3 &&
                    typeof c.id === "string" &&
                    c.id.slice(-6) === "-value"
                );
                if (
                  valueText &&
                  valueText.rect &&
                  Math.abs(valueText.rect.x - rect.x) <= 0.5 &&
                  Math.abs(valueText.rect.width - rect.width) <= 0.5
                ) {
                  const live = matchLiveButton(valueText.text);
                  const style = live
                    ? window.getComputedStyle(live)
                    : {
                        fontFamily: node.styles?.fontFamily || "sans-serif",
                        fontSize: node.styles?.fontSize || "13.3333px",
                        fontWeight: node.styles?.fontWeight || "400",
                        fontStyle: node.styles?.fontStyle || "normal",
                        fontStretch: node.styles?.fontStretch || "normal",
                        fontVariant: node.styles?.fontVariant || "normal",
                        fontKerning: node.styles?.fontKerning || "auto",
                        fontFeatureSettings:
                          node.styles?.fontFeatureSettings || "normal",
                        fontVariationSettings:
                          node.styles?.fontVariationSettings || "normal",
                        lineHeight: node.styles?.lineHeight || "normal",
                        letterSpacing: node.styles?.letterSpacing || "normal",
                        wordSpacing: node.styles?.wordSpacing || "normal",
                        textTransform: node.styles?.textTransform || "none",
                        borderLeftWidth: node.styles?.borderLeftWidth || "0px",
                        borderRightWidth:
                          node.styles?.borderRightWidth || "0px",
                        borderTopWidth: node.styles?.borderTopWidth || "0px",
                        borderBottomWidth:
                          node.styles?.borderBottomWidth || "0px",
                        paddingLeft: node.styles?.paddingLeft || "0px",
                        paddingRight: node.styles?.paddingRight || "0px",
                        paddingTop: node.styles?.paddingTop || "0px",
                        paddingBottom: node.styles?.paddingBottom || "0px",
                        textAlign: node.styles?.textAlign || "center",
                        direction: node.styles?.direction || "ltr",
                      };
                  alignChild(valueText, rect, style);
                }
              }
            }
          } catch {}
        }
        if (node.childNodes && node.childNodes.length) {
          for (const child of node.childNodes) walk(child);
        }
      })(rootNode);
    };
  }

  if (
    window === window.top &&
    typeof window.__e2fSpliceFrames !== "function"
  ) {
    window.__e2fSpliceFrames = function spliceInputOnly(jsonStr) {
      return new Promise((resolve) => {
        let parsed;
        try {
          parsed = JSON.parse(jsonStr);
        } catch {
          resolve(jsonStr);
          return;
        }
        try {
          window.__e2fAlignInputButtonText(parsed.root);
        } catch {}
        try {
          resolve(JSON.stringify(parsed));
        } catch {
          resolve(jsonStr);
        }
      });
    };
    window.__e2fButtonNormalizerOwnsSplice = true;
  }
}

export function installFrameMachinery(nonce) {
  const frameRefs = [];
  (function tagIframes() {
    const iframes = document.querySelectorAll("iframe");
    for (let i = 0; i < iframes.length; i++) {
      const iframe = iframes[i];
      if (!iframe.contentWindow) continue;
      let uuid;
      try {
        uuid =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `e2f-${i}-${Math.random().toString(36).slice(2)}`;
      } catch {
        uuid = `e2f-${i}-${Date.now ? Date.now() : 0}`;
      }
      try {
        iframe.setAttribute("aria-e2f-frameref", uuid);
      } catch {
        continue;
      }
      frameRefs.push({ uuid, el: iframe });
    }
  })();
  window.__e2fFrameRefs = frameRefs;

  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  function findNodeByRef(node, uuid) {
    if (!node || typeof node !== "object") return null;
    if (node.attributes && node.attributes["aria-e2f-frameref"] === uuid) {
      return node;
    }
    if (node.childNodes) {
      for (const child of node.childNodes) {
        const found = findNodeByRef(child, uuid);
        if (found) return found;
      }
    }
    return null;
  }

  function offsetAndRekey(node, dx, dy, frameUuid) {
    if (!node || typeof node !== "object") return;
    const rect = node.rect;
    if (rect) {
      if (typeof rect.x === "number") rect.x += dx;
      if (typeof rect.y === "number") rect.y += dy;
      const quad = rect.quad;
      if (quad) {
        for (const pt of [quad.p1, quad.p2, quad.p3, quad.p4]) {
          if (pt) {
            pt.x += dx;
            pt.y += dy;
          }
        }
      }
    }
    if (
      typeof node.placeholderUrl === "string" &&
      node.placeholderUrl.indexOf("rasterized:") === 0
    ) {
      node.placeholderUrl = `${frameUuid}:${node.placeholderUrl}`;
    }
    if (node.childNodes) {
      for (const child of node.childNodes) {
        offsetAndRekey(child, dx, dy, frameUuid);
      }
    }
  }

  function spliceChild(parentDoc, iframeNode, childDoc, iframeEl, frameUuid) {
    if (!childDoc || !childDoc.root || !iframeNode || !iframeNode.rect) return;
    let borderPadX = 0;
    let borderPadY = 0;
    try {
      const cs = getComputedStyle(iframeEl);
      borderPadX =
        (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0);
      borderPadY =
        (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.paddingTop) || 0);
    } catch {}

    const childRect = childDoc.root.rect || {};
    const cx = typeof childRect.x === "number" ? childRect.x : 0;
    const cy = typeof childRect.y === "number" ? childRect.y : 0;
    const dx = iframeNode.rect.x + borderPadX - cx;
    const dy = iframeNode.rect.y + borderPadY - cy;

    offsetAndRekey(childDoc.root, dx, dy, frameUuid);

    if (childDoc.assets) {
      parentDoc.assets ||= {};
      for (const key in childDoc.assets) {
        if (Object.prototype.hasOwnProperty.call(childDoc.assets, key)) {
          const targetKey =
            key.indexOf("rasterized:") === 0 ? `${frameUuid}:${key}` : key;
          if (!(targetKey in parentDoc.assets)) {
            parentDoc.assets[targetKey] = childDoc.assets[key];
          }
        }
      }
    }
    if (childDoc.fonts) {
      parentDoc.fonts ||= {};
      for (const key in childDoc.fonts) {
        if (
          Object.prototype.hasOwnProperty.call(childDoc.fonts, key) &&
          !(key in parentDoc.fonts)
        ) {
          parentDoc.fonts[key] = childDoc.fonts[key];
        }
      }
    }

    iframeNode.childNodes = [childDoc.root];
    try {
      const dr = childDoc.documentRect;
      if (dr) {
        if (typeof dr.height === "number" && dr.height > (iframeNode.rect.height || 0)) {
          iframeNode.rect.height = dr.height;
          if (iframeNode.rect.cssHeight != null) iframeNode.rect.cssHeight = dr.height;
        }
        if (typeof dr.width === "number" && dr.width > (iframeNode.rect.width || 0)) {
          iframeNode.rect.width = dr.width;
          if (iframeNode.rect.cssWidth != null) iframeNode.rect.cssWidth = dr.width;
        }
      }
    } catch {}
    if (iframeNode.attributes) {
      try {
        delete iframeNode.attributes["aria-e2f-frameref"];
      } catch {}
    }
  }

  function fillFrames(doc) {
    return new Promise((resolve) => {
      const tasks = [];
      for (const ref of frameRefs) {
        const node = findNodeByRef(doc.root, ref.uuid);
        if (!node) continue;
        if (ref.el && ref.el.contentWindow) {
          const win = ref.el.contentWindow;
          const requestId = ref.uuid;
          tasks.push(
            new Promise((res) => {
              let done = false;
              let acked = false;
              let ackTimer;
              let resultTimer;

              function finish(payload) {
                if (done) return;
                done = true;
                try {
                  window.removeEventListener("message", onMsg, true);
                } catch {}
                clearTimeout(ackTimer);
                clearTimeout(resultTimer);
                res(payload);
              }

              function onMsg(ev) {
                const d = ev.data;
                if (!d || d.requestId !== requestId || ev.source !== win) return;
                if (d.__e2f === "E2F_FRAME_ACK") {
                  if (!acked) {
                    acked = true;
                    clearTimeout(ackTimer);
                    resultTimer = setTimeout(() => finish(null), 30000);
                  }
                } else if (d.__e2f === "E2F_FRAME_RESULT") {
                  finish(d.payload || null);
                }
              }

              ackTimer = setTimeout(() => finish(null), 3000);
              window.addEventListener("message", onMsg, true);
              try {
                win.postMessage(
                  { __e2f: "E2F_CAPTURE_FRAME", requestId, nonce },
                  "*"
                );
              } catch {
                finish(null);
              }
            }).then((childDoc) => ({ ref, node, childDoc }))
          );
        } else if (node.attributes) {
          try {
            delete node.attributes["aria-e2f-frameref"];
          } catch {}
        }
      }

      Promise.all(tasks)
        .then((items) => {
          for (const item of items) {
            if (item.childDoc) {
              spliceChild(
                doc,
                item.node,
                item.childDoc,
                item.ref.el,
                item.ref.uuid
              );
            } else if (item.node.attributes) {
              try {
                delete item.node.attributes["aria-e2f-frameref"];
              } catch {}
            }
          }
          resolve(doc);
        })
        .catch(() => resolve(doc));
    });
  }

  if (window === window.top) {
    window.__e2fSpliceFrames = function spliceTopFrames(jsonStr) {
      return new Promise((resolve) => {
        const hasInputVal = jsonStr.indexOf('-value"') !== -1;
        if (!frameRefs.length && !hasInputVal) {
          resolve(jsonStr);
          return;
        }
        let parsed;
        try {
          parsed = JSON.parse(jsonStr);
        } catch {
          resolve(jsonStr);
          return;
        }
        try {
          if (window.__e2fAlignInputButtonText) {
            window.__e2fAlignInputButtonText(parsed.root);
          }
        } catch {}
        if (frameRefs.length) {
          fillFrames(parsed)
            .then(() => {
              try {
                resolve(JSON.stringify(parsed));
              } catch {
                resolve(jsonStr);
              }
            })
            .catch(() => resolve(jsonStr));
        } else {
          try {
            resolve(JSON.stringify(parsed));
          } catch {
            resolve(jsonStr);
          }
        }
      });
    };
  } else {
    if (window.__e2fResponder) {
      try {
        window.removeEventListener("message", window.__e2fResponder, true);
      } catch {}
    }
    const responder = (ev) => {
      const d = ev.data;
      if (
        !d ||
        d.__e2f !== "E2F_CAPTURE_FRAME" ||
        ev.source !== window.parent ||
        d.nonce !== nonce
      ) {
        return;
      }
      const origin = ev.origin;
      const requestId = d.requestId;
      const parentWin = ev.source;
      const post = (type, payload) => {
        try {
          parentWin.postMessage({ __e2f: type, requestId, payload }, origin);
        } catch {}
      };

      post("E2F_FRAME_ACK");
      if (!window.figma || !window.figma.__e2fCaptureRaw) {
        post("E2F_FRAME_RESULT", null);
        return;
      }

      Promise.resolve()
        .then(async () => {
          try {
            const vh = window.innerHeight || 0;
            const maxY = Math.max(
              0,
              (document.documentElement.scrollHeight || 0) - vh
            );
            const step = Math.floor(0.75 * vh) || 600;
            try {
              window.scrollTo(0, 0);
            } catch {}
            await delay(150);
            if (maxY > 0 && step > 0) {
              const steps = Math.min(Math.ceil(maxY / step), 40);
              for (let i = 1; i <= steps; i++) {
                try {
                  window.scrollTo(0, Math.min(i * step, maxY));
                } catch {}
                await delay(400);
              }
            }
            try {
              window.scrollTo(0, 0);
            } catch {}
            await delay(200);
          } catch {}
        })
        .then(() => window.figma.__e2fCaptureRaw("body"))
        .then((jsonStr) => {
          const parsed = JSON.parse(jsonStr);
          try {
            if (window.__e2fAlignInputButtonText) {
              window.__e2fAlignInputButtonText(parsed.root);
            }
          } catch {}
          return fillFrames(parsed).then(() => parsed);
        })
        .then((result) => post("E2F_FRAME_RESULT", result))
        .catch(() => post("E2F_FRAME_RESULT", null));
    };
    window.__e2fResponder = responder;
    window.addEventListener("message", responder, true);
  }
}

export function cleanupFrameTags() {
  try {
    const els = document.querySelectorAll("[aria-e2f-frameref]");
    for (let i = 0; i < els.length; i++) {
      els[i].removeAttribute("aria-e2f-frameref");
    }
  } catch {}
  try {
    window.__e2fSpliceFrames = undefined;
  } catch {}
  try {
    window.__e2fAlignInputButtonText = undefined;
  } catch {}
  try {
    window.__e2fButtonNormalizerOwnsSplice = undefined;
  } catch {}
  try {
    if (window.__e2fResponder) {
      window.removeEventListener("message", window.__e2fResponder, true);
      window.__e2fResponder = undefined;
    }
  } catch {}
  try {
    window.__e2fFrameRefs = undefined;
  } catch {}
}

export function installInspectScan(nonce) {
  function emptyOf(kind) {
    if (kind === "colors") return { colors: [], gradients: [] };
    if (kind === "overview") {
      return {
        nodeCount: 0,
        contrast: { samples: [], pass: 0, fail: 0 },
        layout: {
          space: [],
          padding: [],
          margin: [],
          gap: [],
          cardPadding: [],
          radius: [],
          durations: [],
          shadows: {},
          borders: {},
          comp: {},
          hover: {},
          hoverRules: 0,
          hoverCapped: false,
          keyframes: 0,
          reducedMotion: false,
          sheetsBlocked: 0,
          easings: {},
          animatedCount: 0,
          scroll: { libs: {}, scripts: {}, markers: {} },
          display: {
            grid: 0,
            flexRow: 0,
            flexCol: 0,
            stack: 0,
            multicol: 0,
            tracks: {},
          },
          width: null,
          framing: null,
          edges: null,
          icons: null,
          truncated: false,
        },
        breakpoints: [],
        sampleText: "",
      };
    }
    return [];
  }

  function mergeKind(kind, a, b) {
    try {
      if (window.__h2fScan?.merge?.[kind]) {
        return window.__h2fScan.merge[kind](a, b);
      }
    } catch {}
    return a;
  }

  function gatherChildren(kind) {
    const childWins = [];
    try {
      const iframes = document.querySelectorAll("iframe");
      for (let i = 0; i < iframes.length; i++) {
        if (iframes[i].contentWindow) childWins.push(iframes[i].contentWindow);
      }
    } catch {}
    if (!childWins.length) return Promise.resolve(emptyOf(kind));

    const promises = childWins.map(
      (win) =>
        new Promise((resolve) => {
          let done = false;
          let acked = false;
          let ackTimer;
          let resultTimer;
          const requestId =
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `h2fi-${Math.random().toString(36).slice(2)}`;

          function finish(payload) {
            if (done) return;
            done = true;
            try {
              window.removeEventListener("message", onMsg, true);
            } catch {}
            clearTimeout(ackTimer);
            clearTimeout(resultTimer);
            resolve(payload);
          }

          function onMsg(ev) {
            const d = ev.data;
            if (!d || d.requestId !== requestId || ev.source !== win) return;
            if (d.__h2fi === "E2F_INSPECT_ACK") {
              if (!acked) {
                acked = true;
                clearTimeout(ackTimer);
                resultTimer = setTimeout(() => finish(null), 4000);
              }
            } else if (d.__h2fi === "E2F_INSPECT_RESULT") {
              finish(d.payload || null);
            }
          }

          ackTimer = setTimeout(() => finish(null), 700);
          window.addEventListener("message", onMsg, true);
          try {
            win.postMessage(
              { __h2fi: "E2F_INSPECT_SCAN", requestId, nonce, kind },
              "*"
            );
          } catch {
            finish(null);
          }
        })
    );

    return Promise.all(promises)
      .then((results) => {
        let acc = emptyOf(kind);
        for (const r of results) {
          if (r) acc = mergeKind(kind, acc, r);
        }
        return acc;
      })
      .catch(() => emptyOf(kind));
  }

  if (window === window.top) {
    window.__h2fGatherFrames = (kind) => gatherChildren(kind);
  } else {
    if (window.__h2fInspectResponder) {
      try {
        window.removeEventListener("message", window.__h2fInspectResponder, true);
      } catch {}
    }
    const responder = (ev) => {
      const d = ev.data;
      if (
        !d ||
        d.__h2fi !== "E2F_INSPECT_SCAN" ||
        ev.source !== window.parent ||
        d.nonce !== nonce
      ) {
        return;
      }
      const origin = ev.origin;
      const requestId = d.requestId;
      const kind = d.kind;
      const parentWin = ev.source;
      const post = (type, payload) => {
        try {
          parentWin.postMessage({ __h2fi: type, requestId, payload }, origin);
        } catch {}
      };

      post("E2F_INSPECT_ACK");
      if (window.__h2fScan && typeof window.__h2fScan[kind] === "function") {
        let localData;
        try {
          localData = window.__h2fScan.wireSafe(kind, window.__h2fScan[kind]());
        } catch {
          post("E2F_INSPECT_RESULT", emptyOf(kind));
          return;
        }
        gatherChildren(kind)
          .then((childData) =>
            post("E2F_INSPECT_RESULT", mergeKind(kind, localData, childData))
          )
          .catch(() => post("E2F_INSPECT_RESULT", localData));
      } else {
        post("E2F_INSPECT_RESULT", emptyOf(kind));
      }
    };
    window.__h2fInspectResponder = responder;
    window.addEventListener("message", responder, true);
  }
}

export function cleanupInspectScan() {
  try {
    if (window.__h2fInspectResponder) {
      window.removeEventListener("message", window.__h2fInspectResponder, true);
      window.__h2fInspectResponder = undefined;
    }
  } catch {}
  try {
    window.__h2fGatherFrames = undefined;
  } catch {}
}

export function installInspectBridge(nonce) {
  try {
    if (window.__h2fInspect?.installBridge) {
      window.__h2fInspect.installBridge(nonce);
    }
  } catch {}
}

export function installSelectRelay(nonce) {
  const t =
    window.__e2fT ||
    function (_key, def, params) {
      return params
        ? String(def).replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m))
        : def;
    };

  try {
    if (window.__h2fInspect) window.__h2fInspect.stop();
  } catch {}
  try {
    if (window.__h2fEyedropper) window.__h2fEyedropper.stop();
  } catch {}
  window.__h2fInspectMode = null;

  if (window === window.top) {
    try {
      if (!window.__h2fSelectDownSwallow) {
        let sawToolbar = false;
        const swallow = (ev) => {
          const open = !!document.getElementById("__figma_capture_toolbar_host__");
          if (open) sawToolbar = true;
          if (sawToolbar && !open) {
            ["mousedown", "pointerdown", "touchstart"].forEach((name) => {
              try {
                window.removeEventListener(name, swallow, true);
              } catch {}
            });
            window.__h2fSelectDownSwallow = undefined;
            return;
          }
          ev.stopImmediatePropagation();
        };
        ["mousedown", "pointerdown", "touchstart"].forEach((name) => {
          window.addEventListener(name, swallow, true);
        });
        window.__h2fSelectDownSwallow = swallow;
      }
    } catch {}

    if (window.__h2fSelectRelayListener) {
      try {
        window.removeEventListener(
          "message",
          window.__h2fSelectRelayListener,
          true
        );
      } catch {}
    }

    const writeJson = (json) =>
      Promise.resolve().then(() => {
        if (!json || !window.figma || !window.figma.__e2fWriteClipboard) {
          throw new Error("no writer");
        }
        return window.figma.__e2fWriteClipboard(json);
      });

    const onMsg = (ev) => {
      const d = ev.data;
      if (!d || d.__h2fSel !== "picked" || d.nonce !== nonce) return;
      writeJson(d.json).then(
        () => {
          window.__h2fSelectRelayDone = true;
        },
        () => {
          try {
            const prev = document.getElementById("__h2f_select_copy__");
            if (prev) prev.remove();
            const bar = document.createElement("div");
            bar.id = "__h2f_select_copy__";
            bar.style.cssText =
              "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:10px;min-height:40px;max-width:min(420px,calc(100vw - 32px));padding:0 8px 0 14px;border-radius:8px;background:#2c2c2c;color:rgba(255,255,255,0.9);font:400 14px/normal Inter,ui-sans-serif,system-ui,sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.2),0 0 .5px rgba(0,0,0,.3)";

            const msg = document.createElement("span");
            msg.textContent = t("selCaptured", "Element captured");
            msg.style.cssText = "white-space:normal";

            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = t("selCopyToFigma", "Copy to Figma");
            btn.style.cssText =
              "height:26px;padding:0 12px;border:none;border-radius:5px;background:#9E31FC;color:#fff;font:600 13px Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer;white-space:nowrap";
            btn.addEventListener("click", () => {
              writeJson(d.json).then(
                () => {
                  msg.textContent = t(
                    "selCopied",
                    "Copied — paste into Figma"
                  );
                  try {
                    btn.remove();
                  } catch {}
                  setTimeout(() => {
                    try {
                      bar.remove();
                    } catch {}
                  }, 1500);
                },
                () => {
                  msg.textContent = t(
                    "selCopyFailed",
                    "Copy failed — try again"
                  );
                }
              );
            });

            bar.appendChild(msg);
            bar.appendChild(btn);
            document.documentElement.appendChild(bar);
          } catch {}
          window.__h2fSelectNeedsGesture = true;
          window.__h2fSelectRelayDone = true;
        }
      );
    };

    window.__h2fSelectRelayListener = onMsg;
    window.addEventListener("message", onMsg, true);
    return;
  }

  try {
    if (!window.figma || !window.figma.startSelectElement) return;
    window.__h2fSelectOrigCFD = window.figma.captureForDesign;
    window.figma.captureForDesign = (opts) => {
      const sel = opts && opts.selector;
      return Promise.resolve(window.figma.__e2fCaptureRaw(sel))
        .then((json) => {
          try {
            window.parent.postMessage(
              { __h2fSel: "picked", nonce, json },
              "*"
            );
          } catch {}
        })
        .catch(() => {});
    };
    window.figma.startSelectElement();
    try {
      const host = document.getElementById("__figma_capture_toolbar_host__");
      if (host && host.lastChild && host.lastChild.style) {
        host.lastChild.style.display = "none";
      }
    } catch {}
  } catch {}
}

export function endSelectRelay() {
  try {
    if (window.__h2fSelectOrigCFD && window.figma) {
      window.figma.captureForDesign = window.__h2fSelectOrigCFD;
      window.__h2fSelectOrigCFD = undefined;
    }
  } catch {}
  try {
    if (window.__h2fSelectRelayListener) {
      window.removeEventListener(
        "message",
        window.__h2fSelectRelayListener,
        true
      );
      window.__h2fSelectRelayListener = undefined;
    }
  } catch {}
  try {
    if (window.__h2fSelectDownSwallow) {
      ["mousedown", "pointerdown", "touchstart"].forEach((name) => {
        window.removeEventListener(name, window.__h2fSelectDownSwallow, true);
      });
      window.__h2fSelectDownSwallow = undefined;
    }
  } catch {}
  try {
    const host = document.getElementById("__figma_capture_toolbar_host__");
    if (host) {
      const btn = host.querySelector("button");
      if (btn) btn.click();
      else host.remove();
    }
  } catch {}
}

export function executeCapture() {
  if (window.__figmaCaptureRunning) return;
  if (!window.figma || !window.figma.captureForDesign) {
    console.error("figma.captureForDesign not available");
    return;
  }

  window.__figmaCaptureRunning = true;
  const originalTitle = document.title || "";
  const host = location.hostname || "";
  if (!originalTitle.startsWith("ExporttoFigma | ")) {
    const parts = ["ExporttoFigma"];
    if (host) parts.push(host);
    if (originalTitle && originalTitle !== host) parts.push(originalTitle);
    document.title = parts.join(" | ");
  }
  try {
    document.body.setAttribute("data-e2f-build", "v1.3.0");
    document.body.setAttribute("data-e2f-owner", "eas");
  } catch {}

  const restore = () => {
    try {
      document.title = originalTitle;
    } catch {}
    try {
      document.body.removeAttribute("data-e2f-build");
      document.body.removeAttribute("data-e2f-owner");
    } catch {}
    window.__figmaCaptureRunning = false;
  };

  return window.figma
    .captureForDesign({ selector: "body", verbose: false })
    .then(() => restore())
    .catch((err) => {
      restore();
      console.error("Capture failed:", err);
    });
}

export function executeSelectElement() {
  const t =
    window.__e2fT ||
    function (_key, def, params) {
      return params
        ? String(def).replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m))
        : def;
    };

  if (!window.figma || !window.figma.startSelectElement) {
    console.error("figma.startSelectElement not available");
    return;
  }

  const originalTitle = document.title || "";
  const host = location.hostname || "";
  if (
    !originalTitle.startsWith("ExporttoFigma | ") &&
    window.__e2f_savedTitle === undefined
  ) {
    window.__e2f_savedTitle = originalTitle;
    const parts = ["ExporttoFigma"];
    if (host) parts.push(host);
    if (originalTitle && originalTitle !== host) parts.push(originalTitle);
    document.title = parts.join(" | ");
  }
  try {
    document.body.setAttribute("data-e2f-build", "v1.3.0");
    document.body.setAttribute("data-e2f-owner", "eas");
  } catch {}

  window.figma.startSelectElement();

  function reskinSelectPrompt() {
    try {
      const hostEl = document.getElementById("__figma_capture_toolbar_host__");
      const btn = hostEl && hostEl.querySelector("button");
      const row = btn && btn.parentElement;
      const box = row && row.parentElement;
      const icon = row && row.querySelector("svg");
      const label = row && row.querySelector("span");
      if (!(hostEl && btn && row && box && icon && label)) return false;

      const snapPos = window.__h2fSnapPos || "top-right";
      const horiz = snapPos.split("-")[1];
      const isBottom = snapPos.indexOf("bottom") === 0;
      box.style.left = "auto";
      box.style.right = "auto";
      box.style.top = "auto";
      box.style.bottom = "auto";
      box.style.transform = "";
      if (isBottom) box.style.bottom = "16px";
      else box.style.top = "16px";

      if (horiz === "left") box.style.left = "16px";
      else if (horiz === "right") box.style.right = "16px";
      else {
        box.style.left = "50%";
        box.style.transform = "translateX(-50%)";
      }

      const font =
        '"Inter",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Hiragino Sans","Yu Gothic UI",Meiryo,"Apple SD Gothic Neo","Malgun Gothic","PingFang SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';
      row.style.font = `500 12px/normal ${font}`;
      row.style.minWidth = "0";
      label.textContent = t(
        "selPickPrompt",
        "Select an element to capture"
      );
      btn.textContent = t("selPickCancel", "Cancel");
      label.style.font = `500 12px/normal ${font}`;
      label.style.padding = "0 10px";

      try {
        btn.style.font = `500 12px/normal ${font}`;
        btn.style.setProperty("cursor", "pointer", "important");
        btn.style.transition = "background .1s";
        btn.onmouseenter = () => {
          btn.style.background = "rgba(255,255,255,0.1)";
        };
        btn.onmouseleave = () => {
          btn.style.background = "transparent";
        };
        btn.onmousedown = () => {
          btn.style.background = "rgba(255,255,255,0.15)";
        };
        btn.onmouseup = () => {
          btn.style.background = "rgba(255,255,255,0.1)";
        };
      } catch {}

      while (icon.firstChild) icon.removeChild(icon.firstChild);
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("width", "18");
      icon.setAttribute("height", "18");
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", "rgba(255,255,255,0.9)");
      icon.setAttribute("stroke-width", "2");
      icon.setAttribute("stroke-linecap", "round");
      icon.setAttribute("stroke-linejoin", "round");
      icon.style.cssText = "flex:0 0 auto;display:block";
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
      );
      path.setAttribute(
        "d",
        "M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"
      );
      icon.appendChild(path);
      return true;
    } catch {
      return false;
    }
  }

  if (!reskinSelectPrompt()) {
    try {
      requestAnimationFrame(reskinSelectPrompt);
    } catch {}
  }
}
