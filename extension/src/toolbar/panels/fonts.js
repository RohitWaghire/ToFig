/**
 * Fonts inspector panel: page typography family cards, specimen previews,
 * hover-hint onboarding banner, variant inspector with WCAG contrast rating,
 * and fonts.css / fonts.md / README.md ZIP export.
 */
(function initFontsPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS } = NS;
  const {
    css,
    makePanelCloseBtn,
    makeScrollable,
    flashCopiedIcon,
    flashCopiedText,
    showInspectLoading,
    showInspectPanel,
  } = NS.helpers;
  const {
    parseColor,
    colorToHex,
    scanPageFonts,
    contrastRatio,
    contrastRating,
    buildZip,
    buildFontsCss,
    buildFontsMd,
    buildFontsReadme,
    downloadZipBlob,
    gatherScan,
  } = NS.scanners;

  const WEIGHT_NAMES = {
    100: "Thin",
    200: "Extra Light",
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "Semi Bold",
    700: "Bold",
    800: "Extra Bold",
    900: "Black",
  };

  function makeHeaderBtn(buildSvg, title, onClick) {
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

  function buildDownloadIcon() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "rgba(255,255,255,0.85)");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    css(svg, { width: "14px", height: "14px", pointerEvents: "none" });
    [
      { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
      { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
      { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } },
    ].forEach((spec) => {
      const node = document.createElementNS(SVG_NS, spec.tag);
      Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
      svg.appendChild(node);
    });
    return svg;
  }

  function getPageBg() {
    try {
      const bodyBg = parseColor(getComputedStyle(document.body).backgroundColor);
      if (bodyBg && bodyBg.a > 0) return bodyBg;
      const htmlBg = parseColor(getComputedStyle(document.documentElement).backgroundColor);
      if (htmlBg && htmlBg.a > 0) return htmlBg;
    } catch (_) {}
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  function buildFontHintBanner(config, t) {
    if (window.__h2fHideFontHint || config.hideFontHint) return null;

    const card = document.createElement("div");
    css(card, {
      position: "relative",
      margin: "0 12px 10px 12px",
      padding: "14px",
      display: "flex",
      alignItems: "center",
      gap: "14px",
      background: "linear-gradient(135deg, rgba(158,49,252,0.20), rgba(158,49,252,0.05))",
      border: "1px solid rgba(158,49,252,0.45)",
      borderRadius: "10px",
      overflow: "visible",
      boxShadow: "0 0 0 3px rgba(158,49,252,0.08), 0 6px 18px rgba(158,49,252,0.14)",
    });

    const stage = document.createElement("div");
    css(stage, {
      position: "relative",
      width: "120px",
      height: "70px",
      flexShrink: "0",
      background: "rgba(255,255,255,0.05)",
      borderRadius: "8px",
      border: "1px solid rgba(255,255,255,0.09)",
      overflow: "hidden",
    });

    const sample = document.createElement("div");
    sample.textContent = t("fntSpecimen", "Heading");
    css(sample, {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "14px",
      textAlign: "center",
      fontSize: "21px",
      fontWeight: "700",
      whiteSpace: "nowrap",
      color: THEME.fg,
      fontFamily: THEME.font,
      letterSpacing: "0.2px",
      pointerEvents: "none",
    });
    stage.appendChild(sample);

    const tooltip = document.createElement("div");
    tooltip.textContent = "Inter · 21px";
    css(tooltip, {
      position: "absolute",
      left: "50%",
      top: "8px",
      transform: "translateX(-50%)",
      background: "#09090b",
      color: "#fff",
      fontSize: "10px",
      fontWeight: "600",
      fontFamily: THEME.font,
      padding: "3px 7px",
      borderRadius: "4px",
      whiteSpace: "nowrap",
      border: `1px solid ${THEME.border}`,
      boxShadow: THEME.shadowDrop,
      opacity: "0",
      pointerEvents: "none",
    });
    stage.appendChild(tooltip);

    const cursorSvg = document.createElementNS(SVG_NS, "svg");
    cursorSvg.setAttribute("viewBox", "0 0 24 24");
    css(cursorSvg, {
      position: "absolute",
      left: "50%",
      top: "38px",
      width: "17px",
      height: "17px",
      filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.6))",
      pointerEvents: "none",
    });
    const cursorPath = document.createElementNS(SVG_NS, "path");
    cursorPath.setAttribute("d", "M5 2.5 L5 19 L9.5 14.5 L12.5 21 L15 20 L12 13.5 L18.5 13.5 Z");
    cursorPath.setAttribute("fill", "#fff");
    cursorPath.setAttribute("stroke", "#000");
    cursorPath.setAttribute("stroke-width", "1");
    cursorPath.setAttribute("stroke-linejoin", "round");
    cursorSvg.appendChild(cursorPath);
    stage.appendChild(cursorSvg);

    try {
      cursorSvg.animate(
        [
          { transform: "translate(calc(-50% - 17.5px), 0px)" },
          { transform: "translate(calc(-50% + 18.5px), -4px)" },
          { transform: "translate(calc(-50% + 18.5px), -4px)" },
          { transform: "translate(calc(-50% - 17.5px), 0px)" },
        ],
        { duration: 2800, iterations: Infinity, easing: "ease-in-out" }
      );
      tooltip.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.34 },
          { opacity: 1, offset: 0.46 },
          { opacity: 1, offset: 0.82 },
          { opacity: 0, offset: 0.96 },
        ],
        { duration: 2800, iterations: Infinity }
      );
    } catch (_) {}

    const copyCol = document.createElement("div");
    css(copyCol, { flex: "1", minWidth: "0" });

    const headline = document.createElement("div");
    headline.textContent = t("fntHintTitle", "Hover any text on the page");
    css(headline, { color: THEME.fg, fontSize: "13px", fontWeight: "700", fontFamily: THEME.font, lineHeight: "1.4" });

    const sub = document.createElement("div");
    sub.textContent = t("fntHintSub", "to see its font, size, weight & color.");
    css(sub, { color: THEME.fgMuted, fontSize: "11px", fontFamily: THEME.font, lineHeight: "1.45", marginTop: "2px" });

    const dismiss = document.createElement("span");
    dismiss.textContent = t("fntDontShowAgain", "Don't show again");
    css(dismiss, {
      color: THEME.accent,
      fontSize: "11px",
      fontWeight: "600",
      fontFamily: THEME.font,
      cursor: "pointer",
      marginTop: "8px",
      display: "inline-block",
    });
    dismiss.addEventListener("mouseenter", () => { dismiss.style.textDecoration = "underline"; });
    dismiss.addEventListener("mouseleave", () => { dismiss.style.textDecoration = "none"; });
    dismiss.addEventListener("click", () => {
      window.__h2fHideFontHint = true;
      try {
        window.postMessage({ __h2f: "pref", key: "e2f_hide_font_hint", value: true }, "*");
      } catch (_) {}
      card.style.transition = "opacity .15s ease";
      card.style.opacity = "0";
      setTimeout(() => {
        if (card.parentNode) card.parentNode.removeChild(card);
      }, 160);
    });

    copyCol.appendChild(headline);
    copyCol.appendChild(sub);
    copyCol.appendChild(dismiss);
    card.appendChild(stage);
    card.appendChild(copyCol);
    return card;
  }

  function translateRole(role, t) {
    const hm = /^Heading ([1-6])$/.exec(role || "");
    if (hm) return t("roleHeading", "Heading {level}", { level: hm[1] });
    switch (role) {
      case "Text": return t("roleText", "Text");
      case "Paragraph": return t("roleParagraph", "Paragraph");
      case "Button": return t("roleButton", "Button");
      case "Link": return t("roleLink", "Link");
      case "Code": return t("roleCode", "Code");
      case "Label": return t("roleLabel", "Label");
      case "Input": return t("roleInput", "Input");
      case "List item": return t("roleListItem", "List item");
      case "Quote": return t("roleQuote", "Quote");
      case "Caption": return t("roleCaption", "Caption");
      case "Small text": return t("roleSmallText", "Small text");
      case "Strong": return t("roleStrong", "Strong");
      case "Emphasis": return t("roleEmphasis", "Emphasis");
      case "Body": return t("roleBody", "Body");
      default: return role || "";
    }
  }

  async function renderFontsPanel() {
    const { config, t, nFmt, numFmt, panel, toggleInspectMode } = NS.state;

    showInspectLoading();
    const token = {};
    renderFontsPanel._token = token;

    let fonts;
    try {
      fonts = await gatherScan("fonts");
    } catch (_) {
      fonts = scanPageFonts();
    }
    if (renderFontsPanel._token !== token || window.__h2fInspectMode !== "fonts" || !panel || !panel.isConnected) {
      return;
    }

    panel.replaceChildren();

    const header = document.createElement("div");
    css(header, { display: "flex", alignItems: "center", gap: "6px", minWidth: "0", padding: "10px 12px 8px 12px" });

    const title = document.createElement("div");
    title.textContent = t("fntTitle", "Fonts");
    css(title, { color: THEME.fg, fontSize: "12px", fontWeight: "600", flexShrink: "0" });

    const spacer = document.createElement("div");
    css(spacer, { flex: "1" });

    const dlBtn = makeHeaderBtn(buildDownloadIcon, t("fntDownloadTip", "Download fonts (.zip)"), () => {
      const host = location.hostname || "page";
      downloadZipBlob(
        buildZip([
          { name: "fonts.css", data: buildFontsCss(fonts) },
          { name: "fonts.md", data: buildFontsMd(fonts) },
          { name: "README.md", data: buildFontsReadme(fonts) },
        ]),
        `fonts-${host}.zip`
      );
    });

    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("fonts"));
    closeBtn.title = t("uiClose", "Close");
    closeBtn.setAttribute("aria-label", closeBtn.title);

    header.appendChild(title);
    header.appendChild(spacer);
    header.appendChild(dlBtn);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const hintBanner = buildFontHintBanner(config, t);
    if (hintBanner) panel.appendChild(hintBanner);

    const body = document.createElement("div");
    css(body, {
      flex: "1",
      minHeight: "0",
      overflow: "auto",
      padding: "8px 12px 12px 12px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
    });
    panel.appendChild(body);
    makeScrollable(body);

    const countEl = document.createElement("div");
    countEl.textContent = nFmt("fntFamilies", fonts.length, "{n} font families", { n: fonts.length });
    css(countEl, { color: THEME.fgMuted, fontSize: "11px", fontWeight: "500", padding: "2px 0 0", letterSpacing: "0.02em" });
    body.appendChild(countEl);

    if (fonts.length === 0) {
      const empty = document.createElement("div");
      empty.textContent = t("fntEmpty", "No text content found.");
      css(empty, { padding: "20px 12px", color: THEME.fgMuted, fontSize: "12px", textAlign: "center" });
      body.appendChild(empty);
      countEl.style.display = "none";
      showInspectPanel();
      return;
    }

    const pageBg = getPageBg();

    fonts.forEach((fam) => {
      const card = document.createElement("div");
      css(card, {
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${THEME.border}`,
        borderRadius: "8px",
        overflow: "hidden",
        flexShrink: "0",
      });

      const cardTop = document.createElement("div");
      css(cardTop, { padding: "10px 12px", cursor: "pointer" });

      const titleRow = document.createElement("div");
      css(titleRow, { display: "flex", alignItems: "center", gap: "8px", minWidth: "0" });

      const famName = document.createElement("div");
      famName.textContent = fam.family;
      css(famName, {
        flex: "1",
        minWidth: "0",
        fontFamily: fam.stack,
        color: THEME.fg,
        fontSize: "15px",
        fontWeight: "600",
        lineHeight: "1.2",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      });
      titleRow.appendChild(famName);

      if (fam.generic) {
        const genBadge = document.createElement("span");
        genBadge.textContent = fam.generic;
        css(genBadge, {
          flexShrink: "0",
          background: THEME.bgHover,
          color: THEME.fgMuted,
          fontSize: "10px",
          fontWeight: "500",
          padding: "2px 6px",
          borderRadius: "4px",
          fontFamily: THEME.font,
        });
        titleRow.appendChild(genBadge);
      }

      const kindBadge = document.createElement("span");
      kindBadge.textContent = fam.isWeb ? t("fntWeb", "Web") : t("fntSystem", "System");
      css(kindBadge, {
        flexShrink: "0",
        background: fam.isWeb ? THEME.accentBg : THEME.bgHover,
        color: fam.isWeb ? THEME.accent : THEME.fgMuted,
        fontSize: "9px",
        fontWeight: "700",
        padding: "2px 6px",
        borderRadius: "3px",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
      });
      titleRow.appendChild(kindBadge);
      cardTop.appendChild(titleRow);

      const meta = document.createElement("div");
      meta.textContent =
        nFmt("fntWeights", fam.weightsCount, "{n} weights", { n: fam.weightsCount }) +
        ", " +
        nFmt("fntTextStyles", fam.variants.length, "{n} text styles", { n: fam.variants.length });
      css(meta, { color: THEME.fgMuted, fontSize: "11px", marginTop: "4px", fontFamily: THEME.font });
      cardTop.appendChild(meta);

      const specimen = document.createElement("div");
      specimen.textContent = "AaBbCcDdEeFf";
      css(specimen, {
        fontFamily: fam.stack,
        color: THEME.fg,
        fontSize: "26px",
        lineHeight: "1.2",
        marginTop: "8px",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        opacity: "0.92",
      });
      cardTop.appendChild(specimen);

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      css(toggleBtn, {
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        background: "transparent",
        color: THEME.accent,
        border: "none",
        cursor: "pointer",
        padding: "8px 0 0 0",
        fontSize: "11px",
        fontWeight: "600",
        fontFamily: THEME.font,
      });

      const toggleLbl = document.createElement("span");
      toggleLbl.textContent = t("fntShowDetails", "Show details");

      const chevSvg = document.createElementNS(SVG_NS, "svg");
      chevSvg.setAttribute("viewBox", "0 0 24 24");
      chevSvg.setAttribute("fill", "none");
      chevSvg.setAttribute("stroke", "currentColor");
      chevSvg.setAttribute("stroke-width", "2.5");
      chevSvg.setAttribute("stroke-linecap", "round");
      chevSvg.setAttribute("stroke-linejoin", "round");
      css(chevSvg, { width: "12px", height: "12px", transition: "transform .2s ease" });
      const chevPath = document.createElementNS(SVG_NS, "path");
      chevPath.setAttribute("d", "m6 9 6 6 6-6");
      chevSvg.appendChild(chevPath);

      toggleBtn.appendChild(toggleLbl);
      toggleBtn.appendChild(chevSvg);
      cardTop.appendChild(toggleBtn);
      card.appendChild(cardTop);

      const variantsBox = document.createElement("div");
      css(variantsBox, { display: "none", borderTop: `1px solid ${THEME.border}` });

      fam.variants.forEach((v) => {
        const varWrap = document.createElement("div");
        css(varWrap, { borderBottom: `1px solid ${THEME.border}` });

        const varRow = document.createElement("div");
        css(varRow, {
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "8px 12px",
          cursor: "pointer",
          minWidth: "0",
          position: "relative",
          transition: "background .1s ease",
        });

        const aa = document.createElement("span");
        aa.textContent = "Aa";
        css(aa, {
          flexShrink: "0",
          fontFamily: fam.stack,
          fontSize: "20px",
          fontWeight: v.weight,
          fontStyle: v.style,
          color: THEME.fg,
          width: "34px",
          textAlign: "left",
          lineHeight: "1",
          display: "inline-block",
        });

        const varInfo = document.createElement("div");
        css(varInfo, { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" });

        const roleEl = document.createElement("div");
        roleEl.textContent = translateRole(v.role, t);
        css(roleEl, { color: THEME.fg, fontSize: "12px", fontWeight: "600" });

        const lineSuffix = v.line && v.line !== "normal" ? ` · ${t("fntLineLabel", "line")} ${v.line}` : "";
        const statsEl = document.createElement("div");
        statsEl.textContent =
          `${parseFloat(v.size)}px · ${v.weight}` +
          (v.style !== "normal" ? ` · ${v.style}` : "") +
          lineSuffix +
          " · " +
          nFmt("fntUses", v.count, "{n} uses", { n: v.count });
        css(statsEl, { color: THEME.fgMuted, fontSize: "10px", fontVariantNumeric: "tabular-nums", lineHeight: "1.4" });

        varInfo.appendChild(roleEl);
        varInfo.appendChild(statsEl);

        const rowActions = document.createElement("div");
        css(rowActions, {
          position: "absolute",
          top: "50%",
          right: "10px",
          transform: "translateY(-50%)",
          display: "flex",
          alignItems: "center",
          gap: "4px",
          opacity: "0",
          transition: "opacity .12s ease",
        });

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.textContent = t("tbCopy", "Copy");
        css(copyBtn, {
          background: "rgba(0,0,0,0.55)",
          color: "#fff",
          border: "none",
          borderRadius: "4px",
          padding: "4px 10px",
          fontSize: "11px",
          fontWeight: "600",
          fontFamily: THEME.font,
          cursor: "pointer",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        });

        const linePart = v.line && v.line !== "normal" ? ` / ${v.line}` : "";
        const cssSnippet = `font: ${v.style !== "normal" ? v.style + " " : ""}${v.weight} ${v.size}${linePart} "${fam.family}";`;

        function copyRow() {
          try {
            navigator.clipboard.writeText(cssSnippet);
            flashCopiedText(copyBtn);
          } catch (_) {}
        }

        copyBtn.addEventListener("click", (ev) => { ev.stopPropagation(); copyRow(); });

        const infoBtn = document.createElement("button");
        infoBtn.type = "button";
        infoBtn.title = t("fntDetailsTip", "Details");
        css(infoBtn, {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "24px",
          height: "24px",
          background: "rgba(0,0,0,0.55)",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          padding: "0",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        });
        const infoSvg = document.createElementNS(SVG_NS, "svg");
        infoSvg.setAttribute("viewBox", "0 0 24 24");
        infoSvg.setAttribute("fill", "none");
        infoSvg.setAttribute("stroke", "#fff");
        infoSvg.setAttribute("stroke-width", "2");
        infoSvg.setAttribute("stroke-linecap", "round");
        infoSvg.setAttribute("stroke-linejoin", "round");
        css(infoSvg, { width: "13px", height: "13px", pointerEvents: "none" });
        [
          { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
          { tag: "path", attrs: { d: "M12 16v-4" } },
          { tag: "path", attrs: { d: "M12 8h.01" } },
        ].forEach((spec) => {
          const node = document.createElementNS(SVG_NS, spec.tag);
          Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
          infoSvg.appendChild(node);
        });
        infoBtn.appendChild(infoSvg);
        rowActions.appendChild(copyBtn);
        rowActions.appendChild(infoBtn);

        const detailsDrawer = document.createElement("div");
        css(detailsDrawer, {
          display: "none",
          padding: "8px 12px 10px 12px",
          background: "rgba(255,255,255,0.02)",
          borderTop: `1px solid ${THEME.border}`,
        });

        varRow.addEventListener("mouseenter", () => {
          varRow.style.background = THEME.bgHover;
          rowActions.style.opacity = "1";
        });
        varRow.addEventListener("mouseleave", () => {
          varRow.style.background = "transparent";
          if (detailsDrawer.style.display === "none") rowActions.style.opacity = "0";
        });
        varRow.appendChild(aa);
        varRow.appendChild(varInfo);
        varRow.appendChild(rowActions);

        function detailRow(lbl, val, extraEl) {
          const r = document.createElement("div");
          css(r, { display: "flex", alignItems: "center", gap: "8px", padding: "4px 0", minWidth: "0" });
          const kEl = document.createElement("span");
          kEl.textContent = lbl;
          css(kEl, { color: THEME.fgMuted, fontSize: "11px", minWidth: "92px", maxWidth: "132px", flexShrink: "0" });
          const vEl = document.createElement("span");
          vEl.textContent = val;
          css(vEl, {
            flex: "1",
            minWidth: "0",
            color: THEME.fg,
            fontSize: "12px",
            fontVariantNumeric: "tabular-nums",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          });
          r.appendChild(kEl);
          r.appendChild(vEl);
          if (extraEl) r.appendChild(extraEl);
          return r;
        }

        const wInt = parseInt(v.weight, 10);
        detailsDrawer.appendChild(detailRow(t("fntRowFamily", "Font family"), fam.family));
        detailsDrawer.appendChild(detailRow(t("inspFontSize", "Font size"), `${parseFloat(v.size)} px`));
        detailsDrawer.appendChild(detailRow(t("inspLineHeight", "Line height"), v.line && v.line !== "normal" ? v.line : "normal"));
        detailsDrawer.appendChild(detailRow(t("fntRowWeight", "Weight"), `${v.weight} · ${WEIGHT_NAMES[wInt] || v.weight}`));
        detailsDrawer.appendChild(
          detailRow(t("fntRowLetterSpacing", "Letter spacing"), v.mainLetterSpacing && v.mainLetterSpacing !== "normal" ? v.mainLetterSpacing : "none")
        );

        const textColor = parseColor(v.mainColor) || { r: 0, g: 0, b: 0, a: 1 };
        const textHex = colorToHex(textColor).toUpperCase();
        const colorExtra = document.createElement("div");
        css(colorExtra, { display: "flex", alignItems: "center", gap: "6px", flexShrink: "0" });

        const swatch = document.createElement("span");
        css(swatch, {
          width: "14px",
          height: "14px",
          borderRadius: "3px",
          background: `rgba(${textColor.r},${textColor.g},${textColor.b},${textColor.a})`,
          border: "1px solid rgba(255,255,255,0.2)",
          display: "inline-block",
        });

        const miniCopyBtn = document.createElement("button");
        miniCopyBtn.type = "button";
        miniCopyBtn.title = `${t("tbCopy", "Copy")} ${textHex}`;
        css(miniCopyBtn, {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: "transparent",
          border: `1px solid ${THEME.border}`,
          borderRadius: "4px",
          width: "20px",
          height: "20px",
          cursor: "pointer",
          padding: "0",
          color: THEME.fgMuted,
        });
        const miniCopySvg = document.createElementNS(SVG_NS, "svg");
        miniCopySvg.setAttribute("viewBox", "0 0 24 24");
        miniCopySvg.setAttribute("fill", "none");
        miniCopySvg.setAttribute("stroke", "currentColor");
        miniCopySvg.setAttribute("stroke-width", "2");
        miniCopySvg.setAttribute("stroke-linecap", "round");
        miniCopySvg.setAttribute("stroke-linejoin", "round");
        css(miniCopySvg, { width: "11px", height: "11px" });
        [
          { tag: "rect", attrs: { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2" } },
          { tag: "path", attrs: { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" } },
        ].forEach((spec) => {
          const node = document.createElementNS(SVG_NS, spec.tag);
          Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
          miniCopySvg.appendChild(node);
        });
        miniCopyBtn.appendChild(miniCopySvg);
        miniCopyBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          try {
            navigator.clipboard.writeText(textHex);
            flashCopiedIcon(miniCopyBtn, "11px");
          } catch (_) {}
        });

        colorExtra.appendChild(swatch);
        colorExtra.appendChild(miniCopyBtn);
        detailsDrawer.appendChild(detailRow(t("fntRowTextColor", "Text color"), textHex, colorExtra));

        const ratio = contrastRatio(textColor, pageBg);
        const rating = contrastRating(ratio, v.size, v.weight);
        const badge = document.createElement("span");
        badge.textContent = rating.label;
        css(badge, {
          flexShrink: "0",
          background: rating.bg,
          color: rating.color,
          fontSize: "10px",
          fontWeight: "700",
          padding: "2px 8px",
          borderRadius: "10px",
          fontFamily: THEME.font,
        });

        const aaPreview = document.createElement("span");
        aaPreview.textContent = "Aa";
        css(aaPreview, {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "20px",
          height: "20px",
          borderRadius: "4px",
          background: `rgba(${pageBg.r},${pageBg.g},${pageBg.b},1)`,
          color: `rgb(${textColor.r},${textColor.g},${textColor.b})`,
          fontSize: "11px",
          fontWeight: "700",
          flexShrink: "0",
          border: `1px solid ${THEME.border}`,
        });

        const ratioEl = document.createElement("span");
        ratioEl.textContent = numFmt(ratio, 2);
        css(ratioEl, { color: THEME.fg, fontSize: "12px", fontVariantNumeric: "tabular-nums", flex: "1" });

        const contrastMid = document.createElement("div");
        css(contrastMid, { display: "flex", alignItems: "center", gap: "8px", flex: "1", minWidth: "0" });
        contrastMid.appendChild(aaPreview);
        contrastMid.appendChild(ratioEl);

        const contrastRow = document.createElement("div");
        css(contrastRow, { display: "flex", alignItems: "center", gap: "8px", padding: "4px 0", minWidth: "0" });
        const contrastLbl = document.createElement("span");
        contrastLbl.textContent = t("fntContrast", "Contrast");
        css(contrastLbl, { color: THEME.fgMuted, fontSize: "11px", minWidth: "92px", flexShrink: "0" });
        contrastRow.appendChild(contrastLbl);
        contrastRow.appendChild(contrastMid);
        contrastRow.appendChild(badge);
        detailsDrawer.appendChild(contrastRow);

        function toggleDrawer() {
          const open = detailsDrawer.style.display !== "none";
          detailsDrawer.style.display = open ? "none" : "block";
          if (!open) rowActions.style.opacity = "1";
        }
        varRow.addEventListener("click", () => {
          copyRow();
          toggleDrawer();
        });
        infoBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          toggleDrawer();
        });

        varWrap.appendChild(varRow);
        varWrap.appendChild(detailsDrawer);
        variantsBox.appendChild(varWrap);
      });

      if (variantsBox.lastChild) variantsBox.lastChild.style.borderBottom = "none";
      card.appendChild(variantsBox);

      cardTop.addEventListener("click", () => {
        const open = variantsBox.style.display !== "none";
        variantsBox.style.display = open ? "none" : "block";
        toggleLbl.textContent = open ? t("fntShowDetails", "Show details") : t("fntHideDetails", "Hide details");
        chevSvg.style.transform = open ? "" : "rotate(180deg)";
      });

      body.appendChild(card);
    });

    showInspectPanel();
  }

  NS.panels.renderFontsPanel = renderFontsPanel;
})();
