/**
 * Element CSS Inspector panel renderer: displays interactive box model rings
 * (Margin / Border / Padding / Content), layout & typography rows, background
 * color/image, WCAG 2.0 contrast ratio rating, and copyable non-default CSS block.
 */
(function initCssPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, CSS_PROPS } = NS;
  const {
    css,
    makePanelCloseBtn,
    makeScrollable,
    makeSection,
    makeRow,
    describeEl,
    rgbToHex,
    flashCopiedText,
    hideInspectPanel,
    showInspectPanel,
  } = NS.helpers;
  const { parseColor, hasDirectText, contrastRatio, contrastRating, hatch } = NS.scanners;

  const DEFAULT_VALUES = {
    display: "block",
    position: "static",
    top: "auto",
    right: "auto",
    bottom: "auto",
    left: "auto",
    "z-index": "auto",
    "min-width": "0px",
    "max-width": "none",
    "min-height": "0px",
    "max-height": "none",
    margin: "0px",
    padding: "0px",
    border: "0px none rgb(0, 0, 0)",
    "border-radius": "0px",
    "background-color": "rgba(0, 0, 0, 0)",
    "background-image": "none",
    opacity: "1",
    "box-shadow": "none",
    overflow: "visible",
    "letter-spacing": "normal",
    "text-align": "start",
    flex: "0 1 auto",
    "flex-direction": "row",
    "justify-content": "normal",
    "align-items": "normal",
    gap: "normal",
    "grid-template-columns": "none",
    "grid-template-rows": "none",
    transform: "none",
    transition: "all 0s ease 0s",
  };

  function makeBoxModel(cs, rect) {
    const num = (v) => parseFloat(v) || 0;
    const mt = num(cs.marginTop), mr = num(cs.marginRight), mb = num(cs.marginBottom), ml = num(cs.marginLeft);
    const bt = num(cs.borderTopWidth), br = num(cs.borderRightWidth), bb = num(cs.borderBottomWidth), bl = num(cs.borderLeftWidth);
    const pt = num(cs.paddingTop), pr = num(cs.paddingRight), pb = num(cs.paddingBottom), pl = num(cs.paddingLeft);
    const contentW = Math.max(0, rect.width - bl - br - pl - pr);
    const contentH = Math.max(0, rect.height - bt - bb - pt - pb);

    const fmtDim = (v) => String(Math.round(1000 * v) / 1000);
    const fmtSide = (v) => (v ? fmtDim(v) : "-");

    function addSide(parent, side, valText) {
      const label = document.createElement("div");
      label.textContent = valText;
      const styles = {
        position: "absolute",
        fontSize: "10px",
        color: THEME.fg,
        lineHeight: "1",
        fontVariantNumeric: "tabular-nums",
        pointerEvents: "none",
      };
      if (side === "top") { styles.top = "4px"; styles.left = "50%"; styles.transform = "translateX(-50%)"; }
      else if (side === "bottom") { styles.bottom = "4px"; styles.left = "50%"; styles.transform = "translateX(-50%)"; }
      else if (side === "left") { styles.left = "5px"; styles.top = "50%"; styles.transform = "translateY(-50%)"; }
      else if (side === "right") { styles.right = "5px"; styles.top = "50%"; styles.transform = "translateY(-50%)"; }
      css(label, styles);
      parent.appendChild(label);
    }

    function ring(label, bgPattern, tVal, rVal, bVal, lVal) {
      const box = document.createElement("div");
      css(box, {
        position: "relative",
        background: `${bgPattern}, ${THEME.bg}`,
        border: `1px solid ${THEME.border}`,
        borderRadius: "6px",
        padding: "18px 30px",
      });
      const caption = document.createElement("div");
      caption.textContent = label;
      css(caption, {
        position: "absolute",
        top: "3px",
        left: "6px",
        fontSize: "9px",
        fontStyle: "italic",
        color: THEME.fgMuted,
        letterSpacing: "0.04em",
        pointerEvents: "none",
      });
      box.appendChild(caption);
      addSide(box, "top", fmtSide(tVal));
      addSide(box, "right", fmtSide(rVal));
      addSide(box, "bottom", fmtSide(bVal));
      addSide(box, "left", fmtSide(lVal));
      return box;
    }

    const core = document.createElement("div");
    core.textContent = `${fmtDim(contentW)} × ${fmtDim(contentH)}`;
    css(core, {
      textAlign: "center",
      padding: "10px 8px",
      background: `linear-gradient(rgba(255,255,255,0.07),rgba(255,255,255,0.07)), ${THEME.bg}`,
      border: `1px dashed ${THEME.accent}`,
      borderRadius: "4px",
      color: THEME.fg,
      fontSize: "11px",
      fontWeight: "600",
      fontVariantNumeric: "tabular-nums",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    });

    const paddingRing = ring("Padding", hatch("rgba(34,197,94,0.35)"), pt, pr, pb, pl);
    paddingRing.appendChild(core);
    const borderRing = ring("Border", hatch("rgba(255,255,255,0.06)"), bt, br, bb, bl);
    borderRing.appendChild(paddingRing);
    const marginRing = ring("Margin", hatch("rgba(249,115,22,0.35)"), mt, mr, mb, ml);
    marginRing.appendChild(borderRing);

    const wrap = document.createElement("div");
    css(wrap, { padding: "4px 0 8px 0" });
    wrap.appendChild(marginRing);
    return wrap;
  }

  function buildCssBlock(target) {
    const snap = target && target.__snap ? target : null;
    const cs = snap ? null : window.getComputedStyle(target);
    const readProp = snap ? (k) => snap.props[k] : (k) => cs.getPropertyValue(k);
    const lines = [];
    CSS_PROPS.forEach((prop) => {
      const val = readProp(prop);
      if (val && !(DEFAULT_VALUES[prop] && val === DEFAULT_VALUES[prop])) {
        lines.push(`  ${prop}: ${val};`);
      }
    });
    return `${snap ? snap.describe : describeEl(target)} {\n${lines.join("\n")}\n}`;
  }

  function renderCssPanel(target, onClose) {
    const { t, numFmt, panel } = NS.state;
    if (!target) {
      hideInspectPanel();
      return;
    }

    panel.replaceChildren();
    const snap = target.__snap ? target : null;
    const cs = snap ? snap.cs : window.getComputedStyle(target);
    const rect = snap ? snap.rect : target.getBoundingClientRect();
    const selector = snap ? snap.describe : describeEl(target);

    const header = document.createElement("div");
    css(header, { display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px 6px 12px" });

    const selEl = document.createElement("div");
    selEl.textContent = selector;
    css(selEl, {
      flex: "1",
      color: THEME.fg,
      fontSize: "12px",
      fontWeight: "600",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      minWidth: "0",
    });

    const sizeEl = document.createElement("div");
    sizeEl.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    css(sizeEl, { color: THEME.fgMuted, fontSize: "11px", fontVariantNumeric: "tabular-nums", flexShrink: "0" });

    const closeBtn = makePanelCloseBtn(() => {
      if (window.__h2fInspect && window.__h2fInspect.clearSelection) {
        try { window.__h2fInspect.clearSelection(); } catch (_) {}
      }
      if (typeof onClose === "function") onClose();
    });

    header.appendChild(selEl);
    header.appendChild(sizeEl);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const body = document.createElement("div");
    css(body, { flex: "1", minHeight: "0", overflow: "auto", paddingBottom: "8px", boxSizing: "border-box" });
    panel.appendChild(body);
    makeScrollable(body);

    // Layout & Box Model Section
    const layoutSec = makeSection(t("cssLayout", "Layout"));
    layoutSec.appendChild(makeBoxModel(cs, rect));
    const padStr = `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`;
    const marStr = `${cs.marginTop} ${cs.marginRight} ${cs.marginBottom} ${cs.marginLeft}`;
    layoutSec.appendChild(makeRow("display", cs.display));
    if (cs.position !== "static") layoutSec.appendChild(makeRow("position", cs.position));
    layoutSec.appendChild(makeRow("padding", padStr));
    layoutSec.appendChild(makeRow("margin", marStr));
    if (parseFloat(cs.borderTopWidth) || parseFloat(cs.borderRightWidth) || parseFloat(cs.borderBottomWidth) || parseFloat(cs.borderLeftWidth)) {
      layoutSec.appendChild(makeRow("border", cs.border));
    }
    if (cs.borderRadius !== "0px") layoutSec.appendChild(makeRow("radius", cs.borderRadius));
    body.appendChild(layoutSec);

    // Typography Section
    const typeSec = makeSection(t("cssTypography", "Typography"));
    typeSec.appendChild(makeRow("family", (cs.fontFamily || "").replace(/"/g, "")));
    typeSec.appendChild(makeRow("size", cs.fontSize));
    typeSec.appendChild(makeRow("weight", cs.fontWeight));
    typeSec.appendChild(makeRow("line", cs.lineHeight));
    const fgHex = rgbToHex(cs.color);
    typeSec.appendChild(makeRow("color", fgHex || cs.color, cs.color));
    body.appendChild(typeSec);

    // Background Section
    const bgSec = makeSection(t("cssBackground", "Background"));
    const bgHex = rgbToHex(cs.backgroundColor);
    bgSec.appendChild(makeRow("color", bgHex || cs.backgroundColor, cs.backgroundColor));
    if (cs.backgroundImage && cs.backgroundImage !== "none") {
      bgSec.appendChild(makeRow("image", cs.backgroundImage));
    }
    body.appendChild(bgSec);

    // Accessibility / Contrast Ratio Section
    if (snap ? snap.hasText : hasDirectText(target)) {
      const fg = parseColor(cs.color);
      if (fg && fg.a > 0) {
        let bg;
        if (snap) {
          bg = parseColor(snap.effBg);
        } else {
          let cur = target;
          bg = parseColor(cs.backgroundColor);
          while (cur && cur.parentElement && (!bg || bg.a === 0)) {
            cur = cur.parentElement;
            bg = parseColor(window.getComputedStyle(cur).backgroundColor);
          }
        }
        if (!bg || bg.a === 0) bg = { r: 255, g: 255, b: 255, a: 1 };

        const ratio = contrastRatio(fg, bg);
        const rating = contrastRating(ratio, cs.fontSize, cs.fontWeight);
        const a11ySec = makeSection(t("cssAccessibility", "Accessibility"));
        const note = document.createElement("div");
        note.textContent = t("cssWcagNote", "WCAG 2.0 contrast analysis");
        css(note, { color: THEME.fgMuted, fontSize: "10px", marginBottom: "8px" });
        a11ySec.appendChild(note);

        const row = document.createElement("div");
        css(row, { display: "flex", alignItems: "center", gap: "10px", padding: "4px 0" });
        const aa = document.createElement("span");
        aa.textContent = "Aa";
        css(aa, {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "32px",
          height: "32px",
          borderRadius: "5px",
          background: `rgb(${bg.r},${bg.g},${bg.b})`,
          color: `rgb(${fg.r},${fg.g},${fg.b})`,
          fontSize: "15px",
          fontWeight: "700",
          flexShrink: "0",
          border: `1px solid ${THEME.border}`,
        });
        const mid = document.createElement("div");
        css(mid, { flex: "1", minWidth: "0", display: "flex", flexDirection: "column" });
        const ratioVal = document.createElement("div");
        ratioVal.textContent = numFmt(ratio, 2);
        css(ratioVal, { color: THEME.fg, fontSize: "15px", fontWeight: "700", lineHeight: "1.1", fontVariantNumeric: "tabular-nums" });
        const ratioLbl = document.createElement("div");
        ratioLbl.textContent = t("cssContrastRatio", "Contrast ratio");
        css(ratioLbl, { color: THEME.fgMuted, fontSize: "10px", marginTop: "2px" });
        mid.appendChild(ratioVal);
        mid.appendChild(ratioLbl);

        const pill = document.createElement("span");
        pill.textContent = rating.label;
        css(pill, {
          flexShrink: "0",
          background: rating.bg,
          color: rating.color,
          fontSize: "10px",
          fontWeight: "700",
          padding: "4px 10px",
          borderRadius: "10px",
          fontFamily: THEME.font,
          letterSpacing: "0.04em",
        });

        row.appendChild(aa);
        row.appendChild(mid);
        row.appendChild(pill);
        a11ySec.appendChild(row);
        body.appendChild(a11ySec);
      }
    }

    // CSS Block Section
    const cssSec = makeSection(t("cssSection", "CSS"));
    const cssHeading = cssSec.querySelector("div");
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = t("tbCopy", "Copy");
    css(copyBtn, {
      float: "right",
      marginTop: "-3px",
      background: THEME.accentBg,
      color: THEME.accent,
      border: "none",
      borderRadius: "5px",
      padding: "4px 10px",
      fontSize: "11px",
      fontWeight: "600",
      cursor: "pointer",
      textTransform: "none",
      letterSpacing: "0",
    });
    cssHeading.appendChild(copyBtn);

    const pre = document.createElement("pre");
    const cssText = buildCssBlock(target);
    pre.textContent = cssText;
    css(pre, {
      margin: "0",
      fontFamily: '"SF Mono",ui-monospace,Menlo,Monaco,monospace',
      fontSize: "11px",
      lineHeight: "1.5",
      color: THEME.fg,
      whiteSpace: "pre-wrap",
      wordBreak: "break-all",
    });
    cssSec.appendChild(pre);
    copyBtn.addEventListener("click", () => {
      try {
        navigator.clipboard.writeText(cssText);
        flashCopiedText(copyBtn);
      } catch (_) {}
    });
    body.appendChild(cssSec);
    showInspectPanel();
  }

  NS.panels.renderCssPanel = renderCssPanel;
})();
