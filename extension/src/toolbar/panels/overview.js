/**
 * Overview panel & WCAG Contrast Scanner drill-down: design-system summary cards
 * (site OG/favicon card, layout grid, typography system, palette + color ramps,
 * inline icon inspector, spacing rhythm rulers, animated SVG easing curves,
 * WCAG contrast summary/detail view, stacked page weight chart, and CSS metrics).
 */
(function initOverviewPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS } = NS;
  const {
    css,
    lucideSvg,
    makePanelCloseBtn,
    makeScrollable,
    decorateSwatchCopy,
    showInspectLoading,
    showInspectPanel,
  } = NS.helpers;
  const {
    parseColor,
    colorToHex,
    colorToOklch,
    scanPage,
    scanPageFonts,
    scanPageImages,
    wcagLuminance,
    contrastRating,
    contrastScanDetailed,
    inlineUseTargets,
    gatherScan,
    hatch,
  } = NS.scanners;

  function mkSectionHead(label, linkSpec, opts = {}) {
    const row = document.createElement("div");
    css(row, { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "6px" });

    const title = document.createElement("div");
    title.textContent = label;
    css(title, {
      color: THEME.fgMuted,
      fontSize: "10px",
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      minWidth: "0",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    });
    row.appendChild(title);

    if (!linkSpec && opts.meta) {
      const meta = document.createElement("div");
      meta.textContent = opts.meta;
      meta.title = opts.meta;
      css(meta, {
        color: THEME.fgMuted,
        fontSize: "11px",
        fontWeight: "500",
        flexShrink: "0",
        maxWidth: "55%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      });
      row.appendChild(meta);
    }

    if (linkSpec) {
      const btn = document.createElement("button");
      btn.type = "button";
      css(btn, {
        display: "inline-flex",
        alignItems: "center",
        gap: "2px",
        background: "transparent",
        color: THEME.accent,
        border: "none",
        cursor: "pointer",
        padding: "0",
        fontSize: "11px",
        fontWeight: "600",
        fontFamily: THEME.font,
      });
      const lbl = document.createElement("span");
      lbl.textContent = linkSpec.label;
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2.5");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      css(svg, { width: "12px", height: "12px", flexShrink: "0" });
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "m9 18 6-6-6-6");
      svg.appendChild(path);
      btn.appendChild(lbl);
      btn.appendChild(svg);
      btn.addEventListener("click", linkSpec.onClick);
      row.appendChild(btn);
    }
    return row;
  }

  function mkCard() {
    const card = document.createElement("div");
    css(card, {
      background: "rgba(255,255,255,0.03)",
      border: `1px solid ${THEME.border}`,
      borderRadius: "8px",
      padding: "10px 12px",
    });
    return card;
  }

  function mkStatGrid(entries) {
    const grid = document.createElement("div");
    css(grid, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" });
    entries.forEach(([lbl, val]) => {
      const box = document.createElement("div");
      css(box, { background: THEME.bgHover, borderRadius: "6px", padding: "8px 10px", display: "flex", flexDirection: "column", gap: "3px", minWidth: "0" });
      const kEl = document.createElement("div");
      kEl.textContent = lbl;
      css(kEl, { color: THEME.fgMuted, fontSize: "9px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.06em" });
      const vEl = document.createElement("div");
      vEl.textContent = val;
      vEl.title = val;
      css(vEl, { color: THEME.fg, fontSize: "13px", fontWeight: "600", lineHeight: "1.2", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
      box.appendChild(kEl);
      box.appendChild(vEl);
      grid.appendChild(box);
    });
    return grid;
  }

  function copyOnClick(el, value) {
    el.title = value;
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      try { navigator.clipboard.writeText(value); } catch (_) {}
      const prevShadow = el.style.boxShadow;
      const prevOpacity = el.style.opacity;
      el.style.boxShadow = `inset 0 0 0 2px ${THEME.green}`;
      el.style.opacity = "0.75";
      if (el.__cpT) clearTimeout(el.__cpT);
      el.__cpT = setTimeout(() => {
        el.style.boxShadow = prevShadow;
        el.style.opacity = prevOpacity;
        el.__cpT = null;
      }, 700);
    });
  }

  function mkChipRow(title, items, opts = {}) {
    const wrap = document.createElement("div");
    css(wrap, { marginTop: "8px" });
    if (title) {
      const heading = document.createElement("div");
      heading.textContent = title;
      css(heading, {
        color: THEME.fgMuted,
        fontSize: "9px",
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        marginBottom: "5px",
      });
      wrap.appendChild(heading);
    }
    const row = document.createElement("div");
    css(row, { display: "flex", flexWrap: "wrap", gap: "4px" });
    items.forEach((label) => {
      const chip = document.createElement("span");
      chip.textContent = label;
      chip.title = label;
      css(chip, {
        display: "inline-block",
        maxWidth: "100%",
        background: opts.accent ? THEME.accentBg : THEME.bgHover,
        color: opts.accent ? THEME.accent : THEME.fg,
        fontSize: "10px",
        fontWeight: "500",
        padding: "3px 7px",
        borderRadius: "4px",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        fontFamily: opts.mono ? '"SF Mono", ui-monospace, Menlo, Monaco, monospace' : THEME.font,
      });
      row.appendChild(chip);
    });
    wrap.appendChild(row);
    return wrap;
  }

  function pill(lbl, val, color, bg) {
    const box = document.createElement("div");
    css(box, { flex: "1", minWidth: "0", background: bg, borderRadius: "6px", padding: "8px 10px", display: "flex", flexDirection: "column", gap: "2px" });
    const vEl = document.createElement("div");
    vEl.textContent = val;
    css(vEl, { color, fontSize: "18px", fontWeight: "700", lineHeight: "1" });
    const kEl = document.createElement("div");
    kEl.textContent = lbl;
    css(kEl, { color: THEME.fgMuted, fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: "600" });
    box.appendChild(vEl);
    box.appendChild(kEl);
    return box;
  }

  function statBox(val, lbl) {
    const box = document.createElement("div");
    css(box, { background: THEME.bgHover, borderRadius: "6px", padding: "8px 10px", display: "flex", flexDirection: "column", gap: "2px" });
    const vEl = document.createElement("div");
    vEl.textContent = val;
    css(vEl, { color: THEME.fg, fontSize: "16px", fontWeight: "700", lineHeight: "1.1", fontVariantNumeric: "tabular-nums" });
    const kEl = document.createElement("div");
    kEl.textContent = lbl;
    css(kEl, { color: THEME.fgMuted, fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: "600" });
    box.appendChild(vEl);
    box.appendChild(kEl);
    return box;
  }

  function easingPath(raw) {
    const stepsMatch = /^steps\(\s*(\d+)/.exec(raw);
    if (stepsMatch) {
      const steps = Math.max(1, Math.min(20, parseInt(stepsMatch[1], 10) || 1));
      const cmds = ["M 0,100"];
      for (let i = 1; i <= steps; i++) {
        cmds.push(`L ${(i / steps) * 100},${100 - ((i - 1) / steps) * 100}`);
        cmds.push(`L ${(i / steps) * 100},${100 - (i / steps) * 100}`);
      }
      return { d: cmds.join(" "), minY: 0, maxY: 100 };
    }
    const cbMatch = /cubic-bezier\(([^)]+)\)/.exec(raw);
    if (cbMatch) {
      const nums = cbMatch[1].split(",").map((s) => parseFloat(s));
      if (nums.length === 4 && !nums.some(isNaN)) {
        const y1 = 100 - 100 * nums[1];
        const y2 = 100 - 100 * nums[3];
        return {
          d: `M 0,100 C ${100 * nums[0]},${y1} ${100 * nums[2]},${y2} 100,0`,
          minY: Math.min(0, y1, y2),
          maxY: Math.max(100, y1, y2),
        };
      }
    }
    return { d: "M 0,100 L 100,0", minY: 0, maxY: 100 };
  }

  function prepIconSvg(srcEl) {
    let clone;
    try { clone = srcEl.cloneNode(true); } catch (_) { return null; }
    try { inlineUseTargets(clone); } catch (_) {}
    try {
      const bad = clone.querySelectorAll("script, style, animate, animateTransform, animateMotion, set, foreignObject, filter");
      for (let i = bad.length - 1; i >= 0; i--) {
        if (bad[i].parentNode) bad[i].parentNode.removeChild(bad[i]);
      }
      const dstAll = clone.querySelectorAll("*");
      for (let i = -1; i < dstAll.length; i++) {
        const node = i < 0 ? clone : dstAll[i];
        const attrs = node.attributes;
        for (let j = attrs.length - 1; j >= 0; j--) {
          const name = attrs[j].name;
          if (name.slice(0, 2).toLowerCase() === "on" || name === "class" || name === "filter" || name === "mask" || name === "clip-path") {
            node.removeAttribute(name);
          }
        }
      }
      const srcAll = srcEl.querySelectorAll("*");
      for (let i = -1; i < dstAll.length; i++) {
        const dst = i < 0 ? clone : dstAll[i];
        const src = i < 0 ? srcEl : srcAll[i];
        let cs = null;
        try { cs = src ? window.getComputedStyle(src) : null; } catch (_) {}
        const fill = cs ? cs.fill : "";
        const stroke = cs ? cs.stroke : "";
        dst.style.removeProperty("fill");
        dst.style.removeProperty("stroke");
        if (fill && fill !== "none") dst.setAttribute("fill", "currentColor");
        else if (fill === "none") dst.setAttribute("fill", "none");
        if (stroke && stroke !== "none") dst.setAttribute("stroke", "currentColor");
      }
    } catch (_) {}
    clone.setAttribute("width", "100%");
    clone.setAttribute("height", "100%");
    clone.style.maxWidth = "100%";
    clone.style.maxHeight = "100%";
    clone.style.display = "block";
    return clone;
  }

  function pageOgImageUrl() {
    try {
      const metas = document.querySelectorAll(
        'meta[property="og:image"], meta[name="og:image"], meta[property="og:image:secure_url"], meta[property="og:image:url"], meta[name="twitter:image"], meta[property="twitter:image"], meta[name="twitter:image:src"]'
      );
      for (let i = 0; i < metas.length; i++) {
        const raw = (metas[i].getAttribute("content") || "").trim();
        if (!raw) continue;
        try { return new URL(raw, location.href).href; } catch (_) { return raw; }
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function pageFaviconUrl() {
    const sizeOf = (el) => {
      const s = (el.getAttribute("sizes") || "").toLowerCase();
      if (!s) return 0;
      if (s === "any") return 9999;
      const m = /(\d+)\s*x\s*(\d+)/.exec(s);
      return m ? parseInt(m[1], 10) : 0;
    };
    const resolve = (raw) => {
      if (!raw) return null;
      try { return new URL(raw, location.href).href; } catch (_) { return raw; }
    };
    try {
      const apple = document.querySelectorAll('link[rel~="apple-touch-icon"], link[rel~="apple-touch-icon-precomposed"]');
      if (apple.length) {
        let best = apple[0];
        for (let i = 1; i < apple.length; i++) if (sizeOf(apple[i]) > sizeOf(best)) best = apple[i];
        const resolved = resolve(best.getAttribute("href"));
        if (resolved) return resolved;
      }
      const icons = document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]');
      if (icons.length) {
        let best = icons[0];
        let bestSvg = (icons[0].getAttribute("type") || "").includes("svg");
        for (let i = 1; i < icons.length; i++) {
          const isSvg = (icons[i].getAttribute("type") || "").includes("svg");
          if ((isSvg && !bestSvg) || (isSvg === bestSvg && sizeOf(icons[i]) > sizeOf(best))) {
            best = icons[i];
            bestSvg = isSvg;
          }
        }
        const resolved = resolve(best.getAttribute("href"));
        if (resolved) return resolved;
      }
      return location.origin && location.origin.startsWith("http") ? `${location.origin}/favicon.ico` : null;
    } catch (_) {
      return null;
    }
  }

  function renderContrastDetailsPanel() {
    const { t, numFmt, panel, toggleInspectMode } = NS.state;
    panel.replaceChildren();

    const samples = contrastScanDetailed();
    samples.sort((a, b) => (a.pass !== b.pass ? (a.pass ? 1 : -1) : a.ratio - b.ratio));
    const failCount = samples.filter((s) => !s.pass).length;
    const passCount = samples.length - failCount;

    const header = document.createElement("div");
    css(header, { display: "flex", alignItems: "center", gap: "6px", minWidth: "0", padding: "10px 12px 8px 12px" });

    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.title = t("ctrBackTip", "Back to overview");
    css(backBtn, {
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
    const backSvg = document.createElementNS(SVG_NS, "svg");
    backSvg.setAttribute("viewBox", "0 0 24 24");
    backSvg.setAttribute("fill", "none");
    backSvg.setAttribute("stroke", "rgba(255,255,255,0.85)");
    backSvg.setAttribute("stroke-width", "2");
    backSvg.setAttribute("stroke-linecap", "round");
    backSvg.setAttribute("stroke-linejoin", "round");
    css(backSvg, { width: "14px", height: "14px", pointerEvents: "none" });
    const backPath = document.createElementNS(SVG_NS, "path");
    backPath.setAttribute("d", "M15 18l-6-6 6-6");
    backSvg.appendChild(backPath);
    backBtn.appendChild(backSvg);
    backBtn.addEventListener("mouseenter", () => { backBtn.style.background = THEME.bgHover; });
    backBtn.addEventListener("mouseleave", () => { backBtn.style.background = "transparent"; });
    backBtn.addEventListener("click", () => renderOverviewPanel());

    const title = document.createElement("div");
    title.textContent = t("ctrTitle", "Contrast Scanner");
    css(title, { color: THEME.fg, fontSize: "12px", fontWeight: "600", flexShrink: "0" });

    const stats = document.createElement("div");
    stats.textContent = t("ctrFailPassCount", "{fail} failing · {pass} passing", { fail: failCount, pass: passCount });
    css(stats, { color: THEME.fgMuted, fontSize: "11px", flex: "1" });

    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("cursor"));
    header.appendChild(backBtn);
    header.appendChild(title);
    header.appendChild(stats);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const body = document.createElement("div");
    css(body, {
      flex: "1",
      minHeight: "0",
      overflow: "auto",
      padding: "4px 12px 12px 12px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "6px",
    });
    panel.appendChild(body);
    makeScrollable(body);

    if (samples.length === 0) {
      const empty = document.createElement("div");
      empty.textContent = t("ctrEmpty", "No text content detected on this page.");
      css(empty, { padding: "20px 12px", color: THEME.fgMuted, fontSize: "12px", textAlign: "center" });
      body.appendChild(empty);
      showInspectPanel();
      return;
    }

    function makeSampleRow(item) {
      const row = document.createElement("div");
      css(row, {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "8px 10px",
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${THEME.border}`,
        borderRadius: "6px",
        minWidth: "0",
        transition: "background .1s ease, border-color .1s ease",
      });

      const aa = document.createElement("div");
      aa.textContent = "Aa";
      css(aa, {
        flexShrink: "0",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "36px",
        height: "36px",
        borderRadius: "5px",
        background: `rgb(${item.bg.r},${item.bg.g},${item.bg.b})`,
        color: `rgb(${item.color.r},${item.color.g},${item.color.b})`,
        fontFamily: item.family,
        fontSize: "16px",
        fontWeight: "700",
        border: "1px solid rgba(255,255,255,0.08)",
      });

      const info = document.createElement("div");
      css(info, { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" });

      const sampleTxt = document.createElement("div");
      sampleTxt.textContent = item.sample || `<${item.tag}>`;
      css(sampleTxt, { color: THEME.fg, fontSize: "12px", fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });

      const meta = document.createElement("div");
      meta.textContent =
        `<${item.tag}> · ${Math.round(item.size)}px · ${item.weight}` +
        (item.large ? ` · ${t("ctrLarge", "large")}` : "") +
        ` · ${numFmt(item.ratio, 2)}:1`;
      css(meta, { color: THEME.fgMuted, fontSize: "10px", fontVariantNumeric: "tabular-nums" });
      info.appendChild(sampleTxt);
      info.appendChild(meta);

      const locateBtn = document.createElement("button");
      locateBtn.type = "button";
      locateBtn.title = t("ctrLocateTip", "Locate on page");
      css(locateBtn, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "28px",
        height: "28px",
        flexShrink: "0",
        border: `1px solid ${THEME.border}`,
        borderRadius: "5px",
        background: "transparent",
        cursor: "pointer",
        padding: "0",
        color: THEME.fgMuted,
        transition: "background .1s ease, color .1s ease",
      });
      const eyeSvg = document.createElementNS(SVG_NS, "svg");
      eyeSvg.setAttribute("viewBox", "0 0 24 24");
      eyeSvg.setAttribute("fill", "none");
      eyeSvg.setAttribute("stroke", "currentColor");
      eyeSvg.setAttribute("stroke-width", "2");
      eyeSvg.setAttribute("stroke-linecap", "round");
      eyeSvg.setAttribute("stroke-linejoin", "round");
      css(eyeSvg, { width: "14px", height: "14px", pointerEvents: "none" });
      const eyePath = document.createElementNS(SVG_NS, "path");
      eyePath.setAttribute("d", "M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z");
      const eyePupil = document.createElementNS(SVG_NS, "circle");
      eyePupil.setAttribute("cx", "12");
      eyePupil.setAttribute("cy", "12");
      eyePupil.setAttribute("r", "3");
      eyeSvg.appendChild(eyePath);
      eyeSvg.appendChild(eyePupil);
      locateBtn.appendChild(eyeSvg);

      locateBtn.addEventListener("mouseenter", () => { locateBtn.style.background = THEME.bgHover; locateBtn.style.color = THEME.fg; });
      locateBtn.addEventListener("mouseleave", () => { locateBtn.style.background = "transparent"; locateBtn.style.color = THEME.fgMuted; });
      locateBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        try {
          item.el.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch (_) {}
        setTimeout(() => {
          NS.panels.renderCssPanel(item.el, renderContrastDetailsPanel);
          if (window.__h2fInspect && typeof window.__h2fInspect.selectElement === "function") {
            try { window.__h2fInspect.selectElement(item.el); } catch (_) {}
          }
        }, 250);
      });

      const rightCol = document.createElement("div");
      css(rightCol, { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "3px", flexShrink: "0", minWidth: "38px" });
      const ratioEl = document.createElement("div");
      ratioEl.textContent = numFmt(item.ratio, 2);
      css(ratioEl, { color: THEME.fg, fontSize: "14px", fontWeight: "700", fontVariantNumeric: "tabular-nums", lineHeight: "1" });
      const pillEl = document.createElement("span");
      pillEl.textContent = item.pass ? t("ctrPass", "Pass") : t("ctrFail", "Fail");
      css(pillEl, {
        background: item.pass ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
        color: item.pass ? "#22c55e" : "#ef4444",
        fontSize: "9px",
        fontWeight: "700",
        padding: "2px 7px",
        borderRadius: "10px",
        letterSpacing: "0.05em",
      });
      rightCol.appendChild(ratioEl);
      rightCol.appendChild(pillEl);

      row.appendChild(aa);
      row.appendChild(info);
      row.appendChild(locateBtn);
      row.appendChild(rightCol);
      const rating = contrastRating(item.ratio, `${item.size}px`, String(item.weight));
      row.title = `${rating.label} · ${numFmt(item.ratio, 2)}:1`;
      return row;
    }

    function makeGroupHeader(label, count, color) {
      const h = document.createElement("div");
      css(h, {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginTop: "6px",
        marginBottom: "2px",
        fontSize: "10px",
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color,
      });
      const dot = document.createElement("span");
      css(dot, { width: "6px", height: "6px", borderRadius: "50%", background: color, display: "inline-block", flexShrink: "0" });
      const lbl = document.createElement("span");
      lbl.textContent = label;
      const cnt = document.createElement("span");
      cnt.textContent = count;
      css(cnt, { color: THEME.fgMuted, fontWeight: "600" });
      h.appendChild(dot);
      h.appendChild(lbl);
      h.appendChild(cnt);
      return h;
    }

    const failing = samples.filter((s) => !s.pass);
    const passing = samples.filter((s) => s.pass);
    if (failing.length > 0) {
      body.appendChild(makeGroupHeader(t("ctrFailing", "Failing"), failing.length, "#ef4444"));
      failing.forEach((item) => body.appendChild(makeSampleRow(item)));
    }
    if (passing.length > 0) {
      body.appendChild(makeGroupHeader(t("ctrPassing", "Passing"), passing.length, "#22c55e"));
      passing.forEach((item) => body.appendChild(makeSampleRow(item)));
    }
    showInspectPanel();
  }

  async function renderOverviewPanel() {
    const { t, nFmt, numFmt, panel, toggleInspectMode } = NS.state;

    showInspectLoading();
    const token = {};
    renderOverviewPanel._token = token;

    let fonts;
    let colorScan;
    let images;
    let ovw;
    try {
      [fonts, colorScan, images, ovw] = await Promise.all([
        gatherScan("fonts"),
        gatherScan("colors"),
        gatherScan("images"),
        gatherScan("overview"),
      ]);
    } catch (_) {}

    if (renderOverviewPanel._token !== token || window.__h2fInspectMode !== "overview" || !panel || !panel.isConnected) {
      return;
    }

    panel.replaceChildren();
    if (!fonts) fonts = scanPageFonts();
    if (!colorScan) colorScan = scanPage();
    if (!images) images = scanPageImages();
    const colors = colorScan.colors || [];

    let signals = null;
    try {
      if (ovw && typeof window.__e2fDesignSignals === "function") {
        signals = window.__e2fDesignSignals({
          colors: colors.map((c) => ({
            r: c.r,
            g: c.g,
            b: c.b,
            a: c.a,
            count: c.count,
            hex: colorToHex(c),
            oklch: colorToOklch(c),
          })),
          fonts,
          layout: ovw.layout,
          breakpoints: ovw.breakpoints,
          meta: { nodeCount: ovw.nodeCount },
        });
      }
    } catch (_) {
      signals = null;
    }

    const header = document.createElement("div");
    css(header, { display: "flex", alignItems: "center", gap: "6px", minWidth: "0", padding: "10px 12px 8px 12px" });
    const title = document.createElement("div");
    title.textContent = t("inspOverview", "Overview");
    css(title, { color: THEME.fg, fontSize: "12px", fontWeight: "600", flexShrink: "0" });
    const spacer = document.createElement("div");
    css(spacer, { flex: "1" });
    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("overview"));
    header.appendChild(title);
    header.appendChild(spacer);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const body = document.createElement("div");
    css(body, {
      flex: "1",
      minHeight: "0",
      overflow: "auto",
      padding: "4px 12px 12px 12px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "12px",
    });
    panel.appendChild(body);
    makeScrollable(body);

    // 1. Site OG + Favicon Profile Card
    const ogUrl = pageOgImageUrl();
    const favUrl = pageFaviconUrl();
    if (ogUrl || favUrl) {
      const card = document.createElement("div");
      css(card, {
        position: "relative",
        borderRadius: "8px",
        border: `1px solid ${THEME.border}`,
        overflow: "hidden",
        background: "rgba(255,255,255,0.03)",
        flexShrink: "0",
      });
      const row = document.createElement("div");
      const hostEl = document.createElement("div");
      let ogImg = null;
      let favImg = null;

      function layoutProfileRow() {
        const stacked = !!(ogImg && ogImg.isConnected) && !!favImg;
        css(row, {
          display: "flex",
          alignItems: stacked ? "flex-end" : "center",
          gap: "10px",
          padding: stacked ? "0 12px 12px 12px" : "10px 12px 12px 12px",
          marginTop: stacked ? "-28px" : "0",
        });
        hostEl.style.paddingBottom = stacked ? "6px" : "0";
      }

      if (ogUrl) {
        ogImg = document.createElement("img");
        ogImg.src = ogUrl;
        ogImg.alt = "";
        ogImg.referrerPolicy = "no-referrer";
        css(ogImg, { width: "100%", aspectRatio: "1200 / 630", objectFit: "cover", display: "block" });
        ogImg.addEventListener("error", () => {
          if (ogImg.parentNode) ogImg.parentNode.removeChild(ogImg);
          if (favImg) layoutProfileRow();
          else if (card.parentNode) card.parentNode.removeChild(card);
        });
        card.appendChild(ogImg);
      }

      if (favUrl) {
        favImg = document.createElement("img");
        favImg.src = favUrl;
        favImg.alt = "";
        favImg.referrerPolicy = "no-referrer";
        css(favImg, {
          width: "56px",
          height: "56px",
          borderRadius: "14px",
          objectFit: "cover",
          border: `3px solid ${THEME.bg}`,
          background: THEME.bg,
          flexShrink: "0",
        });
        favImg.addEventListener("error", () => {
          if (favImg.parentNode) favImg.parentNode.removeChild(favImg);
          favImg = null;
          if (ogImg && ogImg.isConnected) layoutProfileRow();
          else if (card.parentNode) card.parentNode.removeChild(card);
        });
        row.appendChild(favImg);
      }

      hostEl.textContent = "@" + (location.hostname || "page").replace(/^www\./, "");
      css(hostEl, { flex: "1", minWidth: "0", color: THEME.fg, fontSize: "13px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
      row.appendChild(hostEl);
      layoutProfileRow();
      card.appendChild(row);
      body.appendChild(card);
    }

    // 2. Overview Shape Card
    if (signals && signals.shape && (signals.shape.mode || signals.shape.width || signals.shape.framing)) {
      const sh = signals.shape;
      const card = mkCard();
      card.appendChild(mkSectionHead(t("ovwLayout", "Overview"), null, { meta: sh.mode || "" }));
      const unknown = t("ovwUnknown", "Unknown");
      card.appendChild(
        mkStatGrid([
          [t("ovwLayoutMode", "Layout"), sh.mode || unknown],
          [t("ovwContentWidth", "Content width"), sh.width ? (sh.width.mode === "full-bleed" ? t("ovwFullBleed", "Full bleed") : `${sh.width.px}px`) : unknown],
          [t("ovwFraming", "Framing"), sh.framing || unknown],
          [
            t("ovwGrid", "Grid"),
            sh.grid && sh.grid.level !== "None"
              ? sh.grid.level + (sh.grid.cols ? ` · ${sh.grid.cols}${t("ovwColSuffix", "col")}` : "")
              : t("ovwGridNone", "None"),
          ],
        ])
      );
      body.appendChild(card);
    }

    // 3. Typography Card
    const typeCard = mkCard();
    typeCard.appendChild(
      mkSectionHead(t("cssTypography", "Typography"), {
        label: t("ovwViewAll", "View all"),
        onClick: () => toggleInspectMode("fonts"),
      })
    );

    if (signals && signals.typeSys && (signals.typeSys.heading || signals.typeSys.body)) {
      const ts = signals.typeSys;
      const sysRow = document.createElement("div");
      css(sysRow, { display: "flex", gap: "8px", marginBottom: "8px" });
      [
        [t("ovwHeadingSystem", "Heading system"), ts.heading],
        [t("ovwBodySystem", "Body system"), ts.body],
      ].forEach(([lbl, sys]) => {
        if (!sys) return;
        const col = document.createElement("div");
        css(col, { flex: "1 1 0", minWidth: "0" });
        const h = document.createElement("div");
        h.textContent = lbl;
        css(h, { color: THEME.fg, fontSize: "11px", fontWeight: "600", marginBottom: "2px" });
        const d = document.createElement("div");
        d.textContent = `${sys.family} · ${sys.size}px / ${sys.weight}${sys.line ? ` / ${sys.line}` : ""}${sys.tracking !== "normal" ? ` / ${sys.tracking}` : ""}`;
        css(d, { color: THEME.fgMuted, fontSize: "10px", lineHeight: "1.45" });
        col.appendChild(h);
        col.appendChild(d);
        sysRow.appendChild(col);
      });
      typeCard.appendChild(sysRow);

      const primaryType = ts.heading || ts.body;
      const alpha = document.createElement("div");
      alpha.textContent = "AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz 0123456789";
      css(alpha, {
        fontFamily: primaryType.stack || THEME.font,
        color: THEME.fg,
        fontSize: "13px",
        fontWeight: "600",
        lineHeight: "1.5",
        wordBreak: "break-all",
        marginBottom: "8px",
        paddingBottom: "8px",
        borderBottom: `1px solid ${THEME.border}`,
      });
      typeCard.appendChild(alpha);

      if (ts.sameFamily) {
        const famHero = document.createElement("div");
        famHero.textContent = primaryType.family;
        css(famHero, {
          fontFamily: primaryType.stack || THEME.font,
          color: THEME.fg,
          fontSize: "26px",
          fontWeight: String(primaryType.weight || 600),
          lineHeight: "1.1",
          letterSpacing: "-0.02em",
          marginBottom: "8px",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        });
        typeCard.appendChild(famHero);
      }
    }

    if (fonts.length === 0) {
      const noFonts = document.createElement("div");
      noFonts.textContent = t("ovwNoTextStyles", "No text styles detected.");
      css(noFonts, { color: THEME.fgMuted, fontSize: "11px" });
      typeCard.appendChild(noFonts);
    } else {
      fonts.slice(0, 3).forEach((fam, idx) => {
        const row = document.createElement("div");
        css(row, {
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "6px 0",
          borderTop: idx === 0 ? "none" : `1px solid ${THEME.border}`,
        });
        const aa = document.createElement("span");
        aa.textContent = "Aa";
        css(aa, { flexShrink: "0", fontFamily: fam.stack, fontSize: "18px", fontWeight: "600", color: THEME.fg, width: "30px", lineHeight: "1" });
        const metaCol = document.createElement("div");
        css(metaCol, { flex: "1", minWidth: "0" });
        const fn = document.createElement("div");
        fn.textContent = fam.family;
        css(fn, { color: THEME.fg, fontSize: "12px", fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
        const fd = document.createElement("div");
        fd.textContent = `${nFmt("fntWeights", fam.weightsCount, "{n} weights", { n: fam.weightsCount })} · ${nFmt("ovwStyles", fam.variants.length, "{n} styles", { n: fam.variants.length })}`;
        css(fd, { color: THEME.fgMuted, fontSize: "10px" });
        metaCol.appendChild(fn);
        metaCol.appendChild(fd);
        row.appendChild(aa);
        row.appendChild(metaCol);
        typeCard.appendChild(row);
      });
    }
    body.appendChild(typeCard);

    // 4. Palette Role Swatches + OKLCH Shade Ramps
    if (signals && signals.roles) {
      const roleEntries = [
        ["primary", t("ovwRolePrimary", "Primary")],
        ["secondary", t("ovwRoleSecondary", "Secondary")],
        ["tertiary", t("ovwRoleTertiary", "Tertiary")],
        ["neutral", t("ovwRoleNeutral", "Neutral")],
      ].filter(([key]) => !!signals.roles[key]);

      if (roleEntries.length) {
        const palCard = mkCard();
        palCard.appendChild(mkSectionHead(t("ovwPalette", "Palette"), null, {}));
        const grid = document.createElement("div");
        css(grid, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px", marginTop: "2px" });

        roleEntries.forEach(([key, roleName]) => {
          const role = signals.roles[key];
          let ink = "#FFFFFF";
          try {
            const parsed = parseColor(role.hex);
            if (parsed && wcagLuminance(parsed) > 0.45) ink = "#111111";
          } catch (_) {}

          const col = document.createElement("div");
          css(col, { minWidth: "0" });

          const swatchBtn = document.createElement("button");
          swatchBtn.type = "button";
          css(swatchBtn, {
            display: "flex",
            alignItems: "flex-end",
            width: "100%",
            boxSizing: "border-box",
            height: "72px",
            padding: "7px 8px",
            cursor: "pointer",
            background: role.hex,
            border: "1px solid rgba(255,255,255,0.10)",
            borderRadius: "6px",
            marginBottom: "4px",
            overflow: "hidden",
          });
          const labelRow = document.createElement("div");
          css(labelRow, { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "4px", width: "100%", minWidth: "0" });
          const rLbl = document.createElement("span");
          rLbl.textContent = roleName;
          css(rLbl, { color: ink, fontSize: "10px", fontWeight: "700", fontFamily: THEME.font, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
          const rHex = document.createElement("span");
          rHex.textContent = role.hex;
          css(rHex, { color: ink, opacity: "0.85", fontSize: "9px", fontWeight: "600", flexShrink: "0", fontFamily: '"SF Mono", ui-monospace, Menlo, Monaco, monospace' });
          labelRow.appendChild(rLbl);
          labelRow.appendChild(rHex);
          swatchBtn.appendChild(labelRow);
          copyOnClick(swatchBtn, role.hex);
          col.appendChild(swatchBtn);

          let ramp = [];
          try { ramp = window.__e2fColorRamp(role) || []; } catch (_) {}
          const tints = ramp.filter((s) => s.step < 500);
          const shades = ramp.filter((s) => s.step > 500);
          if (tints.length || shades.length) {
            const rampRow = document.createElement("div");
            css(rampRow, { display: "flex", gap: "4px" });
            [tints, shades].forEach((half) => {
              if (!half.length) return;
              const bar = document.createElement("div");
              css(bar, { display: "flex", flex: "1 1 0", minWidth: "0", height: "14px", borderRadius: "3px", overflow: "hidden" });
              half.forEach((stop) => {
                const seg = document.createElement("button");
                seg.type = "button";
                css(seg, { flex: "1 1 0", minWidth: "0", border: "none", padding: "0", cursor: "pointer", background: stop.css });
                seg.title = `${roleName} ${stop.step}`;
                copyOnClick(seg, stop.css);
                bar.appendChild(seg);
              });
              rampRow.appendChild(bar);
            });
            col.appendChild(rampRow);
          }
          grid.appendChild(col);
        });

        palCard.appendChild(grid);
        if (signals.roles.monochrome) {
          const monoNote = document.createElement("div");
          monoNote.textContent = t("ovwMonochrome", "Monochrome palette — no chromatic brand colour detected.");
          css(monoNote, { color: THEME.fgMuted, fontSize: "10px", marginTop: "8px", lineHeight: "1.4" });
          palCard.appendChild(monoNote);
        }
        body.appendChild(palCard);
      }
    }

    // 5. Quick Colors Grid Card
    const colCard = mkCard();
    colCard.appendChild(
      mkSectionHead(t("inspColors", "Colors"), {
        label: t("ovwViewAll", "View all"),
        onClick: () => toggleInspectMode("colors"),
      })
    );
    if (colors.length === 0) {
      const noCol = document.createElement("div");
      noCol.textContent = t("ovwNoColors", "No colors detected.");
      css(noCol, { color: THEME.fgMuted, fontSize: "11px" });
      colCard.appendChild(noCol);
    } else {
      const grid = document.createElement("div");
      css(grid, { display: "grid", gridTemplateColumns: "repeat(8, minmax(0, 1fr))", gap: "4px", marginTop: "4px" });
      colors.slice(0, 16).forEach((c) => {
        const sq = document.createElement("button");
        sq.type = "button";
        css(sq, {
          aspectRatio: "1",
          width: "100%",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "4px",
          padding: "0",
          cursor: "pointer",
          background: `rgba(${c.r},${c.g},${c.b},${c.a})`,
          minWidth: "0",
        });
        const hexUpper = colorToHex(c).toUpperCase();
        sq.title = `${hexUpper} · ${nFmt("colUses", c.count, "{n} uses", { n: c.count })}`;
        decorateSwatchCopy(sq, hexUpper);
        grid.appendChild(sq);
      });
      colCard.appendChild(grid);
    }
    body.appendChild(colCard);

    // 6. Icons Card
    const inlineIcons = (images || [])
      .filter((item) => item && item.type === "svg" && item.inline && item.element && item.width >= 10 && item.width <= 64 && Math.abs(item.width - item.height) <= 4)
      .slice(0, 6);
    const icoSig = (signals && signals.ico) || null;
    if (inlineIcons.length || (icoSig && (icoSig.library || icoSig.style))) {
      let linearCount = 0;
      let filledCount = 0;
      let duotoneCount = 0;
      const sizeFreq = {};
      const strokeFreq = {};

      inlineIcons.forEach((item) => {
        const szKey = String(Math.round(item.width));
        sizeFreq[szKey] = (sizeFreq[szKey] || 0) + 1;
        let shapes = [];
        try { shapes = item.element.querySelectorAll("path, circle, rect, polygon, line, polyline, ellipse"); } catch (_) {}
        let hasStroke = false;
        let hasFill = false;
        const fillOpacities = {};
        let fillOpacityKinds = 0;
        for (let i = 0; i < shapes.length && i < 6; i++) {
          let cs;
          try { cs = window.getComputedStyle(shapes[i]); } catch (_) { continue; }
          const sw = parseFloat(cs.strokeWidth) || 0;
          if (cs.stroke && cs.stroke !== "none" && sw > 0) {
            hasStroke = true;
            const swKey = String(Math.round(4 * sw) / 4);
            strokeFreq[swKey] = (strokeFreq[swKey] || 0) + 1;
          }
          if (cs.fill && cs.fill !== "none") {
            hasFill = true;
            const opKey = String(cs.fillOpacity === undefined ? "1" : cs.fillOpacity);
            if (!fillOpacities[opKey]) {
              fillOpacities[opKey] = 1;
              fillOpacityKinds++;
            }
          }
        }
        if (fillOpacityKinds >= 2) duotoneCount++;
        else if (hasStroke && !hasFill) linearCount++;
        else filledCount++;
      });

      const topKey = (map) => {
        let best = null;
        let bestCount = -1;
        Object.keys(map).forEach((k) => {
          if (map[k] > bestCount) { bestCount = map[k]; best = k; }
        });
        return best;
      };

      const styleLabel = inlineIcons.length
        ? duotoneCount >= linearCount && duotoneCount >= filledCount && duotoneCount > 0
          ? t("ovwIconDuotone", "Duotone")
          : linearCount > filledCount
          ? t("ovwIconLinear", "Linear")
          : t("ovwIconFilled", "Filled")
        : icoSig && icoSig.style;
      const topSize = inlineIcons.length ? topKey(sizeFreq) : icoSig && icoSig.size ? String(icoSig.size) : null;
      const topStroke =
        inlineIcons.length && linearCount > filledCount
          ? topKey(strokeFreq)
          : !inlineIcons.length && icoSig
          ? icoSig.strokeWidth
          : null;

      const iconCard = mkCard();
      iconCard.appendChild(mkSectionHead(t("ovwIcons", "Icons"), null, { meta: [icoSig && icoSig.library, styleLabel].filter(Boolean).join(" ") }));

      const preview = document.createElement("div");
      css(preview, {
        display: "flex",
        alignItems: "center",
        justifyContent: inlineIcons.length ? "space-around" : "center",
        gap: "6px",
        padding: "14px 10px",
        borderRadius: "8px",
        marginBottom: "8px",
        background: `${hatch("rgba(255,255,255,0.05)")}, rgba(0,0,0,0.18)`,
        border: `1px solid ${THEME.border}`,
        overflow: "hidden",
      });

      let shownCount = 0;
      inlineIcons.forEach((item) => {
        const cleanSvg = prepIconSvg(item.element);
        if (!cleanSvg) return;
        const holder = document.createElement("div");
        css(holder, { width: "26px", height: "26px", flexShrink: "0", color: THEME.fg, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" });
        holder.title = `${item.width}×${item.height}${item.count > 1 ? `  ·  ×${item.count}` : ""}`;
        holder.appendChild(cleanSvg);
        preview.appendChild(holder);
        shownCount++;
      });

      if (!shownCount) {
        const layers = lucideSvg([[{ d: "M12 2 2 7l10 5 10-5-10-5Z" }], [{ d: "m2 17 10 5 10-5" }]]);
        layers.setAttribute("stroke", THEME.fgMuted);
        css(layers, { width: "24px", height: "24px", flexShrink: "0" });
        preview.appendChild(layers);
        const note = document.createElement("div");
        note.textContent = icoSig && icoSig.sprite ? t("ovwIconSprite", "Sprite-based — cannot preview") : t("ovwIconNoPreview", "No inline icons to preview");
        css(note, { color: THEME.fgMuted, fontSize: "10px", marginLeft: "8px" });
        preview.appendChild(note);
      }

      iconCard.appendChild(preview);
      iconCard.appendChild(
        mkStatGrid([
          [t("ovwIconLibrary", "Set"), (icoSig && icoSig.library) || t("ovwIconCustom", "Custom")],
          [t("ovwIconStyle", "Style"), styleLabel || "—"],
          [t("ovwIconSize", "Size"), topSize ? `${topSize}px` : "—"],
          [t("ovwIconStroke", "Stroke"), topStroke ? `${topStroke}px` : "—"],
        ])
      );

      const foot = document.createElement("div");
      foot.textContent = shownCount
        ? t("ovwIconShown", "Showing {n} of {total} icons found", { n: shownCount, total: (icoSig && icoSig.count) || shownCount })
        : t("ovwIconSampleNote", "Sample size: {n}", { n: (icoSig && icoSig.count) || 0 });
      css(foot, { color: THEME.fgMuted, fontSize: "10px", marginTop: "8px", textAlign: "center" });
      iconCard.appendChild(foot);
      body.appendChild(iconCard);
    }

    // 7. Spacing Rhythm & Rulers Card
    if (signals && signals.layout && (signals.base || (signals.layout.gap && signals.layout.gap.length))) {
      const layout = signals.layout;
      const spaceCard = mkCard();
      spaceCard.appendChild(
        mkSectionHead(t("ovwSpacing", "Spacing"), null, {
          meta: signals.base ? `${signals.base.label}${t("ovwBaseSuffix", "px base")}` : "",
        })
      );

      const gapOrSpace = (layout.gap && layout.gap.length ? layout.gap : layout.space) || [];
      if (gapOrSpace.length >= 2) {
        const topTwo = gapOrSpace
          .slice()
          .sort((a, b) => b.count - a.count)
          .slice(0, 2)
          .sort((a, b) => a.value - b.value)
          .map((s) => s.value);
        while (topTwo.length < 2) topTwo.push(topTwo[topTwo.length - 1]);

        const mock = document.createElement("div");
        css(mock, {
          position: "relative",
          borderRadius: "8px",
          overflow: "hidden",
          border: `1px solid ${THEME.border}`,
          marginBottom: "10px",
          background: `${hatch("rgba(255,255,255,0.04)")}, rgba(0,0,0,0.18)`,
          padding: "12px 10px 12px 46px",
        });

        const stack = document.createElement("div");
        css(stack, { position: "relative" });
        [
          { txt: t("ovwMockEyebrow", "EYEBROW"), css: { color: THEME.fgMuted, fontSize: "8px", fontWeight: "700", letterSpacing: "0.1em" } },
          { txt: t("ovwMockTitle", "Title block"), css: { color: THEME.fg, fontSize: "14px", fontWeight: "700", letterSpacing: "-0.01em" } },
          { txt: t("ovwMockBody", "Description copy reflects the measured rhythm."), css: { color: THEME.fgMuted, fontSize: "10px", lineHeight: "1.45" } },
        ].forEach((blk, idx) => {
          const el = document.createElement("div");
          el.textContent = blk.txt;
          css(el, blk.css);
          if (idx > 0) el.style.marginTop = `${topTwo[idx - 1]}px`;
          stack.appendChild(el);
        });
        mock.appendChild(stack);

        const markers = [];
        for (let i = 1; i < stack.children.length; i++) {
          markers.push({ el: stack.children[i], px: topTwo[i - 1] });
        }
        requestAnimationFrame(() => {
          markers.forEach((m) => {
            if (!m.el.isConnected) return;
            const pillTag = document.createElement("span");
            pillTag.textContent = `${m.px}px`;
            css(pillTag, {
              position: "absolute",
              left: "6px",
              transform: "translateY(-50%)",
              background: THEME.bg,
              color: THEME.fg,
              border: `1px solid ${THEME.border}`,
              borderRadius: "4px",
              padding: "1px 4px",
              fontSize: "9px",
              fontWeight: "600",
              fontFamily: '"SF Mono", ui-monospace, Menlo, Monaco, monospace',
              lineHeight: "1.3",
              whiteSpace: "nowrap",
              top: `${m.el.offsetTop - m.px / 2}px`,
            });
            mock.appendChild(pillTag);
          });
        });
        spaceCard.appendChild(mock);
      }

      if (signals.base) {
        const cov = document.createElement("div");
        cov.textContent = t("ovwBaseCoverage", "{pct}% of spacing values are multiples of {unit}px", {
          pct: signals.base.coverage,
          unit: signals.base.label,
        });
        css(cov, { color: THEME.fgMuted, fontSize: "10px", lineHeight: "1.4", marginBottom: "2px" });
        spaceCard.appendChild(cov);
      }

      function mkRulerRow(headingText, list, limit) {
        const picked = (list || [])
          .slice()
          .sort((a, b) => b.count - a.count)
          .slice(0, limit)
          .sort((a, b) => a.value - b.value);
        if (!picked.length) return null;

        const maxVal = picked[picked.length - 1].value || 1;
        const sec = document.createElement("div");
        css(sec, { marginTop: "8px" });
        const h = document.createElement("div");
        h.textContent = headingText;
        css(h, { color: THEME.fgMuted, fontSize: "9px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "5px" });
        sec.appendChild(h);

        const grid = document.createElement("div");
        css(grid, { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "5px" });
        picked.forEach((item) => {
          const box = document.createElement("div");
          css(box, { border: `1px solid ${THEME.border}`, borderRadius: "6px", padding: "6px 7px", background: "rgba(255,255,255,0.02)", minWidth: "0" });
          const val = document.createElement("div");
          val.textContent = `${item.value}px`;
          css(val, {
            color: THEME.fg,
            fontSize: "11px",
            fontWeight: "600",
            marginBottom: "5px",
            fontFamily: '"SF Mono", ui-monospace, Menlo, Monaco, monospace',
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          });
          const pct = Math.max(12, Math.round((item.value / maxVal) * 100));
          const ruler = document.createElement("div");
          css(ruler, { position: "relative", height: "7px" });
          const line = document.createElement("div");
          css(line, { position: "absolute", left: "0", top: "3px", height: "1px", width: `${pct}%`, background: "rgba(255,255,255,0.45)" });
          const tickL = document.createElement("div");
          css(tickL, { position: "absolute", left: "0", top: "0", width: "1px", height: "7px", background: "rgba(255,255,255,0.45)" });
          const tickR = document.createElement("div");
          css(tickR, { position: "absolute", left: `calc(${pct}% - 1px)`, top: "0", width: "1px", height: "7px", background: "rgba(255,255,255,0.45)" });
          ruler.appendChild(line);
          ruler.appendChild(tickL);
          ruler.appendChild(tickR);
          box.appendChild(val);
          box.appendChild(ruler);
          grid.appendChild(box);
        });
        sec.appendChild(grid);
        return sec;
      }

      const r1 = mkRulerRow(t("ovwScale", "Scale"), layout.space, 6);
      const r2 = mkRulerRow(t("ovwGaps", "Gaps"), layout.gap, 3);
      const r3 = mkRulerRow(t("ovwCardPadding", "Card padding"), layout.cardPadding, 3);
      if (r1) spaceCard.appendChild(r1);
      if (r2) spaceCard.appendChild(r2);
      if (r3) spaceCard.appendChild(r3);
      body.appendChild(spaceCard);
    }

    // 8. Motion & Animated Easing Curves Card
    if (signals && signals.mo && (signals.mo.level !== "None" || signals.mo.easings.length)) {
      const mo = signals.mo;
      const moCard = mkCard();
      moCard.appendChild(mkSectionHead(t("ovwMotion", "Motion"), null, { meta: mo.level }));

      const sentences = [t("ovwMoLevelSentence", "Motion on this page reads as {level}.", { level: mo.level.toLowerCase() })];
      if (mo.medianDur) sentences.push(t("ovwMoTimingSentence", "Timing clusters around {ms}ms.", { ms: mo.medianDur }));
      if (mo.easings.length) sentences.push(t("ovwMoEasingSentence", "Easing favours {name}.", { name: mo.easings[0].name }));
      if (mo.hover.length) sentences.push(t("ovwMoHoverSentence", "Hover behaviour focuses on {channels}.", { channels: mo.hover.slice(0, 3).join(", ").toLowerCase() }));
      if (mo.libs.length) sentences.push(t("ovwMoScrollSentence", "Scroll choreography uses {libs}.", { libs: mo.libs.slice(0, 2).join(" + ") }));

      const prose = document.createElement("div");
      prose.textContent = sentences.join(" ");
      css(prose, { color: THEME.fgMuted, fontSize: "11px", lineHeight: "1.5", marginBottom: "10px" });
      moCard.appendChild(prose);

      const moStats = [[t("ovwMotionLevel", "Motion level"), mo.level]];
      if (mo.medianDur) moStats.push([t("ovwDurations", "Durations"), `${mo.medianDur}ms`]);
      moCard.appendChild(mkStatGrid(moStats));

      if (mo.easings.length) {
        let reduced = false;
        try { reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (_) {}

        const easHeading = document.createElement("div");
        easHeading.textContent = t("ovwEasings", "Easings");
        css(easHeading, {
          color: THEME.fgMuted,
          fontSize: "9px",
          fontWeight: "700",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginTop: "10px",
          marginBottom: "5px",
        });
        moCard.appendChild(easHeading);

        const easGrid = document.createElement("div");
        css(easGrid, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "6px" });

        mo.easings.slice(0, 4).forEach((eas, idx) => {
          const box = document.createElement("div");
          css(box, { border: `1px solid ${THEME.border}`, borderRadius: "6px", padding: "7px 8px", background: "rgba(255,255,255,0.02)", minWidth: "0" });
          const isShortRaw = eas.raw && eas.raw.length <= 14;
          const displayName = eas.name !== eas.raw || isShortRaw ? eas.name : t("ovwEasingCustom", "Custom");

          const lbl = document.createElement("div");
          lbl.textContent = displayName;
          lbl.title = eas.raw;
          css(lbl, {
            color: THEME.fg,
            fontSize: "10px",
            fontWeight: "600",
            marginBottom: "5px",
            fontFamily: '"SF Mono", ui-monospace, Menlo, Monaco, monospace',
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          });
          box.appendChild(lbl);

          const curve = easingPath(eas.raw || "");
          const svg = document.createElementNS(SVG_NS, "svg");
          svg.setAttribute("viewBox", `-6 ${curve.minY - 6} 112 ${curve.maxY - curve.minY + 12}`);
          svg.setAttribute("preserveAspectRatio", "none");
          css(svg, { display: "block", width: "100%", height: "44px" });

          const gradId = `h2fEaseG${idx}`;
          const defs = document.createElementNS(SVG_NS, "defs");
          const grad = document.createElementNS(SVG_NS, "linearGradient");
          grad.id = gradId;
          grad.setAttribute("gradientUnits", "userSpaceOnUse");
          grad.setAttribute("x1", "0");
          grad.setAttribute("y1", "100");
          grad.setAttribute("x2", "100");
          grad.setAttribute("y2", "0");
          [
            ["0%", THEME.accent, "0"],
            ["45%", THEME.accent, "1"],
            ["100%", "#7CE0FF", "1"],
          ].forEach(([offset, color, opacity]) => {
            const stop = document.createElementNS(SVG_NS, "stop");
            stop.setAttribute("offset", offset);
            stop.setAttribute("stop-color", color);
            stop.setAttribute("stop-opacity", opacity);
            grad.appendChild(stop);
          });
          defs.appendChild(grad);
          svg.appendChild(defs);

          const basePath = document.createElementNS(SVG_NS, "path");
          basePath.setAttribute("d", curve.d);
          basePath.setAttribute("fill", "none");
          basePath.setAttribute("stroke", "rgba(255,255,255,0.18)");
          basePath.setAttribute("stroke-width", "2");
          basePath.setAttribute("stroke-linecap", "round");
          basePath.setAttribute("vector-effect", "non-scaling-stroke");
          svg.appendChild(basePath);

          const tracePath = document.createElementNS(SVG_NS, "path");
          tracePath.setAttribute("d", curve.d);
          tracePath.setAttribute("fill", "none");
          tracePath.setAttribute("stroke", `url(#${gradId})`);
          tracePath.setAttribute("stroke-width", "2");
          tracePath.setAttribute("stroke-linecap", "round");
          tracePath.setAttribute("vector-effect", "non-scaling-stroke");
          svg.appendChild(tracePath);
          box.appendChild(svg);
          easGrid.appendChild(box);

          requestAnimationFrame(() => {
            if (!tracePath.isConnected) return;
            let len = 0;
            try { len = tracePath.getTotalLength(); } catch (_) {}
            if (!len) {
              tracePath.setAttribute("stroke", "rgba(255,255,255,0.18)");
              return;
            }
            const seg = Math.max(12, 0.35 * len);
            tracePath.setAttribute("stroke-dasharray", `${seg} ${len}`);
            if (reduced) {
              tracePath.setAttribute("stroke-dasharray", "none");
              tracePath.setAttribute("stroke-opacity", "0.9");
              return;
            }
            try {
              tracePath.animate([{ strokeDashoffset: seg }, { strokeDashoffset: -len }], {
                duration: 2000,
                iterations: Infinity,
                easing: "linear",
              });
            } catch (_) {
              tracePath.setAttribute("stroke-dasharray", "none");
            }
          });
        });
        moCard.appendChild(easGrid);
      }

      if (mo.hover.length) moCard.appendChild(mkChipRow(t("ovwHoverPatterns", "Hover patterns"), mo.hover));
      if (mo.libs.length) moCard.appendChild(mkChipRow(t("ovwScrollPatterns", "Scroll patterns"), mo.libs, { accent: true }));
      if (mo.reducedMotion) {
        const rmEl = document.createElement("div");
        rmEl.textContent = t("ovwReducedMotion", "prefers-reduced-motion is respected.");
        css(rmEl, { color: "#22c55e", fontSize: "10px", marginTop: "8px" });
        moCard.appendChild(rmEl);
      }
      body.appendChild(moCard);
    }

    // 9. Contrast Summary Card
    const ctrCard = mkCard();
    ctrCard.appendChild(
      mkSectionHead(t("ctrTitle", "Contrast Scanner"), {
        label: t("ovwViewAll", "View all"),
        onClick: () => renderContrastDetailsPanel(),
      })
    );
    const ctrBlurb = document.createElement("div");
    ctrBlurb.textContent = t("ovwContrastBlurb", "Instantly detect potential accessibility concerns with WCAG 2.0 contrast analysis.");
    css(ctrBlurb, { color: THEME.fgMuted, fontSize: "11px", lineHeight: "1.4", marginBottom: "8px" });
    ctrCard.appendChild(ctrBlurb);

    const ctrList = contrastScanDetailed();
    let ctrPass = 0;
    let ctrFail = 0;
    for (let i = 0; i < ctrList.length; i++) {
      if (ctrList[i].pass) ctrPass++;
      else ctrFail++;
    }
    const ctrPills = document.createElement("div");
    css(ctrPills, { display: "flex", gap: "8px" });
    ctrPills.appendChild(pill(t("ctrPass", "Pass"), ctrPass, "#22c55e", "rgba(34,197,94,0.12)"));
    ctrPills.appendChild(pill(t("ctrFail", "Fail"), ctrFail, "#ef4444", "rgba(239,68,68,0.12)"));
    ctrPills.appendChild(pill(t("ovwTotal", "Total"), ctrList.length, THEME.fg, THEME.bgHover));
    ctrCard.appendChild(ctrPills);
    body.appendChild(ctrCard);

    // 10. Page Weight Card
    (() => {
      const catsSpec = [
        { key: "document", label: t("ovwWeightDocument", "Document"), color: "#f87171" },
        { key: "script", label: t("ovwWeightScripts", "Scripts"), color: "#a78bfa" },
        { key: "stylesheet", label: t("ovwWeightStylesheets", t("ovwStylesheets", "Stylesheets")), color: "#2dd4bf" },
        { key: "image", label: t("ovwWeightImages", "Images"), color: "#f59e0b" },
        { key: "fetch", label: t("ovwWeightFetch", "Fetch/XHR"), color: "#60a5fa" },
        { key: "other", label: t("ovwWeightOther", "Other"), color: "#4ade80" },
      ];
      const cats = { document: 0, script: 0, stylesheet: 0, image: 0, fetch: 0, other: 0 };
      let hiddenCount = 0;
      try {
        const nav = (performance.getEntriesByType("navigation") || [])[0];
        if (nav) cats.document += nav.transferSize || nav.encodedBodySize || 0;
      } catch (_) {}
      let resEntries = [];
      try { resEntries = performance.getEntriesByType("resource") || []; } catch (_) {}
      const imgExtRe = /\.(png|jpe?g|webp|avif|gif|apng|bmp|ico|tiff?|svg)(\?|#|$)/i;
      for (let i = 0; i < resEntries.length; i++) {
        const ent = resEntries[i];
        const init = ent.initiatorType;
        const url = ent.name || "";
        const sz = ent.transferSize || 0;
        if (!sz && !ent.encodedBodySize) {
          hiddenCount++;
          continue;
        }
        const bytes = sz || ent.encodedBodySize || 0;
        if (init === "img" || init === "image" || init === "video" || imgExtRe.test(url)) cats.image += bytes;
        else if (init === "script") cats.script += bytes;
        else if ((init === "css" || init === "link") && /\.css(\?|#|$)/i.test(url)) cats.stylesheet += bytes;
        else if (init === "fetch" || init === "xmlhttprequest") cats.fetch += bytes;
        else cats.other += bytes;
      }
      const totalBytes = cats.document + cats.script + cats.stylesheet + cats.image + cats.fetch + cats.other;

      const card = mkCard();
      card.appendChild(mkSectionHead(t("ovwPageWeight", "Page Weight"), null));
      const totalEl = document.createElement("div");
      totalEl.textContent =
        totalBytes < 1024
          ? `${numFmt(totalBytes)} B`
          : totalBytes < 1048576
          ? `${numFmt(totalBytes / 1024, 0)} KB`
          : `${numFmt(totalBytes / 1048576, 2)} MB`;
      css(totalEl, { color: THEME.fg, fontSize: "20px", fontWeight: "600", lineHeight: "1.1", fontVariantNumeric: "tabular-nums", margin: "2px 0 12px 0" });
      card.appendChild(totalEl);

      const chartBox = document.createElement("div");
      css(chartBox, {
        position: "relative",
        background: `${hatch("rgba(255,255,255,0.06)")}, rgba(0,0,0,0.2)`,
        border: `1px solid ${THEME.border}`,
        borderRadius: "10px",
        padding: "14px",
      });

      const tip = document.createElement("div");
      css(tip, {
        position: "absolute",
        display: "none",
        left: "0",
        top: "0",
        transform: "translate(-50%, -100%)",
        pointerEvents: "none",
        background: "#1c1c1c",
        border: `1px solid ${THEME.border}`,
        borderRadius: "8px",
        padding: "6px 10px",
        boxShadow: THEME.shadowDrop,
        zIndex: "5",
        whiteSpace: "nowrap",
      });
      const tipTitle = document.createElement("div");
      css(tipTitle, { color: THEME.fg, fontSize: "12px", fontWeight: "600" });
      const tipSub = document.createElement("div");
      css(tipSub, { color: THEME.fgMuted, fontSize: "11px", fontVariantNumeric: "tabular-nums", marginTop: "1px" });
      tip.appendChild(tipTitle);
      tip.appendChild(tipSub);
      chartBox.appendChild(tip);

      function showTip(catSpec, val, anchor) {
        const sizeStr = val < 1024 ? `${numFmt(val)} B` : val < 1048576 ? `${numFmt(val / 1024, 1)} KB` : `${numFmt(val / 1048576, 2)} MB`;
        const pctVal = totalBytes ? (val / totalBytes) * 100 : 0;
        const pctStr = !totalBytes ? "0%" : pctVal > 0 && pctVal < 1 ? "<1%" : `${Math.round(pctVal)}%`;
        tipTitle.textContent = catSpec.label;
        tipSub.textContent = `${sizeStr} · ${pctStr}`;
        tip.style.display = "block";
        const boxRect = chartBox.getBoundingClientRect();
        const itemRect = anchor.getBoundingClientRect();
        const halfW = tip.offsetWidth / 2 + 4;
        const left = Math.max(halfW, Math.min(boxRect.width - halfW, itemRect.left + itemRect.width / 2 - boxRect.left));
        tip.style.left = `${left}px`;
        tip.style.top = `${itemRect.top - boxRect.top - 8}px`;
      }
      const hideTip = () => { tip.style.display = "none"; };

      const bar = document.createElement("div");
      css(bar, { display: "flex", gap: "2px", height: "14px", borderRadius: "4px", overflow: "hidden" });
      catsSpec.forEach((spec) => {
        const val = cats[spec.key] || 0;
        if (val <= 0 || totalBytes <= 0) return;
        const seg = document.createElement("div");
        css(seg, { flexGrow: String(val), flexBasis: "0", minWidth: "4px", background: spec.color, cursor: "default" });
        seg.addEventListener("mouseenter", () => showTip(spec, val, seg));
        seg.addEventListener("mouseleave", hideTip);
        bar.appendChild(seg);
      });
      chartBox.appendChild(bar);

      const legend = document.createElement("div");
      css(legend, { display: "flex", flexWrap: "wrap", gap: "8px 14px", marginTop: "12px" });
      catsSpec.forEach((spec) => {
        const val = cats[spec.key] || 0;
        const item = document.createElement("div");
        css(item, { display: "inline-flex", alignItems: "center", gap: "6px", cursor: "default" });
        const dot = document.createElement("span");
        css(dot, { width: "9px", height: "9px", borderRadius: "50%", background: spec.color, flexShrink: "0" });
        const lbl = document.createElement("span");
        lbl.textContent = spec.label;
        css(lbl, { color: THEME.fgMuted, fontSize: "11px" });
        item.appendChild(dot);
        item.appendChild(lbl);
        item.addEventListener("mouseenter", () => showTip(spec, val, item));
        item.addEventListener("mouseleave", hideTip);
        legend.appendChild(item);
      });
      chartBox.appendChild(legend);
      card.appendChild(chartBox);

      if (hiddenCount > 0) {
        const hiddenEl = document.createElement("div");
        hiddenEl.textContent = nFmt("ovwCrossOriginHidden", hiddenCount, "{n} cross-origin resources hidden", { n: hiddenCount });
        css(hiddenEl, { color: THEME.fgMuted, fontSize: "11px", marginTop: "12px" });
        card.appendChild(hiddenEl);
      }
      body.appendChild(card);
    })();

    // 11. CSS Information Card
    const cssCard = mkCard();
    cssCard.appendChild(mkSectionHead(t("ovwCssInformation", "CSS Information"), null));
    const cssGrid = document.createElement("div");
    css(cssGrid, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" });

    let ruleCount = 0;
    for (let i = 0; i < document.styleSheets.length; i++) {
      try { ruleCount += document.styleSheets[i].cssRules.length; } catch (_) {}
    }

    let cssBytes = null;
    try {
      let sum = 0;
      const res = performance.getEntriesByType("resource");
      for (let i = 0; i < res.length; i++) {
        const ent = res[i];
        if (ent.initiatorType === "css" || /\.css(\?|$)/i.test(ent.name) || (ent.initiatorType === "link" && /\.css(\?|$)/i.test(ent.name))) {
          sum += ent.transferSize || ent.encodedBodySize || 0;
        }
      }
      cssBytes = sum;
    } catch (_) {}

    let loadMs = null;
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      if (nav && nav.loadEventEnd) loadMs = Math.max(0, nav.loadEventEnd - nav.startTime);
      else if (performance.timing && performance.timing.loadEventEnd) {
        loadMs = performance.timing.loadEventEnd - performance.timing.navigationStart;
      }
    } catch (_) {}

    const fmtBytesShort = (b) =>
      b == null || isNaN(b) ? "—" : b < 1024 ? `${numFmt(b)} B` : b < 1048576 ? `${numFmt(b / 1024, 0)} kb` : `${numFmt(b / 1048576, 1)} MB`;
    const fmtMs = (ms) => (ms == null ? "—" : ms < 1000 ? `${numFmt(Math.round(ms))}ms` : `${numFmt(ms / 1000, 1)}s`);

    cssGrid.appendChild(statBox(ruleCount.toLocaleString(), t("ovwStyleRules", "Style rules")));
    cssGrid.appendChild(statBox(fmtBytesShort(cssBytes), t("ovwCssFile", "CSS file")));
    cssGrid.appendChild(statBox(document.styleSheets.length, t("ovwStylesheets", "Stylesheets")));
    cssGrid.appendChild(statBox(fmtMs(loadMs), t("ovwLoadTime", "Load time")));
    cssCard.appendChild(cssGrid);

    const assetFooter = document.createElement("div");
    assetFooter.textContent = t("ovwAssetCounts", "{img} images · {svg} SVGs · {vid} videos", {
      img: images.filter((x) => x.type === "image").length,
      svg: images.filter((x) => x.type === "svg").length,
      vid: images.filter((x) => x.type === "video").length,
    });
    css(assetFooter, { color: THEME.fgMuted, fontSize: "10px", marginTop: "8px", textAlign: "center", letterSpacing: "0.04em" });
    cssCard.appendChild(assetFooter);
    body.appendChild(cssCard);

    showInspectPanel();
  }

  NS.panels.renderOverviewPanel = renderOverviewPanel;
  NS.panels.renderContrastDetailsPanel = renderContrastDetailsPanel;
})();
