/**
 * Colors panel renderer: Palette bar view + Tailwind-categorized swatch grid,
 * format switcher (HEX, RGB, HSL, OKLCH, Tailwind), copy feedback, and ZIP export.
 */
(function initColorsPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS } = NS;
  const {
    css,
    makePanelCloseBtn,
    makeScrollable,
    decorateSwatchCopy,
    flashCopiedText,
    showInspectLoading,
    showInspectPanel,
  } = NS.helpers;
  const { formatColor, nearestTailwind, scanPage, exportColorsZip, gatherScan } = NS.scanners;

  const TAILWIND_HUES = [
    "slate", "gray", "zinc", "neutral", "stone", "red", "orange", "amber",
    "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue",
    "indigo", "violet", "purple", "fuchsia", "pink", "rose",
  ];

  const CHECKER_BG =
    "linear-gradient(45deg, rgba(255,255,255,0.15) 25%, transparent 25%)," +
    "linear-gradient(-45deg, rgba(255,255,255,0.15) 25%, transparent 25%)," +
    "linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.15) 75%)," +
    "linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.15) 75%)";
  const CHECKER_POS = "0 0, 0 6px, 6px -6px, -6px 0";
  const CHECKER_SIZE = "12px 12px";

  async function renderColorsPanel() {
    const state = NS.state;
    const { t, nFmt, panel, toggleInspectMode } = state;

    showInspectLoading();
    const token = {};
    renderColorsPanel._token = token;

    let result;
    try {
      result = await gatherScan("colors");
    } catch (_) {
      result = scanPage();
    }
    if (renderColorsPanel._token !== token || window.__h2fInspectMode !== "colors" || !panel || !panel.isConnected) {
      return;
    }

    panel.replaceChildren();
    const colors = result.colors || [];
    const gradients = result.gradients || [];
    const totalCount = colors.length + gradients.length;

    const header = document.createElement("div");
    css(header, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      minWidth: "0",
      flexWrap: "wrap",
      rowGap: "6px",
      padding: "10px 12px 8px 12px",
    });

    function mkTab(tabId, label) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      const active = state.colorTab === tabId;
      css(btn, {
        height: "22px",
        padding: "0 12px",
        background: active ? THEME.bg : "transparent",
        color: active ? THEME.fg : THEME.fgMuted,
        border: "none",
        borderRadius: "4px",
        fontSize: "12px",
        fontWeight: "500",
        fontFamily: THEME.font,
        cursor: "pointer",
        boxShadow: active ? "0 1px 2px rgba(0,0,0,0.25)" : "none",
        transition: "background .15s ease, color .15s ease",
      });
      btn.addEventListener("mouseenter", () => { if (!active) btn.style.color = THEME.fg; });
      btn.addEventListener("mouseleave", () => { if (!active) btn.style.color = THEME.fgMuted; });
      btn.addEventListener("click", () => {
        if (state.colorTab !== tabId) {
          state.colorTab = tabId;
          renderColorsPanel();
        }
      });
      return btn;
    }

    const tabsWrap = document.createElement("div");
    css(tabsWrap, {
      display: "inline-flex",
      padding: "3px",
      gap: "2px",
      background: "rgba(255,255,255,0.05)",
      borderRadius: "6px",
      flexShrink: "0",
    });
    tabsWrap.appendChild(mkTab("palette", t("colTabPalette", "Palette")));
    tabsWrap.appendChild(mkTab("categories", t("colTabCategories", "Categories")));

    const fmtSelect = document.createElement("select");
    css(fmtSelect, {
      background: THEME.bg,
      color: THEME.fg,
      border: `1px solid ${THEME.border}`,
      borderRadius: THEME.btnRadius,
      height: THEME.btnSize,
      padding: "0 6px",
      fontSize: "12px",
      fontFamily: THEME.font,
      cursor: "pointer",
      flexShrink: "0",
      marginLeft: "auto",
    });
    [
      ["hex", "HEX"],
      ["rgb", "RGB"],
      ["hsl", "HSL"],
      ["oklch", "OKLCH"],
      ["tailwind", "Tailwind"],
    ].forEach(([val, label]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      if (val === state.colorFormat) opt.selected = true;
      fmtSelect.appendChild(opt);
    });
    fmtSelect.addEventListener("change", () => {
      state.colorFormat = fmtSelect.value;
      renderColorsPanel();
    });

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.title = t("colDownloadAllTip", "Download all (.zip)");
    dlBtn.setAttribute("aria-label", t("colDownloadAllAria", "Download all"));
    css(dlBtn, {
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
    const dlSvg = document.createElementNS(SVG_NS, "svg");
    dlSvg.setAttribute("viewBox", "0 0 24 24");
    dlSvg.setAttribute("fill", "none");
    dlSvg.setAttribute("stroke", "rgba(255,255,255,0.85)");
    dlSvg.setAttribute("stroke-width", "2");
    dlSvg.setAttribute("stroke-linecap", "round");
    dlSvg.setAttribute("stroke-linejoin", "round");
    css(dlSvg, { width: "14px", height: "14px", pointerEvents: "none" });
    [
      { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
      { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
      { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } },
    ].forEach((spec) => {
      const node = document.createElementNS(SVG_NS, spec.tag);
      Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
      dlSvg.appendChild(node);
    });
    dlBtn.appendChild(dlSvg);
    dlBtn.addEventListener("mouseenter", () => { dlBtn.style.background = THEME.bgHover; });
    dlBtn.addEventListener("mouseleave", () => { dlBtn.style.background = "transparent"; });
    dlBtn.addEventListener("click", () => {
      exportColorsZip(colors, gradients);
      dlSvg.style.opacity = "0.5";
      setTimeout(() => { dlSvg.style.opacity = "1"; }, 700);
    });

    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("colors"));
    const spacer = document.createElement("div");
    css(spacer, { flex: "1" });

    header.appendChild(tabsWrap);
    header.appendChild(spacer);
    header.appendChild(fmtSelect);
    header.appendChild(dlBtn);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const body = document.createElement("div");
    css(body, {
      flex: "1",
      minHeight: "0",
      overflow: "auto",
      padding: "8px 12px 12px 12px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "6px",
    });
    panel.appendChild(body);
    makeScrollable(body);

    const summary = document.createElement("div");
    summary.textContent = nFmt("colTotal", totalCount, "{n} colors / gradients", { n: totalCount });
    css(summary, {
      color: THEME.fgMuted,
      fontSize: "11px",
      fontWeight: "500",
      padding: "2px 0 6px",
      letterSpacing: "0.02em",
    });
    body.appendChild(summary);

    if (totalCount === 0) {
      const empty = document.createElement("div");
      empty.textContent = t("colEmpty", "No colors detected on this page.");
      css(empty, { padding: "20px 12px", color: THEME.fgMuted, fontSize: "12px", textAlign: "center" });
      body.appendChild(empty);
      summary.style.display = "none";
      showInspectPanel();
      return;
    }

    function makeBar(item) {
      let bg;
      let fgColor;
      let mainText;
      const subText = nFmt("colInstances", item.count, "{n} instances", { n: item.count });
      if (item.type === "gradient") {
        bg = item.css;
        fgColor = "#fff";
        mainText = item.kind;
      } else {
        fgColor = 0.299 * item.r + 0.587 * item.g + 0.114 * item.b > 160 ? "#0f172a" : "#ffffff";
        mainText = formatColor(item, state.colorFormat).toUpperCase();
        const rgba = `rgba(${item.r},${item.g},${item.b},${item.a})`;
        bg = item.a < 1 ? `linear-gradient(${rgba},${rgba}),${CHECKER_BG},linear-gradient(#3a3a3a,#3a3a3a)` : rgba;
      }

      const bar = document.createElement("div");
      css(bar, {
        position: "relative",
        background: bg,
        backgroundPosition: item.type === "color" && item.a < 1 ? `0 0,${CHECKER_POS}, 0 0` : "",
        backgroundSize: item.type === "color" && item.a < 1 ? `auto,${CHECKER_SIZE},${CHECKER_SIZE},${CHECKER_SIZE},${CHECKER_SIZE}, auto` : "",
        minHeight: "44px",
        borderRadius: "6px",
        padding: "8px 12px",
        color: fgColor,
        fontFamily: THEME.font,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: "1px",
        cursor: "pointer",
        textShadow: item.type === "gradient" ? "0 1px 2px rgba(0,0,0,0.45)" : "none",
        overflow: "hidden",
      });

      const titleEl = document.createElement("div");
      titleEl.textContent = mainText;
      css(titleEl, { fontSize: "12px", fontWeight: "700", letterSpacing: "0.02em", wordBreak: "break-all", lineHeight: "1.2" });

      const subEl = document.createElement("div");
      subEl.textContent = subText;
      css(subEl, { fontSize: "10px", opacity: "0.85", fontWeight: "500", fontVariantNumeric: "tabular-nums", lineHeight: "1.2" });
      bar.appendChild(titleEl);
      bar.appendChild(subEl);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.textContent = t("tbCopy", "Copy");
      css(copyBtn, {
        position: "absolute",
        top: "50%",
        right: "10px",
        transform: "translateY(-50%)",
        background: "rgba(0,0,0,0.55)",
        color: "#fff",
        border: "none",
        borderRadius: "4px",
        padding: "4px 10px",
        fontSize: "11px",
        fontWeight: "600",
        fontFamily: THEME.font,
        cursor: "pointer",
        opacity: "0",
        transition: "opacity .12s ease",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
      });

      function doCopy() {
        const value = item.type === "gradient" ? item.css : formatColor(item, state.colorFormat);
        try {
          navigator.clipboard.writeText(value);
          copyBtn.style.opacity = "1";
          flashCopiedText(copyBtn);
        } catch (_) {}
      }

      copyBtn.addEventListener("click", (ev) => { ev.stopPropagation(); doCopy(); });
      bar.appendChild(copyBtn);
      bar.addEventListener("mouseenter", () => { copyBtn.style.opacity = "1"; });
      bar.addEventListener("mouseleave", () => { copyBtn.style.opacity = "0"; });
      bar.addEventListener("click", doCopy);
      return bar;
    }

    function makeSquare(item) {
      let bg;
      let tooltip;
      if (item.type === "gradient") {
        bg = item.css;
        tooltip = `${item.kind} · ${nFmt("colUses", item.count, "{n} uses", { n: item.count })}`;
      } else {
        const rgba = `rgba(${item.r},${item.g},${item.b},${item.a})`;
        bg = item.a < 1 ? `linear-gradient(${rgba},${rgba}),${CHECKER_BG}, linear-gradient(#3a3a3a,#3a3a3a)` : rgba;
        tooltip = `${formatColor(item, state.colorFormat)} · ${nFmt("colUses", item.count, "{n} uses", { n: item.count })}`;
      }

      const sq = document.createElement("button");
      sq.type = "button";
      sq.title = tooltip;
      css(sq, {
        position: "relative",
        width: "100%",
        aspectRatio: "1",
        background: bg,
        backgroundPosition: item.type === "color" && item.a < 1 ? `0 0,${CHECKER_POS}, 0 0` : "",
        backgroundSize: item.type === "color" && item.a < 1 ? `auto,${CHECKER_SIZE},${CHECKER_SIZE},${CHECKER_SIZE},${CHECKER_SIZE}, auto` : "",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "6px",
        padding: "0",
        cursor: "pointer",
        boxSizing: "border-box",
        transition: "transform .12s ease, box-shadow .12s ease",
        overflow: "hidden",
      });
      sq.addEventListener("mouseenter", () => {
        sq.style.transform = "translateY(-1px)";
        sq.style.boxShadow = "0 4px 12px rgba(0,0,0,0.4)";
      });
      sq.addEventListener("mouseleave", () => {
        sq.style.transform = "";
        sq.style.boxShadow = "";
      });
      decorateSwatchCopy(sq, () => (item.type === "gradient" ? item.css : formatColor(item, state.colorFormat)));
      return sq;
    }

    function makeGrid() {
      const g = document.createElement("div");
      css(g, { display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "6px", padding: "4px 0" });
      return g;
    }

    function makeGroupHeader(text) {
      const h = document.createElement("div");
      h.textContent = text;
      css(h, {
        fontSize: "10px",
        fontWeight: "700",
        color: THEME.fgMuted,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        padding: "4px 4px 0",
        marginTop: "4px",
      });
      return h;
    }

    if (state.colorTab === "palette") {
      gradients.forEach((g) => body.appendChild(makeBar(g)));
      colors.forEach((c) => body.appendChild(makeBar(c)));
    } else {
      const groups = new Map();
      colors.forEach((c) => {
        const tw = nearestTailwind(c);
        const hue = tw ? tw.name.split("-")[0] : "other";
        if (!groups.has(hue)) groups.set(hue, []);
        groups.get(hue).push(c);
      });
      TAILWIND_HUES.concat(["other"]).forEach((hue) => {
        const list = groups.get(hue);
        if (!list || !list.length) return;
        const label = `${hue === "other" ? t("colGroupOther", "other") : hue} (${list.length})`;
        body.appendChild(makeGroupHeader(label));
        const grid = makeGrid();
        list.forEach((c) => grid.appendChild(makeSquare(c)));
        body.appendChild(grid);
      });
      if (gradients.length) {
        body.appendChild(makeGroupHeader(`${t("colGroupGradients", "gradients")} (${gradients.length})`));
        const grid = makeGrid();
        gradients.forEach((g) => grid.appendChild(makeSquare(g)));
        body.appendChild(grid);
      }
    }
    showInspectPanel();
  }

  NS.panels.renderColorsPanel = renderColorsPanel;
})();
