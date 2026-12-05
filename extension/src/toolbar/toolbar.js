/**
 * Main Phase-1 floating toolbar entry point (`window.__e2fShowPhase1Toolbar`):
 * mounts the hardened shadow DOM host, renders the viewport selector,
 * action buttons (Select Element / Export / Sign In), inspect mode icon bar,
 * expandable panel host, quota/plan status row, optional review nudge,
 * animated conic border, and 6-zone drag-to-snap positioning.
 */
(function initToolbarShell() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS, URLS, SHADOW_CSS } = NS;
  const {
    css,
    makeDivider,
    makeDeviceIcon,
    makeChevron,
    lucideSvg,
    buildCloseIconSvg,
    hideInspectPanel,
    hardenHost,
    registerOrbAngleProperty,
  } = NS.helpers;

  function setButtonLoading(primaryBtn, secondaryBtn, shadowRoot) {
    const w = primaryBtn.offsetWidth;
    primaryBtn.style.boxSizing = "border-box";
    primaryBtn.style.flexGrow = "0";
    primaryBtn.style.width = `${w}px`;
    primaryBtn.disabled = true;
    secondaryBtn.disabled = true;
    secondaryBtn.style.opacity = "0.4";
    secondaryBtn.style.pointerEvents = "none";
    primaryBtn.replaceChildren();
    primaryBtn.style.cursor = "default";
    primaryBtn.style.opacity = "1";

    const spinSvg = document.createElementNS(SVG_NS, "svg");
    spinSvg.setAttribute("viewBox", "0 0 16 16");
    spinSvg.style.cssText = "width:14px;height:14px;animation:h2fSpin 0.7s linear infinite;flex-shrink:0";
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "8");
    circle.setAttribute("cy", "8");
    circle.setAttribute("r", "6");
    circle.setAttribute("fill", "none");
    circle.setAttribute("stroke", "currentColor");
    circle.setAttribute("stroke-width", "2");
    circle.setAttribute("stroke-dasharray", "28");
    circle.setAttribute("stroke-dashoffset", "10");
    circle.setAttribute("stroke-linecap", "round");
    spinSvg.appendChild(circle);
    primaryBtn.appendChild(spinSvg);

    if (!shadowRoot.querySelector("#h2fSpinStyle")) {
      const style = document.createElement("style");
      style.id = "h2fSpinStyle";
      style.textContent = "@keyframes h2fSpin{to{transform:rotate(360deg)}}";
      shadowRoot.appendChild(style);
    }
  }

  function showPhase1Toolbar(rawConfig) {
    const t =
      window.__e2fT ||
      ((_k, fallback, vars) =>
        vars ? String(fallback).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : fallback);
    const nFmt =
      window.__e2fN ||
      ((_k, count, fallback, vars) => {
        const map = vars || { n: count };
        return String(fallback).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
      });
    const numFmt =
      window.__e2fNum ||
      ((num, decimals) => (decimals == null ? String(num) : Number(num).toFixed(decimals)));

    const config = rawConfig || {};
    const isSignedIn = !!config.token;
    const isBlocked = isSignedIn && config.plan === "free" && config.exportsLeft != null && config.exportsLeft <= 0;

    // Tear down any previously mounted toolbar or active inspection overlays
    ["__h2f_p1_host__", "__figma_capture_toolbar_host__", "__h2f_inspect_overlay_host__", "__h2f_eyedrop_overlay_host__"].forEach((id) => {
      const existing = document.getElementById(id);
      if (existing) existing.remove();
    });
    if (window.__h2fInspect && typeof window.__h2fInspect.stop === "function") {
      try { window.__h2fInspect.stop(); } catch (_) {}
    }
    if (window.__h2fEyedropper && typeof window.__h2fEyedropper.stop === "function") {
      try { window.__h2fEyedropper.stop(); } catch (_) {}
    }

    window.__h2fInspectMode = null;
    window.__h2fCaptureRequested = null;
    window.__h2fSelectElementRequested = null;
    window.__h2fLocaleRequested = null;

    // Host + Shadow Root setup
    const host = document.createElement("div");
    host.id = "__h2f_p1_host__";
    const shadow = host.attachShadow({ mode: "open" });
    const baseStyle = document.createElement("style");
    baseStyle.textContent = SHADOW_CSS;
    shadow.appendChild(baseStyle);
    registerOrbAngleProperty();

    const frame = document.createElement("div");
    css(frame, {
      position: "fixed",
      top: "16px",
      right: "16px",
      zIndex: "2147483647",
      background: "#09090b",
      borderRadius: "12px",
      padding: "3px",
      display: "flex",
      flexDirection: "column",
      userSelect: "none",
      boxShadow: THEME.shadowDrop,
      pointerEvents: "auto",
      animation: "h2fP1Pop .25s ease-out",
      fontFamily: THEME.font,
      lineHeight: "normal",
    });

    const borderWrap = document.createElement("div");
    css(borderWrap, { padding: "1px", borderRadius: "9px", position: "relative" });

    const minRowWidth = Math.max(336, 358, isSignedIn ? 392 : 358);
    const toolbarRow = document.createElement("div");
    css(toolbarRow, {
      display: "flex",
      alignItems: "center",
      height: "40px",
      padding: "0 10px",
      background: THEME.bg,
      borderRadius: "8px",
      boxShadow: THEME.shadowToolbar,
      fontSize: "12px",
      fontWeight: "500",
      color: THEME.fg,
      boxSizing: "border-box",
      whiteSpace: "nowrap",
      gap: "2px",
      minWidth: `min(${minRowWidth}px, calc(100vw - 32px))`,
      maxWidth: "calc(100vw - 32px)",
    });

    const inspectRow = document.createElement("div");
    css(inspectRow, {
      position: "absolute",
      left: "0",
      top: "calc(100% + 8px)",
      bottom: "auto",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      flexWrap: "nowrap",
      maxWidth: "calc(100vw - 32px)",
      padding: "0",
      pointerEvents: "auto",
    });

    const panel = document.createElement("div");
    css(panel, {
      alignSelf: "center",
      minWidth: "0",
      position: "relative",
      display: "flex",
      flexDirection: "column",
      background: THEME.bg,
      color: THEME.fg,
      borderRadius: "8px",
      boxSizing: "border-box",
      overflow: "hidden",
      maxHeight: "0px",
      opacity: "0",
      marginTop: "0px",
      fontFamily: THEME.font,
      fontSize: "12px",
      transition:
        "max-height .28s cubic-bezier(.22,.61,.36,1), min-height .28s cubic-bezier(.22,.61,.36,1), opacity .22s ease, margin-top .28s cubic-bezier(.22,.61,.36,1)",
    });

    // Update shared state for all panels and scanners
    const state = NS.state;
    state.config = config;
    state.t = t;
    state.nFmt = nFmt;
    state.numFmt = numFmt;
    state.isSignedIn = isSignedIn;
    state.isBlocked = isBlocked;
    state.host = host;
    state.shadow = shadow;
    state.toolbarRow = toolbarRow;
    state.panel = panel;
    state.inspectButtons = {};
    state.snapPos = window.__h2fSnapPos || "top-right";
    state.colorFormat = "hex";
    state.colorTab = "palette";
    state.imageTab = "all";
    state.closeLangDrop = null;

    // Drag handle (6 dots)
    const dragHandle = document.createElementNS(SVG_NS, "svg");
    dragHandle.setAttribute("viewBox", "0 0 7 11");
    css(dragHandle, {
      width: "7px",
      height: "11px",
      flexShrink: "0",
      cursor: "grab",
      opacity: "0.3",
      transition: "opacity 0.15s",
      alignSelf: "center",
      marginRight: "4px",
    });
    [
      [1, 1], [6, 1],
      [1, 5.5], [6, 5.5],
      [1, 10], [6, 10],
    ].forEach(([cx, cy]) => {
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", cx);
      dot.setAttribute("cy", cy);
      dot.setAttribute("r", "1.2");
      dot.setAttribute("fill", "rgba(255,255,255,0.9)");
      dragHandle.appendChild(dot);
    });
    dragHandle.addEventListener("mouseenter", () => { dragHandle.style.opacity = "0.8"; });
    dragHandle.addEventListener("mouseleave", () => { dragHandle.style.opacity = "0.3"; });
    toolbarRow.appendChild(dragHandle);

    if (window.__h2fLogoUrl) {
      const logoImg = document.createElement("img");
      logoImg.src = window.__h2fLogoUrl;
      css(logoImg, {
        width: "20px",
        height: "20px",
        flexShrink: "0",
        borderRadius: "4px",
        marginRight: "2px",
        display: "block",
        userSelect: "none",
        pointerEvents: "none",
      });
      toolbarRow.appendChild(logoImg);
    }
    toolbarRow.appendChild(makeDivider());

    // Viewport Preset Dropdown
    const VP_LABELS = {
      desktop: t("tbVpDesktop", "Desktop"),
      tablet: t("tbVpTablet", "Tablet"),
      mobile: t("tbVpMobile", "Mobile"),
      custom: t("tbVpCustom", "Custom"),
    };
    const VP_WIDTHS = { desktop: "1440px", tablet: "768px", mobile: "375px" };
    const VP_MAX = 3840;
    const VP_DEFAULT_CUSTOM = 1024;

    let vpMenu = null;
    let vpOutside = null;
    const vpChev = makeChevron();

    function closeVpDrop() {
      if (vpMenu) { vpMenu.remove(); vpMenu = null; }
      if (vpOutside) { document.removeEventListener("mousedown", vpOutside, true); vpOutside = null; }
      vpChev.style.transform = "";
    }
    state.closeVpDrop = closeVpDrop;

    const currentPreset = window.__h2fViewportPreset || "desktop";
    const vpBtn = document.createElement("button");
    vpBtn.type = "button";
    css(vpBtn, {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      height: THEME.btnSize,
      padding: "0 8px",
      border: "none",
      borderRadius: THEME.btnRadius,
      background: "transparent",
      color: THEME.fg,
      cursor: "pointer",
      fontSize: "12px",
      fontWeight: "500",
      transition: "background .1s",
      flexShrink: "0",
    });
    vpBtn.addEventListener("mouseenter", () => { vpBtn.style.background = THEME.bgHover; });
    vpBtn.addEventListener("mouseleave", () => { vpBtn.style.background = "transparent"; });

    let vpIconEl = makeDeviceIcon(currentPreset, 14);
    const vpLbl = document.createElement("span");
    vpLbl.textContent = VP_LABELS[currentPreset];
    vpBtn.appendChild(vpIconEl);
    vpBtn.appendChild(vpLbl);
    vpBtn.appendChild(vpChev);

    function updateVpTrigger(preset) {
      vpBtn.replaceChild(makeDeviceIcon(preset, 14), vpIconEl);
      vpIconEl = vpBtn.firstChild;
      vpLbl.textContent = VP_LABELS[preset];
    }

    function buildViewportRequest() {
      const preset = window.__h2fViewportPreset || "desktop";
      const req = { viewport: preset };
      if (preset === "custom") req.customWidth = window.__h2fCustomViewportWidth || VP_DEFAULT_CUSTOM;
      return req;
    }

    vpBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (vpMenu) {
        closeVpDrop();
        return;
      }
      vpChev.style.transform = "rotate(180deg)";
      vpMenu = document.createElement("div");
      css(vpMenu, {
        position: "fixed",
        background: THEME.bg,
        borderRadius: "6px",
        boxShadow: THEME.shadowDrop,
        overflow: "hidden",
        zIndex: "2147483647",
        minWidth: "160px",
        padding: "4px 0",
      });

      const dots = {};
      ["desktop", "tablet", "mobile", "custom"].forEach((preset) => {
        const itemWrap = document.createElement("div");
        const row = document.createElement("div");
        css(row, {
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "0 12px",
          height: "34px",
          cursor: "pointer",
          color: THEME.fg,
          fontSize: "12px",
          fontWeight: "500",
          boxSizing: "border-box",
        });
        row.addEventListener("mouseenter", () => { row.style.background = THEME.bgHover; });
        row.addEventListener("mouseleave", () => { row.style.background = "transparent"; });

        const dot = document.createElement("div");
        const active = (window.__h2fViewportPreset || "desktop") === preset;
        css(dot, {
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          flexShrink: "0",
          background: active ? THEME.accent : "transparent",
          border: active ? "none" : "1px solid rgba(255,255,255,0.2)",
        });
        dots[preset] = dot;

        const devIcon = makeDeviceIcon(preset, 13);
        devIcon.style.opacity = "0.7";
        const nameSpan = document.createElement("span");
        nameSpan.textContent = VP_LABELS[preset];
        nameSpan.style.flex = "1";
        const widthSpan = document.createElement("span");
        widthSpan.textContent =
          preset === "custom" ? `${window.__h2fCustomViewportWidth || VP_DEFAULT_CUSTOM}px` : VP_WIDTHS[preset];
        css(widthSpan, { color: THEME.fgMuted, fontSize: "11px", fontVariantNumeric: "tabular-nums" });

        row.appendChild(dot);
        row.appendChild(devIcon);
        row.appendChild(nameSpan);
        row.appendChild(widthSpan);
        itemWrap.appendChild(row);

        if (preset === "custom") {
          const input = document.createElement("input");
          input.type = "number";
          input.min = "200";
          input.max = String(VP_MAX);
          input.step = "1";
          input.placeholder = String(VP_DEFAULT_CUSTOM);
          if (window.__h2fCustomViewportWidth) input.value = window.__h2fCustomViewportWidth;
          css(input, {
            display: window.__h2fViewportPreset === "custom" ? "block" : "none",
            margin: "2px 12px 6px 12px",
            padding: "6px 8px",
            width: "calc(100% - 24px)",
            boxSizing: "border-box",
            background: THEME.bgHover,
            color: THEME.fg,
            border: `1px solid ${THEME.border}`,
            borderRadius: "4px",
            fontSize: "12px",
            fontFamily: THEME.font,
            outline: "none",
          });
          input.addEventListener("focus", () => { input.style.borderColor = THEME.accent; });
          input.addEventListener("blur", () => { input.style.borderColor = THEME.border; });
          input.addEventListener("click", (e) => e.stopPropagation());
          input.addEventListener("mousedown", (e) => e.stopPropagation());
          input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              let val = parseInt(input.value, 10);
              if (!Number.isFinite(val)) val = window.__h2fCustomViewportWidth || VP_DEFAULT_CUSTOM;
              if (val < 200) val = 200;
              if (val > VP_MAX) val = VP_MAX;
              window.__h2fCustomViewportWidth = val;
              input.value = val;
              widthSpan.textContent = `${val}px`;
              closeVpDrop();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              input.value = window.__h2fCustomViewportWidth || "";
              closeVpDrop();
            }
          });
          row.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!window.__h2fCustomViewportWidth) window.__h2fCustomViewportWidth = VP_DEFAULT_CUSTOM;
            window.__h2fViewportPreset = "custom";
            input.value = window.__h2fCustomViewportWidth;
            widthSpan.textContent = `${window.__h2fCustomViewportWidth}px`;
            Object.keys(dots).forEach((k) => {
              const d = dots[k];
              const isAct = k === "custom";
              d.style.background = isAct ? THEME.accent : "transparent";
              d.style.border = isAct ? "none" : "1px solid rgba(255,255,255,0.2)";
            });
            updateVpTrigger("custom");
            input.style.display = "block";
            input.focus();
            input.select();
          });
          itemWrap.appendChild(input);
        } else {
          row.addEventListener("click", (e) => {
            e.stopPropagation();
            window.__h2fViewportPreset = preset === "desktop" ? null : preset;
            updateVpTrigger(preset);
            closeVpDrop();
          });
        }
        vpMenu.appendChild(itemWrap);
      });

      const triggerRect = vpBtn.getBoundingClientRect();
      const atBottom = state.snapPos.startsWith("bottom");
      css(
        vpMenu,
        atBottom
          ? { top: "auto", bottom: `${window.innerHeight - triggerRect.top + 6}px`, left: `${triggerRect.left}px` }
          : { bottom: "auto", top: `${triggerRect.bottom + 6}px`, left: `${triggerRect.left}px` }
      );
      shadow.appendChild(vpMenu);

      vpOutside = (mev) => {
        const path = (mev.composedPath && mev.composedPath()) || [];
        if (vpMenu && path.includes(vpMenu)) return;
        closeVpDrop();
      };
      setTimeout(() => {
        if (vpOutside) document.addEventListener("mousedown", vpOutside, true);
      }, 0);
    });
    toolbarRow.appendChild(vpBtn);

    // Primary Capture Buttons (or Sign-In CTA)
    if (isSignedIn) {
      const selBtn = document.createElement("button");
      const expBtn = document.createElement("button");

      selBtn.id = "__h2f_sel_btn__";
      selBtn.type = "button";
      selBtn.textContent = t("tbSelectElementBtn", "Select Element");
      css(selBtn, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: THEME.btnSize,
        padding: "0 10px",
        border: "none",
        borderRadius: THEME.btnRadius,
        background: THEME.bgHover,
        color: THEME.fg,
        cursor: "pointer",
        fontSize: "12px",
        fontWeight: "500",
        transition: "background .1s",
        flexShrink: "0",
        flexGrow: "1",
      });
      selBtn.addEventListener("mouseenter", () => { selBtn.style.background = "rgba(255,255,255,0.16)"; });
      selBtn.addEventListener("mouseleave", () => { selBtn.style.background = THEME.bgHover; });
      selBtn.addEventListener("click", () => {
        closeVpDrop();
        window.__h2fSelectElementRequested = buildViewportRequest();
        setButtonLoading(selBtn, expBtn, shadow);
      });
      toolbarRow.appendChild(selBtn);

      const expGradient = "linear-gradient(100deg,#F0127C 0%,#9E31FC 50%,#2E7BFC 100%)";
      const expGradientHot = "linear-gradient(100deg,#FF3D96 0%,#B44FFF 50%,#5792FF 100%)";
      expBtn.id = "__h2f_export_btn__";
      expBtn.type = "button";
      expBtn.textContent = isBlocked ? t("tbUpgradeBtn", "Upgrade") : t("tbExportBtn", "Export");
      css(expBtn, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: THEME.btnSize,
        padding: "0 12px",
        border: "none",
        borderRadius: THEME.btnRadius,
        background: isBlocked ? "#FF9500" : expGradient,
        color: "#fff",
        cursor: "pointer",
        fontSize: "12px",
        fontWeight: "600",
        transition: "background .1s",
        flexShrink: "0",
        flexGrow: "1",
      });
      expBtn.addEventListener("mouseenter", () => { expBtn.style.background = isBlocked ? "#e6850e" : expGradientHot; });
      expBtn.addEventListener("mouseleave", () => { expBtn.style.background = isBlocked ? "#FF9500" : expGradient; });
      expBtn.addEventListener("click", () => {
        if (isBlocked) {
          window.open(URLS.PRICING, "_blank");
        } else {
          closeVpDrop();
          window.__h2fCaptureRequested = buildViewportRequest();
          setButtonLoading(expBtn, selBtn, shadow);
        }
      });
      toolbarRow.appendChild(expBtn);
    } else {
      const signInBtn = document.createElement("button");
      signInBtn.type = "button";
      signInBtn.textContent = t("tbSignInBtn", "Sign In to Export");
      css(signInBtn, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: THEME.btnSize,
        padding: "0 14px",
        border: "1px solid rgba(158,49,252,0.35)",
        borderRadius: THEME.btnRadius,
        background: THEME.accentBg,
        color: THEME.accent,
        cursor: "pointer",
        fontSize: "12px",
        fontWeight: "600",
        transition: "background .1s",
        flexShrink: "0",
        flexGrow: "1",
      });
      signInBtn.addEventListener("mouseenter", () => { signInBtn.style.background = THEME.accentHover; });
      signInBtn.addEventListener("mouseleave", () => { signInBtn.style.background = THEME.accentBg; });
      signInBtn.addEventListener("click", () => {
        closeVpDrop();
        window.open(URLS.LOGIN, "_blank");
      });
      toolbarRow.appendChild(signInBtn);
    }

    // Close button on top row
    const rightGroup = document.createElement("div");
    css(rightGroup, { display: "flex", alignItems: "center", gap: "2px", marginLeft: "auto", flexShrink: "0" });
    rightGroup.appendChild(makeDivider());

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    css(closeBtn, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "26px",
      height: "26px",
      border: "none",
      borderRadius: THEME.btnRadius,
      background: "transparent",
      cursor: "pointer",
      flexShrink: "0",
      padding: "0",
    });
    closeBtn.appendChild(buildCloseIconSvg());
    closeBtn.addEventListener("mouseenter", () => { closeBtn.style.background = THEME.bgHover; });
    closeBtn.addEventListener("mouseleave", () => { closeBtn.style.background = "transparent"; });
    closeBtn.addEventListener("click", () => {
      closeVpDrop();
      if (window.__h2fInspect && typeof window.__h2fInspect.stop === "function") {
        try { window.__h2fInspect.stop(); } catch (_) {}
      }
      if (window.__h2fEyedropper && typeof window.__h2fEyedropper.stop === "function") {
        try { window.__h2fEyedropper.stop(); } catch (_) {}
      }
      window.__h2fInspectMode = null;
      host.remove();
    });
    rightGroup.appendChild(closeBtn);
    toolbarRow.appendChild(rightGroup);

    // Inspect Mode Bar & Panel Routing
    function highlightInspectMode(mode) {
      Object.keys(state.inspectButtons).forEach((k) => {
        const btn = state.inspectButtons[k];
        btn.dataset.active = k === mode ? "1" : "";
        btn.__repaint();
      });
    }
    state.highlightInspectMode = highlightInspectMode;

    function toggleInspectMode(mode) {
      closeVpDrop();
      if (state.closeLangDrop) state.closeLangDrop();

      if (mode === "eyedrop") {
        try {
          if (window.__h2fEyedropper) window.__h2fEyedropper.start();
        } catch (_) {}
        return;
      }

      const next = window.__h2fInspectMode === mode ? null : mode;
      window.__h2fInspectMode = next;
      highlightInspectMode(next);

      if (window.__h2fInspect) {
        try {
          if (next) window.__h2fInspect.setMode(next);
          else window.__h2fInspect.stop();
          if (window.__h2fInspect.broadcastMode) window.__h2fInspect.broadcastMode(next);
        } catch (_) {}
      }

      try {
        if (next === "design") NS.panels.renderDesignPanel();
        else if (next === "colors") NS.panels.renderColorsPanel();
        else if (next === "fonts") NS.panels.renderFontsPanel();
        else if (next === "images") NS.panels.renderImagesPanel();
        else if (next === "overview") NS.panels.renderOverviewPanel();
        else if (next === "settings") NS.panels.renderSettingsPanel();
        else if (next === "cursor") {
          const selected = window.__h2fInspect && window.__h2fInspect.getSelected ? window.__h2fInspect.getSelected() : null;
          if (selected) NS.panels.renderCssPanel(selected);
          else hideInspectPanel();
        } else {
          hideInspectPanel();
        }
      } catch (err) {
        try { console.error("[Export to Figma] panel render failed", err); } catch (_) {}
        window.__h2fInspectMode = null;
        try { highlightInspectMode(null); } catch (_) {}
        try { hideInspectPanel(); } catch (_) {}
      }
    }
    state.toggleInspectMode = toggleInspectMode;

    // Floating Tooltip for Inspect Icons
    const iconTip = document.createElement("div");
    css(iconTip, {
      position: "fixed",
      left: "0",
      top: "0",
      zIndex: "2147483647",
      background: "#09090b",
      color: THEME.fg,
      border: `1px solid ${THEME.border}`,
      borderRadius: "6px",
      padding: "4px 8px",
      fontSize: "11px",
      fontWeight: "500",
      fontFamily: THEME.font,
      whiteSpace: "nowrap",
      pointerEvents: "none",
      boxShadow: THEME.shadowDrop,
      maxWidth: "min(220px, calc(100vw - 16px))",
      overflow: "hidden",
      textOverflow: "ellipsis",
      opacity: "0",
      transform: "translateY(-4px) scale(0.95)",
      transformOrigin: "top center",
      transition: "opacity .12s ease, transform .12s ease",
    });
    shadow.appendChild(iconTip);

    let tipTransform = "translateY(0)";
    function hideIconTip() {
      iconTip.style.opacity = "0";
      iconTip.style.transform = `${tipTransform} scale(0.95)`;
    }

    function mkInspectIcon(mode, label, svgEl) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", label);
      svgEl.style.cssText = "width:16px;height:16px;flex-shrink:0;display:block";
      css(btn, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "36px",
        height: "36px",
        padding: "0",
        border: "none",
        borderRadius: "50%",
        background: THEME.bg,
        color: THEME.fg,
        cursor: "pointer",
        boxShadow: THEME.shadowToolbar,
        transition: "background .1s, color .1s",
        flexShrink: "0",
      });
      btn.appendChild(svgEl);

      let hovered = false;
      function repaint() {
        if (btn.dataset.active) {
          btn.style.background = hovered
            ? `linear-gradient(${THEME.accentHover},${THEME.accentHover}),${THEME.bg}`
            : `linear-gradient(${THEME.accentBg},${THEME.accentBg}),${THEME.bg}`;
          btn.style.color = THEME.accent;
        } else {
          btn.style.background = hovered
            ? `linear-gradient(${THEME.bgHover},${THEME.bgHover}),${THEME.bg}`
            : THEME.bg;
          btn.style.color = THEME.fg;
        }
      }

      btn.addEventListener("mouseenter", () => {
        hovered = true;
        repaint();
        iconTip.textContent = label;
        const r = btn.getBoundingClientRect();
        const w = iconTip.offsetWidth;
        const centerX = r.left + r.width / 2;
        iconTip.style.left = `${Math.max(8, Math.min(centerX - w / 2, window.innerWidth - w - 8))}px`;
        if (state.snapPos.startsWith("bottom")) {
          iconTip.style.top = `${r.top - 8}px`;
          iconTip.style.transformOrigin = "bottom center";
          tipTransform = "translateY(-100%)";
        } else {
          iconTip.style.top = `${r.bottom + 8}px`;
          iconTip.style.transformOrigin = "top center";
          tipTransform = "translateY(0)";
        }
        iconTip.style.opacity = "1";
        iconTip.style.transform = `${tipTransform} scale(1)`;
      });
      btn.addEventListener("mouseleave", () => {
        hovered = false;
        repaint();
        hideIconTip();
      });
      btn.addEventListener("click", () => {
        hideIconTip();
        toggleInspectMode(mode);
      });
      btn.__repaint = repaint;
      state.inspectButtons[mode] = btn;
      return btn;
    }

    const btnOverview = mkInspectIcon(
      "overview",
      t("inspOverview", "Overview"),
      lucideSvg([[{ cx: "12", cy: "12", r: "10" }, "circle"], [{ d: "M12 16v-4" }], [{ d: "M12 8h.01" }]])
    );
    const btnDesign = mkInspectIcon(
      "design",
      t("inspDesignMd", "design.md"),
      lucideSvg([
        [{ d: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" }],
        [{ d: "M20 3v4" }], [{ d: "M22 5h-4" }], [{ d: "M4 17v2" }], [{ d: "M5 18H3" }],
      ])
    );
    const btnCursor = mkInspectIcon(
      "cursor",
      t("inspElement", "Inspect element"),
      lucideSvg([
        [{ d: "M5 3a2 2 0 0 0-2 2" }], [{ d: "M19 3a2 2 0 0 1 2 2" }], [{ d: "M5 21a2 2 0 0 1-2-2" }],
        [{ d: "M9 3h1" }], [{ d: "M9 21h2" }], [{ d: "M14 3h1" }],
        [{ d: "M3 9v1" }], [{ d: "M21 9v2" }], [{ d: "M3 14v1" }],
        [{ d: "m13 12 4 10 2-6 6-2Z" }],
      ])
    );
    const btnFonts = mkInspectIcon(
      "fonts",
      t("inspFonts", "Fonts"),
      lucideSvg([[{ d: "M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" }], [{ d: "M12 4v16" }], [{ d: "M9 20h6" }]])
    );
    const btnColors = mkInspectIcon(
      "colors",
      t("inspColors", "Colors"),
      lucideSvg([
        [{ cx: "13.5", cy: "6.5", r: ".5", fill: "currentColor", stroke: "currentColor" }, "circle"],
        [{ cx: "17.5", cy: "10.5", r: ".5", fill: "currentColor", stroke: "currentColor" }, "circle"],
        [{ cx: "8.5", cy: "7.5", r: ".5", fill: "currentColor", stroke: "currentColor" }, "circle"],
        [{ cx: "6.5", cy: "12.5", r: ".5", fill: "currentColor", stroke: "currentColor" }, "circle"],
        [{ d: "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-5.52-4.48-9-10-9z" }],
      ])
    );
    const btnImages = mkInspectIcon(
      "images",
      t("inspImages", "Images"),
      lucideSvg([
        [{ x: "3", y: "3", width: "18", height: "18", rx: "2", ry: "2" }, "rect"],
        [{ cx: "8.5", cy: "8.5", r: "1.5" }, "circle"],
        [{ d: "M21 15l-5-5L5 21" }],
      ])
    );
    const btnEyedrop = mkInspectIcon(
      "eyedrop",
      t("inspPickColor", "Pick color"),
      lucideSvg([
        [{ d: "m2 22 1-1h3l9-9" }],
        [{ d: "M3 21v-3l9-9" }],
        [{ d: "m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" }],
      ])
    );
    btnEyedrop.id = "__h2f_eyedrop_btn__";

    const btnSettings = mkInspectIcon(
      "settings",
      t("setTitle", "Settings"),
      lucideSvg([
        [{ d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" }],
        [{ cx: "12", cy: "12", r: "3" }, "circle"],
      ])
    );

    [btnOverview, btnCursor, btnFonts, btnColors, btnImages, btnDesign, btnEyedrop, btnSettings].forEach((b) =>
      inspectRow.appendChild(b)
    );

    // Selection Listeners from inspect.js
    function onInspectSelect() {
      if (window.__h2fInspectMode === "cursor") {
        const selected = window.__h2fInspect && window.__h2fInspect.getSelected ? window.__h2fInspect.getSelected() : null;
        if (selected) NS.panels.renderCssPanel(selected);
        else hideInspectPanel();
      }
    }

    function onInspectXSelect(ev) {
      if (window.__h2fInspectMode === "cursor") {
        const snap = ev && ev.detail && ev.detail.snap;
        if (snap) NS.panels.renderCssPanel(snap);
        else hideInspectPanel();
      }
    }

    window.addEventListener("h2f-inspect-select", onInspectSelect, true);
    window.addEventListener("h2f-inspect-xselect", onInspectXSelect, true);
    highlightInspectMode(window.__h2fInspectMode || null);

    borderWrap.appendChild(toolbarRow);
    frame.appendChild(borderWrap);

    // Bottom Account / Quota Status Row
    const bottomRow = document.createElement("div");
    bottomRow.id = "__h2f_bottom_row__";
    css(bottomRow, { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 9px 4px 9px", gap: "16px" });

    const leftStatus = document.createElement("div");
    css(leftStatus, { display: "flex", alignItems: "center", gap: "8px", minWidth: "0" });

    const countText = document.createElement("span");
    countText.id = "__h2f_count_text__";
    countText.textContent = isSignedIn
      ? isBlocked
        ? t("tbFreeLimitReached", "Free limit reached")
        : config.plan === "premium"
        ? t("authUnlimitedExports", "Unlimited Exports")
        : config.plan === null || config.exportsLeft === null
        ? "…"
        : nFmt("authExportsLeft", config.exportsLeft, "{n} Exports Left", { n: config.exportsLeft })
      : t("tbSignInToSync", "Sign in to sync");
    css(countText, { color: "#ffffff", fontSize: "12px", fontWeight: "600" });

    const resetText = document.createElement("span");
    resetText.id = "__h2f_reset_text__";
    resetText.textContent = isSignedIn
      ? isBlocked
        ? t("tbUpgradeForUnlimited", "Upgrade for unlimited exports.")
        : config.email
      : t("tbFreeMonthlyExports", "Free 10 monthly exports");
    css(resetText, {
      color: "rgba(255,255,255,0.5)",
      fontSize: "12px",
      fontWeight: "400",
      minWidth: "0",
      maxWidth: "260px",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    });

    let actionChip = document.createElement("div");
    actionChip.id = "__h2f_upgrade_btn__";
    if (isBlocked) {
      actionChip.style.display = "none";
    } else if (isSignedIn && config.plan === "premium") {
      actionChip.textContent = config.localMode ? t("authLocal", "Local") : t("authPro", "Pro");
      css(actionChip, {
        background: "rgba(13,200,100,0.15)",
        color: "#0dc864",
        border: "1px solid rgba(13,200,100,0.3)",
        borderRadius: "20px",
        padding: "2px 8px",
        fontSize: "11px",
        fontWeight: "600",
        cursor: "default",
      });
    } else {
      actionChip.textContent = isSignedIn ? t("tbUpgradeBtn", "Upgrade") : t("authSignInLink", "Sign in");
      css(actionChip, { color: "#FFD700", fontSize: "12px", fontWeight: "500", cursor: "pointer" });
      actionChip.addEventListener("click", () => window.open(isSignedIn ? URLS.PRICING : URLS.LOGIN, "_blank"));
    }

    leftStatus.appendChild(countText);
    leftStatus.appendChild(resetText);
    bottomRow.appendChild(leftStatus);
    bottomRow.appendChild(actionChip);
    frame.appendChild(bottomRow);

    if (config.showReviewNudge) {
      setTimeout(() => {
        if (!host.isConnected) return;
        countText.replaceChildren();
        const star = document.createElement("span");
        star.style.color = "#FFD700";
        star.textContent = "★";
        countText.appendChild(star);
        countText.appendChild(document.createTextNode("\u00a0" + t("tbNudgeSavedTime", "Saved you time?")));
        countText.style.color = "rgba(255,255,255,0.9)";
        resetText.textContent = t("tbNudgeReviewHelps", "A quick review helps");
        resetText.style.color = "rgba(255,255,255,0.5)";

        const reviewBtn = actionChip.cloneNode(false);
        reviewBtn.id = "__h2f_upgrade_btn__";
        reviewBtn.dataset.e2fState = "review";
        reviewBtn.textContent = t("tbNudgeReviewBtn", "Review");
        Object.assign(reviewBtn.style, {
          color: "#FFD700",
          fontSize: "12px",
          fontWeight: "500",
          cursor: "pointer",
          background: "none",
          border: "none",
          padding: "0",
          lineHeight: "1.5",
        });
        reviewBtn.addEventListener("click", () => window.open(URLS.REVIEW, "_blank"));
        actionChip.parentNode.replaceChild(reviewBtn, actionChip);
        actionChip = reviewBtn;
      }, 600);
    }

    if (config.reopenPanel) {
      const targetPanel = config.reopenPanel;
      setTimeout(() => {
        if (!host.isConnected) return;
        try { toggleInspectMode(targetPanel); } catch (_) {}
      }, 0);
    }

    if (config.autoSelect) {
      setTimeout(() => {
        if (!host.isConnected) return;
        const btn = shadow.getElementById("__h2f_sel_btn__");
        if (btn) btn.click();
      }, 0);
    }

    function onToolbarKeyDown(ev) {
      if (ev.key === "Escape" && window.__h2fInspectMode) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleInspectMode(window.__h2fInspectMode);
      }
    }

    frame.appendChild(inspectRow);
    frame.appendChild(panel);
    shadow.appendChild(frame);
    document.documentElement.appendChild(host);
    hardenHost(host);

    document.addEventListener("keydown", onToolbarKeyDown, true);
    const disconnectObs = new MutationObserver(() => {
      if (!host.isConnected) {
        document.removeEventListener("keydown", onToolbarKeyDown, true);
        window.removeEventListener("h2f-inspect-select", onInspectSelect, true);
        window.removeEventListener("h2f-inspect-xselect", onInspectXSelect, true);
        try { if (host.__e2fGuardObs) host.__e2fGuardObs.disconnect(); } catch (_) {}
        disconnectObs.disconnect();
      }
    });
    disconnectObs.observe(document.documentElement, { childList: true });

    // Subtle rotating specular border highlight
    let borderDeg = 0;
    (function animBorder() {
      if (!host.isConnected) return;
      borderDeg = (borderDeg + 1.5) % 360;
      borderWrap.style.background = `conic-gradient(from ${borderDeg}deg,rgba(255,255,255,0) 0%,rgba(255,255,255,0.06) 10%,rgba(255,255,255,0.32) 20%,rgba(255,255,255,0.06) 30%,rgba(255,255,255,0) 40%)`;
      requestAnimationFrame(animBorder);
    })();

    // 6-Zone Drag-to-Snap Positioning
    function applySnap(snap, animate) {
      state.snapPos = snap;
      window.__h2fSnapPos = snap;
      if (animate) {
        frame.style.transition = "left 0.18s ease, right 0.18s ease, top 0.18s ease, bottom 0.18s ease";
      }
      const horiz = snap.split("-")[1];
      if (snap.startsWith("bottom")) {
        frame.style.top = "auto";
        frame.style.bottom = "16px";
        inspectRow.style.top = "auto";
        inspectRow.style.bottom = "calc(100% + 8px)";
      } else {
        frame.style.bottom = "auto";
        frame.style.top = "16px";
        inspectRow.style.bottom = "auto";
        inspectRow.style.top = "calc(100% + 8px)";
      }

      if (horiz === "left") {
        frame.style.right = "auto";
        frame.style.left = "16px";
        frame.style.transform = "";
        inspectRow.style.left = "0";
        inspectRow.style.right = "auto";
        inspectRow.style.justifyContent = "flex-start";
      } else if (horiz === "right") {
        frame.style.left = "auto";
        frame.style.right = "16px";
        frame.style.transform = "";
        inspectRow.style.left = "auto";
        inspectRow.style.right = "0";
        inspectRow.style.justifyContent = "flex-end";
      } else {
        frame.style.right = "auto";
        frame.style.left = "50%";
        frame.style.transform = "translateX(-50%)";
        inspectRow.style.left = "0";
        inspectRow.style.right = "0";
        inspectRow.style.justifyContent = "center";
      }

      if (animate) {
        setTimeout(() => { frame.style.transition = ""; }, 220);
      }
    }
    applySnap(state.snapPos, false);

    let dragging = false;
    let dragOffX = 0;
    let dragOffY = 0;
    dragHandle.addEventListener("mousedown", (ev) => {
      dragging = true;
      const r = frame.getBoundingClientRect();
      dragOffX = ev.clientX - r.left;
      dragOffY = ev.clientY - r.top;
      dragHandle.style.cursor = "grabbing";
      frame.style.transition = "none";
      frame.style.transform = "";
      frame.style.right = "auto";
      frame.style.bottom = "auto";
      frame.style.left = `${r.left}px`;
      frame.style.top = `${r.top}px`;
      ev.preventDefault();
    });
    document.addEventListener(
      "mousemove",
      (ev) => {
        if (dragging) {
          frame.style.left = `${ev.clientX - dragOffX}px`;
          frame.style.top = `${ev.clientY - dragOffY}px`;
        }
      },
      true
    );
    document.addEventListener(
      "mouseup",
      () => {
        if (!dragging) return;
        dragging = false;
        dragHandle.style.cursor = "grab";
        const r = frame.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const vw = window.innerWidth;
        const vZone = cy < window.innerHeight / 2 ? "top" : "bottom";
        const hZone = cx < vw / 3 ? "left" : cx < (2 * vw) / 3 ? "center" : "right";
        applySnap(`${vZone}-${hZone}`, true);
      },
      true
    );
  }

  window.__e2fShowPhase1Toolbar = showPhase1Toolbar;
})();
