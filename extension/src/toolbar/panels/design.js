/**
 * DESIGN.md / SKILL.md / Cursor .mdc generator panel: synthesizes tokens from
 * cross-frame scans using `designmd.js` (`window.__e2fBuildDesignDocs`), previews
 * selectable Markdown output, copies/downloads, and exports for Claude Code,
 * Cursor, and Codex (`AGENTS.md`).
 */
(function initDesignPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS } = NS;
  const { css, makeScrollable, flashCopiedIcon, showInspectLoading, showInspectPanel } = NS.helpers;
  const {
    colorToHex,
    colorToOklch,
    scanPage,
    scanPageFonts,
    scanPageImages,
    contrastScanDetailed,
    gatherScan,
  } = NS.scanners;

  const BRAND_COLORS = {
    claude: { bg: "#D97757", ink: "#FFFFFF", hover: "#C9663F" },
    codex: { bg: "#2A37D6", ink: "#FFFFFF", hover: "#3B47E0" },
    cursor: { bg: "#000000", ink: "#FFFFFF", hover: "#1A1A1A", border: "#4A4A4A" },
  };

  function makeIconBtn(buildSvg, title, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = title;
    btn.setAttribute("aria-label", title);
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
    btn.appendChild(buildSvg());
    btn.addEventListener("mouseenter", () => { btn.style.background = THEME.bgHover; });
    btn.addEventListener("mouseleave", () => { btn.style.background = "transparent"; });
    btn.addEventListener("click", onClick);
    return btn;
  }

  function brandSvg(viewBox, elements, fillRule) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    if (fillRule) svg.setAttribute("fill-rule", fillRule);
    elements.forEach(([tag, attrs]) => {
      const el = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
      svg.appendChild(el);
    });
    return svg;
  }

  function brandClaudeSvg() {
    return brandSvg("0 0 50 50", [
      [
        "path",
        {
          fill: "currentColor",
          d: "M19.861,27.625v-0.716l-16.65,-0.681l-1.141,-0.243l-1.07,-1.41l0.11,-0.703l0.959,-0.645l17.95,1.345l0.11,-0.314l-14.413,-9.893l-0.729,-0.924l-0.314,-2.016l1.312,-1.445l2.214,0.24l11.312,8.602l0.327,-0.353l-7.215,-12.492c0,0 -0.548,-2.175 -0.548,-2.697l1.494,-2.029l0.827,-0.266l2.833,0.995l7.935,17.331h0.314l1.348,-14.819l0.752,-1.822l1.494,-0.985l1.167,0.557l0.959,1.374l-2.551,14.294h0.425l0.486,-0.486l8.434,-10.197l1.092,-0.862h2.065l1.52,2.259l-0.681,2.334l-7.996,11.108l0.146,0.217l0.376,-0.036l12.479,-2.405l1.666,0.778l0.182,0.791l-0.655,1.617l-15.435,3.523l-0.084,0.062l0.097,0.12l13.711,0.814l1.578,1.044l0.947,1.277l-0.159,0.972l-2.431,1.238l-13.561,-3.254h-0.363v0.217l11.218,10.427l0.256,1.154l-0.645,0.911l-0.681,-0.097l-9.967,-8.058h-0.256v0.34l5.578,8.35l0.243,2.162l-0.34,0.703l-1.215,0.425l-1.335,-0.243l-7.863,-12.083l-0.279,0.159l-1.348,14.524l-0.632,0.742l-1.459,0.558l-1.215,-0.924l-0.646,-1.494l2.966,-14.939l-0.023,-0.084l-0.279,0.036l-10.683,13.528l-0.827,0.327l-1.433,-0.742l0.133,-1.326l0.801,-1.18l9.52,-12.019l-0.013,-0.314h-0.11l-12.69,8.239l-2.259,0.292l-0.973,-0.91l0.12,-1.494l0.46,-0.486z",
        },
      ],
    ]);
  }

  function brandCursorSvg() {
    const strokeAttrs = {
      fill: "none",
      stroke: "#bcbcbc",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "stroke-miterlimit": "10",
      "stroke-width": "2",
    };
    const mkLine = (x1, y1, x2, y2) => ["line", Object.assign({ x1, y1, x2, y2 }, strokeAttrs)];
    return brandSvg("0 0 48 48", [
      ["polygon", { fill: "#bcbcbc", points: "23.974,4 6.97,14 6.97,34 23.998,44 40.97,34 40.97,14" }],
      mkLine("7.97", "33", "23.579", "24.454"),
      mkLine("23.972", "5.903", "23.966", "15.864"),
      mkLine("39.97", "33", "32.97", "29"),
      ["polygon", { fill: "#757575", points: "23.974,4 6.97,14 6.97,34 23.97,24" }],
      ["polygon", { fill: "#424242", points: "23.981,14 40.97,14 40.97,34 23.971,24" }],
      ["polygon", { fill: "#616161", "fill-rule": "evenodd", points: "40.97,14 23.966,17 23.974,4" }],
      ["polygon", { fill: "#616161", "fill-rule": "evenodd", points: "6.97,14 23.981,16.881 23.966,24 6.97,34" }],
      ["polygon", { fill: "#ededed", points: "6.97,14 23.97,24 23.998,44 40.97,14" }],
    ]);
  }

  function brandCodexSvg() {
    return brandSvg(
      "0 0 32 32",
      [
        [
          "path",
          {
            fill: "currentColor",
            d: "M10.781.61a8.134 8.134 0 014.062-.554c1.777.204 3.361.96 4.752 2.267.038.036.092.05.142.038 1.878-.461 3.683-.298 5.415.488l.084.04.205.102c1.81.937 3.107 2.36 3.891 4.264.37.905.557 1.85.561 2.834a7.519 7.519 0 01-.24 2.175.221.221 0 00.054.207 7.978 7.978 0 012.104 3.854c.513 2.535-.014 4.82-1.578 6.854l-.242.293a8.093 8.093 0 01-3.912 2.468.219.219 0 00-.144.136c-.34.981-.682 1.819-1.316 2.656-1.599 2.11-3.95 3.283-6.598 3.268-2.11-.01-3.981-.783-5.613-2.315a.192.192 0 00-.187-.042c-.69.222-1.386.254-2.138.246a7.892 7.892 0 01-3.46-.829 8.088 8.088 0 01-2.862-2.375c-.27-.358-.538-.696-.734-1.094-.271-.55-.491-1.122-.66-1.711a8.139 8.139 0 01-.023-4.085c.01-.032.015-.066.01-.099a.155.155 0 00-.049-.085 7.935 7.935 0 01-1.84-2.936 6.908 6.908 0 01-.444-2.119 9.234 9.234 0 01.251-2.843c.6-1.978 1.745-3.53 3.436-4.657a6.25 6.25 0 011.07-.584c.38-.16.763-.293 1.147-.405a.17.17 0 00.116-.116A8.008 8.008 0 017.513 3.08C8.42 1.952 9.51 1.128 10.781.61zM9.71 11.075a1.13 1.13 0 00-1.964 1.123l2.259 3.953-2.25 3.797a1.132 1.132 0 00-.135.535 1.131 1.131 0 002.081.617l2.587-4.362c.208-.35.21-.786.009-1.139l-2.587-4.524zm7.262 8.32a1.138 1.138 0 00-1.066 1.13c0 .595.471 1.094 1.066 1.13h6.464c.6-.03 1.077-.53 1.077-1.13 0-.6-.477-1.102-1.077-1.131H16.97v.001z",
          },
        ],
      ],
      "evenodd"
    );
  }

  function makeBrandBtn(label, title, brandKey, makeIcon, onClick) {
    const scheme = BRAND_COLORS[brandKey];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = title;
    btn.setAttribute("aria-label", title);
    css(btn, {
      flex: "1 1 0",
      minWidth: "0",
      height: THEME.pillSize,
      boxSizing: "border-box",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      padding: "0 7px",
      background: scheme.bg,
      color: scheme.ink,
      border: `1px solid ${scheme.border || "rgba(255,255,255,0.14)"}`,
      borderRadius: THEME.pillRadius,
      fontFamily: THEME.font,
      fontSize: "11px",
      fontWeight: "600",
      lineHeight: "1",
      whiteSpace: "nowrap",
      cursor: "pointer",
      transition: "background .15s ease, transform .08s ease",
    });

    const icon = makeIcon ? makeIcon() : null;
    if (icon) {
      css(icon, { width: "13px", height: "13px", flexShrink: "0", display: "block" });
      btn.appendChild(icon);
    }
    const text = document.createElement("span");
    text.textContent = label;
    css(text, { overflow: "hidden", textOverflow: "ellipsis", minWidth: "0" });
    btn.appendChild(text);

    btn.addEventListener("mouseenter", () => { if (!btn.disabled) btn.style.background = scheme.hover; });
    btn.addEventListener("mouseleave", () => { btn.style.background = scheme.bg; btn.style.transform = ""; });
    btn.addEventListener("mousedown", () => { if (!btn.disabled) btn.style.transform = "scale(0.97)"; });
    btn.addEventListener("mouseup", () => { btn.style.transform = ""; });
    btn.addEventListener("click", onClick);
    return btn;
  }

  function saveViaBridge(content, filename, btn) {
    window.postMessage(
      {
        __h2f: "download",
        url: "data:text/markdown;charset=utf-8," + encodeURIComponent(content),
        filename,
        saveAs: true,
      },
      "*"
    );
    flashCopiedIcon(btn, "16px");
  }

  function saveDoc(content, filename, btn) {
    if (typeof content !== "string" || !content) return;
    const ext = filename.slice(filename.lastIndexOf("."));
    if (typeof window.showSaveFilePicker === "function") {
      let handlePromise = null;
      try {
        handlePromise = window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: "Markdown", accept: { "text/markdown": [ext] } }],
        });
      } catch (_) {
        handlePromise = null;
      }
      if (handlePromise && typeof handlePromise.then === "function") {
        handlePromise
          .then((handle) => handle.createWritable())
          .then((writable) =>
            Promise.resolve(writable.write(new Blob([content], { type: "text/markdown;charset=utf-8" }))).then(() => writable.close())
          )
          .then(() => flashCopiedIcon(btn, "16px"))
          .catch((err) => {
            if (!err || err.name !== "AbortError") saveViaBridge(content, filename, btn);
          });
        return;
      }
    }
    saveViaBridge(content, filename, btn);
  }

  async function renderDesignPanel() {
    const { t, panel, toggleInspectMode } = NS.state;
    showInspectLoading();
    const token = {};
    renderDesignPanel._token = token;

    let colorScan;
    let fontScan;
    let imgScan;
    let ovwScan;
    try {
      [colorScan, fontScan, imgScan, ovwScan] = await Promise.all([
        gatherScan("colors"),
        gatherScan("fonts"),
        gatherScan("images"),
        gatherScan("overview"),
      ]);
    } catch (_) {}

    if (renderDesignPanel._token !== token || window.__h2fInspectMode !== "design" || !panel || !panel.isConnected) {
      return;
    }

    panel.replaceChildren();
    if (!colorScan) colorScan = scanPage();
    if (!fontScan) fontScan = scanPageFonts();
    if (!imgScan) imgScan = scanPageImages();

    const host = location.hostname || "page";
    let docs;
    let failed = false;
    try {
      const payload = {
        colors: colorScan.colors.map((c) => ({
          r: c.r,
          g: c.g,
          b: c.b,
          a: c.a,
          count: c.count,
          hex: colorToHex(c),
          oklch: colorToOklch(c),
        })),
        gradients: colorScan.gradients,
        fonts: fontScan,
        images: imgScan,
        contrast: ovwScan ? ovwScan.contrast.samples : contrastScanDetailed(),
        meta: {
          title: document.title,
          url: location.href,
          host,
          vw: window.innerWidth,
          vh: window.innerHeight,
          nodeCount: ovwScan ? ovwScan.nodeCount : document.body ? document.body.querySelectorAll("*").length : 0,
        },
      };
      if (ovwScan) {
        payload.layout = ovwScan.layout;
        payload.breakpoints = ovwScan.breakpoints;
        payload.sampleText = ovwScan.sampleText;
      }
      if (typeof window.__e2fBuildDesignDocs !== "function") throw new Error("generator not loaded");
      docs = window.__e2fBuildDesignDocs(payload);
    } catch (err) {
      const msg = err && err.message ? err.message : t("docUnknownError", "Unknown error");
      const errDoc = `${t("docFailedDesign", "# Failed to generate DESIGN.md")}\n\n${msg}`;
      failed = true;
      docs = {
        design: errDoc,
        skill: `${t("docFailedSkill", "# Failed to generate SKILL.md")}\n\n${msg}`,
        cursor: errDoc,
      };
    }
    if (!docs.cursor) docs.cursor = docs.design;

    let activeTab = "design";
    let preEl = null;
    const tabBtns = {};

    const activeDoc = () => (activeTab === "design" ? docs.design : docs.skill);

    function setTab(tabId) {
      activeTab = tabId;
      Object.keys(tabBtns).forEach((id) => {
        const btn = tabBtns[id];
        const active = activeTab === id;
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
      });
      if (preEl) preEl.textContent = activeDoc();
    }

    function mkTab(id, label) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      tabBtns[id] = btn;
      btn.addEventListener("mouseenter", () => { if (activeTab !== id) btn.style.color = THEME.fg; });
      btn.addEventListener("mouseleave", () => { if (activeTab !== id) btn.style.color = THEME.fgMuted; });
      btn.addEventListener("click", () => setTab(id));
      return btn;
    }

    const header = document.createElement("div");
    css(header, { display: "flex", alignItems: "center", gap: "6px", minWidth: "0", padding: "10px 12px 8px 12px", flexShrink: "0" });

    const tabsWrap = document.createElement("div");
    css(tabsWrap, {
      display: "inline-flex",
      padding: "3px",
      gap: "2px",
      background: "rgba(255,255,255,0.05)",
      borderRadius: "6px",
      flexShrink: "0",
    });
    tabsWrap.appendChild(mkTab("design", "DESIGN.md"));
    tabsWrap.appendChild(mkTab("skill", "SKILL.md"));

    const spacer = document.createElement("div");
    css(spacer, { flex: "1" });

    const copyBtn = makeIconBtn(
      () =>
        brandSvg("0 0 24 24", [
          ["rect", { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2", fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }],
          ["path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1", fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }],
        ]),
      t("docCopyFile", "Copy file"),
      () => {
        try {
          navigator.clipboard.writeText(activeDoc());
          flashCopiedIcon(copyBtn);
        } catch (_) {}
      }
    );
    css(copyBtn.firstChild, { width: "14px", height: "14px", pointerEvents: "none" });

    const dlBtn = makeIconBtn(
      () =>
        brandSvg("0 0 24 24", [
          ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }],
          ["polyline", { points: "7 10 12 15 17 10", fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }],
          ["line", { x1: "12", y1: "15", x2: "12", y2: "3", fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }],
        ]),
      t("docDownloadFile", "Download file"),
      () => {
        const url = URL.createObjectURL(new Blob([activeDoc()], { type: "text/markdown;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = activeTab === "design" ? "DESIGN.md" : "SKILL.md";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        flashCopiedIcon(dlBtn);
      }
    );
    css(dlBtn.firstChild, { width: "14px", height: "14px", pointerEvents: "none" });

    const closeBtn = NS.helpers.makePanelCloseBtn(() => toggleInspectMode("design"));
    closeBtn.title = t("uiClose", "Close");
    closeBtn.setAttribute("aria-label", closeBtn.title);

    header.appendChild(tabsWrap);
    header.appendChild(spacer);
    header.appendChild(copyBtn);
    header.appendChild(dlBtn);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const scroll = document.createElement("div");
    css(scroll, { flex: "1", minHeight: "0", overflow: "auto", padding: "8px 12px 12px 12px", boxSizing: "border-box" });

    const codeCard = document.createElement("div");
    css(codeCard, { background: "rgba(255,255,255,0.03)", border: `1px solid ${THEME.border}`, borderRadius: "8px", padding: "10px 12px" });

    preEl = document.createElement("pre");
    css(preEl, {
      margin: "0",
      fontFamily: '"SF Mono", ui-monospace, Menlo, Monaco, monospace',
      fontSize: "11px",
      lineHeight: "1.55",
      color: THEME.fg,
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
      userSelect: "text",
      WebkitUserSelect: "text",
      cursor: "text",
    });
    preEl.addEventListener("selectstart", (ev) => ev.stopPropagation());
    preEl.addEventListener("dragstart", (ev) => { ev.preventDefault(); ev.stopPropagation(); });
    preEl.addEventListener("copy", (ev) => ev.stopPropagation());
    codeCard.appendChild(preEl);
    scroll.appendChild(codeCard);
    panel.appendChild(scroll);
    makeScrollable(scroll);

    const footer = document.createElement("div");
    css(footer, {
      flexShrink: "0",
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "8px 12px 10px 12px",
      borderTop: `1px solid ${THEME.border}`,
      background: THEME.bg,
    });

    const claudeBtn = makeBrandBtn("Claude Code", t("docSaveClaude", "Save SKILL.md for Claude Code"), "claude", brandClaudeSvg, () =>
      saveDoc(docs.skill, "SKILL.md", claudeBtn)
    );
    const cursorBtn = makeBrandBtn("Cursor", t("docSaveCursor", "Save design-system.mdc for Cursor"), "cursor", brandCursorSvg, () =>
      saveDoc(docs.cursor, "design-system.mdc", cursorBtn)
    );
    const codexBtn = makeBrandBtn("Codex", t("docSaveCodex", "Save AGENTS.md for Codex"), "codex", brandCodexSvg, () =>
      saveDoc(docs.design, "AGENTS.md", codexBtn)
    );

    if (failed) {
      [claudeBtn, cursorBtn, codexBtn].forEach((b) => {
        b.disabled = true;
        b.style.opacity = "0.45";
        b.style.cursor = "default";
      });
    }

    footer.appendChild(claudeBtn);
    footer.appendChild(cursorBtn);
    footer.appendChild(codexBtn);
    panel.appendChild(footer);

    setTab("design");
    showInspectPanel();
  }

  NS.panels.renderDesignPanel = renderDesignPanel;
})();
