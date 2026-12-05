/**
 * Shared namespace, theme tokens, DOM helpers, and inspect panel chrome for the
 * Export to Figma Phase-1 floating toolbar injected into MAIN world.
 */
(function initToolbarContext() {
  "use strict";

  const NS = (window.__e2fToolbarNS = window.__e2fToolbarNS || {});

  const SVG_NS = "http://www.w3.org/2000/svg";
  const XLINK_NS = "http://www.w3.org/1999/xlink";

  const THEME = {
    bg: "#2c2c2c",
    fg: "rgba(255,255,255,0.9)",
    fgMuted: "rgba(255,255,255,0.45)",
    bgHover: "rgba(255,255,255,0.1)",
    border: "rgba(255,255,255,0.1)",
    accent: "#9E31FC",
    accentBg: "rgba(158,49,252,0.14)",
    accentHover: "rgba(158,49,252,0.24)",
    shadowToolbar: "0 1px 3px 0 rgba(0,0,0,.2),0 0 .5px 0 rgba(0,0,0,.35)",
    shadowDrop: "0 4px 12px rgba(0,0,0,0.35)",
    font: '"Inter",ui-sans-serif,system-ui,-apple-system,"Hiragino Sans","Yu Gothic UI",Meiryo,"Apple SD Gothic Neo","Malgun Gothic","PingFang SC","Microsoft YaHei",sans-serif',
    btnSize: "26px",
    btnRadius: "5px",
    pillSize: "30px",
    pillRadius: "6px",
    green: "#22c55e",
    panelMaxHeight: "68vh",
  };

  const URLS = {
    LOGIN: "https://www.exporttofigma.com/login",
    PRICING: "https://www.exporttofigma.com/pricing",
    REVIEW: "https://chromewebstore.google.com/detail/export-to-figma/cmcmimoddnfpdjnbcafnaknhionhknfa",
  };

  const CSS_PROPS = [
    "display", "position", "top", "right", "bottom", "left", "z-index",
    "width", "height", "min-width", "max-width", "min-height", "max-height",
    "margin", "padding", "border", "border-radius",
    "background-color", "background-image", "color",
    "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align",
    "opacity", "box-shadow", "overflow",
    "flex", "flex-direction", "justify-content", "align-items", "gap",
    "grid-template-columns", "grid-template-rows", "transform", "transition",
  ];

  const SVG_STYLE_PROPS = [
    "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width",
    "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset",
    "stroke-opacity", "stroke-miterlimit", "opacity", "color", "stop-color", "stop-opacity",
  ];

  const STAR_PATH =
    "M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z";

  const SHADOW_CSS =
    `:host{all:initial;font-family:${THEME.font}}` +
    "@keyframes h2fP1Pop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}" +
    ".h2f-scroll{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,0.22) transparent}" +
    ".h2f-scroll::-webkit-scrollbar{width:10px;height:10px}" +
    ".h2f-scroll::-webkit-scrollbar-track{background:transparent}" +
    ".h2f-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.18);border-radius:8px;border:2px solid transparent;background-clip:padding-box}" +
    ".h2f-scroll::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,0.30);background-clip:padding-box}" +
    '.h2fOrb{position:relative;display:grid;grid-template-areas:"stack";place-items:stretch;border-radius:50%;overflow:hidden;isolation:isolate;flex-shrink:0;box-sizing:border-box;background:var(--obase);border:var(--oring) solid var(--oringc)}' +
    '.h2fOrb::before,.h2fOrb::after,.h2fOrb>span{content:"";display:block;grid-area:stack;width:100%;height:100%;border-radius:50%}' +
    ".h2fOrb::before{background:conic-gradient(from calc(var(--h2fOrbAngle) * 2) at 25% 70%,var(--oc3),transparent 20% 80%,var(--oc3)),conic-gradient(from calc(var(--h2fOrbAngle) * 2) at 45% 75%,var(--oc2),transparent 30% 60%,var(--oc2)),conic-gradient(from calc(var(--h2fOrbAngle) * -3) at 80% 20%,var(--oc1),transparent 40% 60%,var(--oc1)),conic-gradient(from calc(var(--h2fOrbAngle) * 1.5) at 60% 35%,var(--oc4),transparent 25% 75%,var(--oc4)),conic-gradient(from calc(var(--h2fOrbAngle) * 2) at 15% 5%,var(--oc2),transparent 10% 90%,var(--oc2)),conic-gradient(from calc(var(--h2fOrbAngle) * 1) at 20% 80%,var(--oc1),transparent 10% 90%,var(--oc1)),conic-gradient(from calc(var(--h2fOrbAngle) * -2) at 85% 10%,var(--oc3),transparent 20% 80%,var(--oc3));box-shadow:inset var(--obg) 0 0 var(--oshadow) calc(var(--oshadow) * 0.2);filter:blur(var(--oblur)) contrast(var(--ocontrast)) saturate(1.4);animation:h2fOrbSpin var(--ospin) linear infinite}" +
    ".h2fOrb>.h2fOrbSheen{background:radial-gradient(circle at 30% 24%,hsl(0 0% 100% / 0.32),transparent 34%),radial-gradient(circle at 72% 80%,hsl(0 0% 100% / 0.07),transparent 48%);mix-blend-mode:screen;animation:h2fOrbDrift var(--odrift) ease-in-out infinite alternate}" +
    ".h2fOrb>.h2fOrbInit{display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:var(--oinit);line-height:1;letter-spacing:0.02em;text-shadow:0 1px 3px rgba(0,0,0,0.5);pointer-events:none;user-select:none}" +
    ".h2fOrb>.h2fOrbRim{box-shadow:inset 0 0 0 1px hsl(0 0% 100% / 0.16),inset 0 var(--orim) calc(var(--orim) * 2) hsl(0 0% 100% / 0.22),inset 0 calc(var(--orim) * -1.2) calc(var(--orim) * 2.4) hsl(0 0% 0% / 0.4);pointer-events:none}" +
    ".h2fOrbWrap{position:relative;flex-shrink:0;animation:h2fOrbBreathe 5.5s cubic-bezier(.645,.045,.355,1) infinite}" +
    "@keyframes h2fOrbSpin{to{--h2fOrbAngle:360deg}}" +
    "@keyframes h2fOrbDrift{0%{transform:translate(-6%,-4%) scale(1.05)}100%{transform:translate(7%,6%) scale(1.12)}}" +
    "@keyframes h2fOrbBreathe{0%{transform:scale(1)}50%{transform:scale(1.035)}100%{transform:scale(1)}}" +
    "@media (prefers-reduced-motion: reduce){.h2fOrb::before,.h2fOrb>.h2fOrbSheen,.h2fOrbWrap{animation:none}}" +
    "@keyframes h2fLoadSpin{from{transform:rotate(-90deg)}to{transform:rotate(270deg)}}" +
    "@keyframes h2fLoadDash{0%{stroke-dasharray:12.57 37.7;stroke-dashoffset:0}50%{stroke-dasharray:42.73 7.54;stroke-dashoffset:-16.76}100%{stroke-dasharray:12.57 37.7;stroke-dashoffset:-50.27}}" +
    ".h2fLoadRing{transform-origin:10px 10px;animation:h2fLoadSpin 1.4s linear infinite}" +
    ".h2fLoadArc{animation:h2fLoadDash 1.4s ease-in-out infinite}" +
    "@media (prefers-reduced-motion: reduce){.h2fLoadRing,.h2fLoadArc{animation:none}.h2fLoadArc{stroke-dasharray:none}}" +
    `.h2fRatePill{position:relative;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;overflow:hidden;border-radius:${THEME.pillRadius};border:1px solid ${THEME.accent};background:${THEME.accentBg};color:${THEME.accent};cursor:pointer;transition:transform .15s ease,background .35s ease}` +
    `.h2fRatePill:hover{background:${THEME.accentHover}}` +
    ".h2fRatePill:active{transform:scale(0.9)}" +
    ".h2fRatePill>.h2fRateLbl{position:relative;z-index:1;white-space:nowrap;transition:transform .3s ease,color .3s ease}" +
    ".h2fRatePill:hover>.h2fRateLbl{transform:translateX(14px);color:#fff}" +
    ".h2fRatePill>svg{flex-shrink:0;transition:transform .55s ease}" +
    ".h2fRatePill:hover>svg{transform:translateX(-30px) scale(60)}" +
    "@media (prefers-reduced-motion: reduce){.h2fRatePill,.h2fRatePill>.h2fRateLbl,.h2fRatePill>svg{transition:none}.h2fRatePill:hover>svg{transform:none}.h2fRatePill:hover>.h2fRateLbl{transform:none}}";

  function registerOrbAngleProperty() {
    try {
      CSS.registerProperty({
        name: "--h2fOrbAngle",
        syntax: "<angle>",
        initialValue: "0deg",
        inherits: false,
      });
    } catch (_) {}
  }

  function css(el, styles) {
    Object.assign(el.style, styles);
  }

  function makeDivider() {
    const div = document.createElement("div");
    css(div, {
      width: "1px",
      height: "18px",
      alignSelf: "center",
      background: THEME.border,
      flexShrink: "0",
      margin: "0 4px",
    });
    return div;
  }

  function makeDeviceIcon(preset, size) {
    const svg = document.createElementNS(SVG_NS, "svg");
    function add(tag, attrs) {
      const node = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
      svg.appendChild(node);
    }
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.cssText = `width:${size}px;height:${size}px;flex-shrink:0`;

    if (preset === "desktop") {
      add("rect", { x: "2", y: "3", width: "20", height: "14", rx: "2" });
      add("line", { x1: "8", y1: "21", x2: "16", y2: "21" });
      add("line", { x1: "12", y1: "17", x2: "12", y2: "21" });
    } else if (preset === "tablet") {
      add("rect", { x: "4", y: "2", width: "16", height: "20", rx: "2" });
      add("line", { x1: "12", y1: "18", x2: "12.01", y2: "18" });
    } else if (preset === "custom") {
      add("path", { d: "M18 8 22 12 18 16" });
      add("path", { d: "M6 8 2 12 6 16" });
      add("line", { x1: "2", y1: "12", x2: "22", y2: "12" });
    } else {
      add("rect", { x: "5", y: "2", width: "14", height: "20", rx: "2" });
      add("line", { x1: "12", y1: "18", x2: "12.01", y2: "18" });
    }
    return svg;
  }

  function makeChevron() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", THEME.fgMuted);
    svg.setAttribute("stroke-width", "2.5");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.cssText = "width:12px;height:12px;flex-shrink:0;transition:transform 0.2s";
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "m6 9 6 6 6-6");
    svg.appendChild(path);
    return svg;
  }

  function lucideSvg(specs) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.cssText = "width:14px;height:14px;flex-shrink:0";
    specs.forEach((spec) => {
      const attrs = spec[0];
      const tag = spec[1] || "path";
      const node = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
      svg.appendChild(node);
    });
    return svg;
  }

  function buildCheckSvg(size) {
    const svg = lucideSvg([[{ d: "M20 6 9 17l-5-5" }]]);
    svg.setAttribute("stroke", THEME.green);
    svg.setAttribute("stroke-width", "2.5");
    svg.style.cssText = `width:${size || "14px"};height:${size || "14px"};flex-shrink:0;pointer-events:none`;
    return svg;
  }

  function buildCopyIconSvg(size) {
    const svg = lucideSvg([
      [{ x: "8", y: "8", width: "14", height: "14", rx: "2", ry: "2" }, "rect"],
      [{ d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }],
    ]);
    svg.style.cssText = `width:${size || "13px"};height:${size || "13px"};flex-shrink:0;pointer-events:none`;
    return svg;
  }

  function buildCloseIconSvg() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 12 12");
    css(svg, { width: "12px", height: "12px", pointerEvents: "none" });
    ["M1 1L11 11", "M11 1L1 11"].forEach((d) => {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("stroke", "rgba(255,255,255,0.6)");
      p.setAttribute("stroke-width", "1.5");
      p.setAttribute("stroke-linecap", "round");
      svg.appendChild(p);
    });
    return svg;
  }

  function makePanelCloseBtn(onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    css(btn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: THEME.btnSize,
      height: THEME.btnSize,
      border: "none",
      background: "transparent",
      cursor: "pointer",
      padding: "0",
      flexShrink: "0",
      borderRadius: THEME.btnRadius,
    });
    btn.appendChild(buildCloseIconSvg());
    btn.addEventListener("mouseenter", () => {
      btn.style.background = THEME.bgHover;
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.background = "transparent";
    });
    btn.addEventListener("click", onClick);
    return btn;
  }

  function flashCopiedIcon(btn, iconSize) {
    if (btn.__copyTimer) clearTimeout(btn.__copyTimer);
    else btn.__copyPrev = Array.prototype.slice.call(btn.childNodes);

    const check = buildCheckSvg(iconSize);
    btn.replaceChildren(check);
    check.animate(
      [
        { transform: "scale(0.4)", opacity: 0 },
        { transform: "scale(1.18)", opacity: 1 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 240, easing: "cubic-bezier(.34,1.56,.64,1)" }
    );
    btn.__copyTimer = setTimeout(() => {
      btn.replaceChildren.apply(btn, btn.__copyPrev);
      btn.__copyTimer = null;
    }, 1100);
  }

  function flashCopiedText(btn) {
    const t = NS.state.t;
    if (btn.__copyTimer) {
      clearTimeout(btn.__copyTimer);
    } else {
      btn.__copyPrev = Array.prototype.slice.call(btn.childNodes);
      btn.__copyPrevColor = btn.style.color;
      btn.__copyPrevDisplay = btn.style.display;
      btn.__copyPrevGap = btn.style.gap;
      btn.__copyPrevAlign = btn.style.alignItems;
    }
    const label = document.createElement("span");
    label.textContent = t("tbCopied", "Copied");
    btn.replaceChildren(buildCheckSvg("13px"), label);
    btn.style.display = "inline-flex";
    btn.style.alignItems = "center";
    btn.style.gap = "4px";
    btn.style.color = THEME.green;
    btn.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    btn.__copyTimer = setTimeout(() => {
      btn.replaceChildren.apply(btn, btn.__copyPrev);
      btn.style.color = btn.__copyPrevColor || "";
      btn.style.display = btn.__copyPrevDisplay || "";
      btn.style.gap = btn.__copyPrevGap || "";
      btn.style.alignItems = btn.__copyPrevAlign || "";
      btn.__copyTimer = null;
    }, 1100);
  }

  function makeCopyIconBtn(valueOrFn, opts = {}) {
    const t = NS.state.t;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = opts.title || t("tbCopy", "Copy");
    btn.setAttribute("aria-label", btn.title);
    css(btn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: opts.size || "20px",
      height: opts.size || "20px",
      border: opts.border || `1px solid ${THEME.border}`,
      borderRadius: "5px",
      background: opts.bg || "transparent",
      color: opts.color || THEME.fgMuted,
      cursor: "pointer",
      padding: "0",
      flexShrink: "0",
      transition: "background .12s ease, color .12s ease",
    });
    btn.appendChild(buildCopyIconSvg(opts.iconSize || "12px"));
    btn.addEventListener("mouseenter", () => {
      btn.style.background = opts.bgHover || THEME.bgHover;
      btn.style.color = THEME.fg;
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.background = opts.bg || "transparent";
      btn.style.color = opts.color || THEME.fgMuted;
    });
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const val = typeof valueOrFn === "function" ? valueOrFn() : valueOrFn;
      try {
        navigator.clipboard.writeText(val);
        flashCopiedIcon(btn, opts.iconSize || "12px");
      } catch (_) {}
    });
    return btn;
  }

  function decorateSwatchCopy(el, valueOrFn) {
    el.style.position = "relative";
    const overlay = document.createElement("span");
    css(overlay, {
      position: "absolute",
      top: "0",
      left: "0",
      right: "0",
      bottom: "0",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#fff",
      background: "rgba(0,0,0,0.34)",
      opacity: "0",
      transition: "opacity .12s ease",
      pointerEvents: "none",
      borderRadius: "inherit",
    });
    overlay.appendChild(buildCopyIconSvg("16px"));
    el.appendChild(overlay);
    el.addEventListener("mouseenter", () => {
      if (!overlay.__ok) overlay.style.opacity = "1";
    });
    el.addEventListener("mouseleave", () => {
      if (!overlay.__ok) overlay.style.opacity = "0";
    });
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const val = typeof valueOrFn === "function" ? valueOrFn() : valueOrFn;
      try {
        navigator.clipboard.writeText(val);
      } catch (_) {}
      overlay.__ok = true;
      overlay.style.opacity = "1";
      overlay.replaceChildren(buildCheckSvg("16px"));
      if (overlay.__t) clearTimeout(overlay.__t);
      overlay.__t = setTimeout(() => {
        overlay.replaceChildren(buildCopyIconSvg("16px"));
        overlay.style.opacity = "0";
        overlay.__ok = false;
      }, 1000);
    });
  }

  function describeEl(el) {
    if (!el || !el.tagName) return "";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? "#" + el.id : "";
    let cls = "";
    if (el.classList && el.classList.length) {
      cls = "." + Array.prototype.slice.call(el.classList, 0, 3).join(".");
    }
    return tag + id + cls;
  }

  function rgbToHex(rgbStr) {
    const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(rgbStr || "");
    if (!m) return null;
    return (
      "#" +
      [m[1], m[2], m[3]]
        .map((n) => {
          const h = parseInt(n, 10).toString(16);
          return h.length === 1 ? "0" + h : h;
        })
        .join("")
    );
  }

  function makeScrollable(el) {
    el.classList.add("h2f-scroll");
    el.addEventListener(
      "wheel",
      (ev) => {
        let dy = ev.deltaY;
        let dx = ev.deltaX;
        if (ev.deltaMode === 1) {
          dy *= 16;
          dx *= 16;
        } else if (ev.deltaMode === 2) {
          dy *= el.clientHeight;
          dx *= el.clientWidth;
        }
        if (el.scrollHeight > el.clientHeight) el.scrollTop += dy;
        if (el.scrollWidth > el.clientWidth) el.scrollLeft += dx;
        ev.preventDefault();
        ev.stopPropagation();
      },
      { passive: false, capture: true }
    );
  }

  function makeSection(title, opts) {
    const sec = document.createElement("div");
    css(sec, {
      padding: "8px 12px",
      borderTop: opts && opts.divider === false ? "none" : `1px solid ${THEME.border}`,
    });
    const heading = document.createElement("div");
    heading.textContent = title;
    css(heading, {
      fontSize: "10px",
      fontWeight: "600",
      color: THEME.fgMuted,
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      marginBottom: "6px",
    });
    sec.appendChild(heading);
    return sec;
  }

  function makeRow(label, value, swatchColor) {
    const t = NS.state.t;
    const row = document.createElement("div");
    css(row, {
      display: "flex",
      alignItems: "flex-start",
      gap: "8px",
      padding: "3px 0",
      fontSize: "12px",
      lineHeight: "1.4",
      minWidth: "0",
    });
    const lbl = document.createElement("span");
    lbl.textContent = label;
    css(lbl, {
      color: THEME.fgMuted,
      minWidth: "70px",
      flexShrink: "0",
    });
    const val = document.createElement("span");
    val.textContent = value;
    css(val, {
      color: THEME.fg,
      fontVariantNumeric: "tabular-nums",
      wordBreak: "break-word",
      overflowWrap: "anywhere",
      flex: "1",
      minWidth: "0",
    });
    row.appendChild(lbl);
    if (swatchColor) {
      const swatch = document.createElement("span");
      css(swatch, {
        width: "12px",
        height: "12px",
        borderRadius: "3px",
        background: swatchColor,
        border: "1px solid rgba(255,255,255,0.2)",
        flexShrink: "0",
        display: "inline-block",
        marginTop: "3px",
      });
      row.appendChild(swatch);
    }
    row.appendChild(val);
    if (swatchColor) {
      row.appendChild(
        makeCopyIconBtn(value, {
          size: "20px",
          iconSize: "12px",
          title: `${t("tbCopy", "Copy")} ${value}`,
        })
      );
    }
    return row;
  }

  function hatch(color) {
    return `repeating-linear-gradient(-45deg,transparent 0 5px,${color} 5px 6px)`;
  }

  function hideInspectPanel() {
    const panel = NS.state.panel;
    if (!panel) return;
    panel.style.maxHeight = "0px";
    panel.style.minHeight = "0px";
    panel.style.opacity = "0";
    panel.style.marginTop = "0px";
    panel.style.marginBottom = "0px";
    setTimeout(() => {
      if (panel.style.maxHeight === "0px") {
        panel.replaceChildren();
        panel.style.width = "";
      }
    }, 300);
  }

  function showInspectPanel() {
    const { panel, toolbarRow } = NS.state;
    if (!panel || !toolbarRow) return;
    panel.style.width = "0px";
    void panel.offsetWidth;
    const w = Math.max(toolbarRow.offsetWidth, 360);
    if (w > 0) panel.style.width = `${w}px`;
    void panel.offsetHeight;
    panel.style.maxHeight = THEME.panelMaxHeight;
    panel.style.minHeight = THEME.panelMaxHeight;
    panel.style.opacity = "1";
    panel.style.marginTop = "6px";
    panel.style.marginBottom = "1px";
  }

  function showInspectLoading() {
    const { panel, t } = NS.state;
    if (!panel) return;
    panel.replaceChildren();

    const wrap = document.createElement("div");
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");
    css(wrap, {
      flex: "1",
      minWidth: "0",
      minHeight: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "10px",
    });

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("aria-hidden", "true");
    css(svg, { width: "32px", height: "32px", flexShrink: "0", overflow: "visible" });

    const defs = document.createElementNS(SVG_NS, "defs");
    const grad = document.createElementNS(SVG_NS, "linearGradient");
    grad.id = "h2fLoadSG";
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

    const ring = document.createElementNS(SVG_NS, "g");
    ring.setAttribute("class", "h2fLoadRing");
    const arc = document.createElementNS(SVG_NS, "circle");
    arc.setAttribute("class", "h2fLoadArc");
    arc.setAttribute("cx", "10");
    arc.setAttribute("cy", "10");
    arc.setAttribute("r", "8");
    arc.setAttribute("fill", "none");
    arc.setAttribute("stroke", "url(#h2fLoadSG)");
    arc.setAttribute("stroke-width", "1.5");
    arc.setAttribute("stroke-linecap", "round");
    arc.setAttribute("stroke-dasharray", "12.57 37.7");
    ring.appendChild(arc);
    svg.appendChild(ring);
    wrap.appendChild(svg);

    const label = document.createElement("div");
    label.textContent = t("colScanning", "Scanning page…");
    css(label, { color: THEME.fgMuted, fontSize: "11px", textAlign: "center" });
    wrap.appendChild(label);

    panel.appendChild(wrap);
    showInspectPanel();
  }

  /**
   * Protects the floating toolbar host from host-page inert/aria-hidden attributes
   * and lifts it onto the top layer using the Popover API when supported.
   */
  function hardenHost(host) {
    css(host, {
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
      pointerEvents: "auto",
    });

    try {
      if (typeof host.showPopover === "function") {
        host.setAttribute("popover", "manual");
        host.showPopover();
      }
    } catch (_) {
      try {
        host.removeAttribute("popover");
      } catch (_) {}
    }

    try {
      const guard = new MutationObserver(() => {
        if (host.hasAttribute("inert")) host.removeAttribute("inert");
        if (host.getAttribute("aria-hidden") === "true") host.removeAttribute("aria-hidden");
        if (host.hasAttribute("popover") && typeof host.showPopover === "function") {
          try {
            if (!host.matches(":popover-open")) host.showPopover();
          } catch (_) {}
        }
      });
      guard.observe(host, {
        attributes: true,
        attributeFilter: ["inert", "aria-hidden", "popover"],
      });
      host.__e2fGuardObs = guard;
    } catch (_) {}

    try {
      [
        "pointerdown", "pointerup", "mousedown", "mouseup", "click",
        "dblclick", "touchstart", "touchend", "focusin", "focusout",
      ].forEach((evName) => {
        host.addEventListener(evName, (ev) => ev.stopPropagation(), false);
      });
      host.addEventListener(
        "mousedown",
        (ev) => {
          const path = ev.composedPath();
          for (let i = 0; i < path.length; i++) {
            if (path[i] === host) return;
            if (path[i].nodeName === "BUTTON") {
              ev.preventDefault();
              return;
            }
          }
        },
        true
      );
    } catch (_) {}
  }

  NS.SVG_NS = SVG_NS;
  NS.XLINK_NS = XLINK_NS;
  NS.THEME = THEME;
  NS.URLS = URLS;
  NS.CSS_PROPS = CSS_PROPS;
  NS.SVG_STYLE_PROPS = SVG_STYLE_PROPS;
  NS.STAR_PATH = STAR_PATH;
  NS.SHADOW_CSS = SHADOW_CSS;

  NS.state = {
    config: {},
    t: (_k, fb) => fb,
    nFmt: (_k, _n, fb) => fb,
    numFmt: (n) => String(n),
    isSignedIn: false,
    isBlocked: false,
    host: null,
    shadow: null,
    toolbarRow: null,
    panel: null,
    inspectButtons: {},
    snapPos: "top-right",
    colorFormat: "hex",
    colorTab: "palette",
    imageTab: "all",
    closeVpDrop: null,
    closeLangDrop: null,
    toggleInspectMode: null,
    highlightInspectMode: null,
  };

  NS.helpers = {
    css,
    makeDivider,
    makeDeviceIcon,
    makeChevron,
    lucideSvg,
    buildCheckSvg,
    buildCopyIconSvg,
    buildCloseIconSvg,
    makePanelCloseBtn,
    flashCopiedIcon,
    flashCopiedText,
    makeCopyIconBtn,
    decorateSwatchCopy,
    describeEl,
    rgbToHex,
    makeScrollable,
    makeSection,
    makeRow,
    hatch,
    hideInspectPanel,
    showInspectPanel,
    showInspectLoading,
    hardenHost,
    registerOrbAngleProperty,
  };

  NS.panels = NS.panels || {};
  NS.scanners = NS.scanners || {};
})();
