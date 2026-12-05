/**
 * Images / SVGs / Lottie / Videos panel renderer: filter tabs, 3-column asset grid,
 * hover actions (download, copy SVG/URL/image, open in new tab), and bulk ZIP packager.
 */
(function initImagesPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS } = NS;
  const {
    css,
    makePanelCloseBtn,
    makeScrollable,
    flashCopiedIcon,
    showInspectLoading,
    showInspectPanel,
  } = NS.helpers;
  const { nameFor, scanPageImages, downloadImage, copyImageItemToClipboard, downloadAllImages, gatherScan } = NS.scanners;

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

  function makeOverlayBtn(title, iconSvg, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = title;
    btn.setAttribute("aria-label", title);
    css(btn, {
      width: "24px",
      height: "24px",
      background: "rgba(0,0,0,0.65)",
      color: "#fff",
      border: "none",
      borderRadius: "4px",
      cursor: "pointer",
      padding: "0",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      backdropFilter: "blur(6px)",
      WebkitBackdropFilter: "blur(6px)",
    });
    btn.appendChild(iconSvg);
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onClick(btn);
    });
    return btn;
  }

  function lucideStrokeSvg(specs, strokeColor = "#fff", sizePx = "12px") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", strokeColor);
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    css(svg, { width: sizePx, height: sizePx, pointerEvents: "none" });
    specs.forEach((spec) => {
      const node = document.createElementNS(SVG_NS, spec.tag);
      Object.keys(spec.attrs).forEach((k) => node.setAttribute(k, spec.attrs[k]));
      svg.appendChild(node);
    });
    return svg;
  }

  function renderImagesBody(items) {
    const state = NS.state;
    const { t, panel, toggleInspectMode } = state;
    panel.replaceChildren();

    const svgs = items.filter((item) => item.type === "svg");
    const videos = items.filter((item) => item.type === "video");
    const rasters = items.filter((item) => item.type !== "svg" && item.type !== "video");
    const visible =
      state.imageTab === "svgs"
        ? svgs
        : state.imageTab === "images"
        ? rasters
        : state.imageTab === "videos"
        ? videos
        : items;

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

    function mkTab(tabId, label, count) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${label} ${count}`;
      const active = state.imageTab === tabId;
      css(btn, {
        height: "22px",
        padding: "0 10px",
        background: active ? THEME.bg : "transparent",
        color: active ? THEME.fg : THEME.fgMuted,
        border: "none",
        borderRadius: "4px",
        fontSize: "11px",
        fontWeight: "500",
        fontFamily: THEME.font,
        cursor: "pointer",
        boxShadow: active ? "0 1px 2px rgba(0,0,0,0.25)" : "none",
        transition: "background .15s ease, color .15s ease",
      });
      btn.addEventListener("mouseenter", () => { if (!active) btn.style.color = THEME.fg; });
      btn.addEventListener("mouseleave", () => { if (!active) btn.style.color = THEME.fgMuted; });
      btn.addEventListener("click", () => {
        if (state.imageTab !== tabId) {
          state.imageTab = tabId;
          renderImagesBody(items);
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
    tabsWrap.appendChild(mkTab("all", t("imgTabAll", "All"), items.length));
    tabsWrap.appendChild(mkTab("svgs", t("imgTabSvgs", "SVGs"), svgs.length));
    tabsWrap.appendChild(mkTab("images", t("inspImages", "Images"), rasters.length));
    if (videos.length > 0) tabsWrap.appendChild(mkTab("videos", t("imgTabVideos", "Videos"), videos.length));
    else if (state.imageTab === "videos") state.imageTab = "all";

    const spacer = document.createElement("div");
    css(spacer, { flex: "1" });

    const zipTips = {
      all: t("imgZipTipAll", "Download all assets as a ZIP"),
      svgs: t("imgZipTipSvgs", "Download all SVGs as a ZIP"),
      images: t("imgZipTipImages", "Download all images as a ZIP"),
      videos: t("imgZipTipVideos", "Download all videos as a ZIP"),
    };
    const emptyMsgs = {
      all: t("imgEmptyAll", "No assets found."),
      svgs: t("imgEmptySvgs", "No SVGs found."),
      images: t("imgEmptyImages", "No images found."),
      videos: t("imgEmptyVideos", "No videos found."),
    };

    const statusBar = document.createElement("div");
    css(statusBar, { padding: "0 12px", flexShrink: "0" });

    const zipBtn = makeIconBtn(
      () =>
        lucideStrokeSvg(
          [
            { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
            { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
            { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } },
          ],
          "rgba(255,255,255,0.85)",
          "14px"
        ),
      `${zipTips[state.imageTab] || zipTips.all} (${visible.length})`,
      () => downloadAllImages(visible, zipBtn, statusBar)
    );

    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("images"));
    closeBtn.title = t("uiClose", "Close");
    closeBtn.setAttribute("aria-label", closeBtn.title);

    header.appendChild(tabsWrap);
    header.appendChild(spacer);
    header.appendChild(zipBtn);
    header.appendChild(closeBtn);
    panel.appendChild(header);
    panel.appendChild(statusBar);

    const body = document.createElement("div");
    css(body, { flex: "1", minHeight: "0", overflow: "auto", padding: "8px 12px 12px 12px", boxSizing: "border-box" });
    panel.appendChild(body);
    makeScrollable(body);

    if (visible.length === 0) {
      const empty = document.createElement("div");
      empty.textContent = emptyMsgs[state.imageTab] || emptyMsgs.all;
      css(empty, { padding: "20px 12px", color: THEME.fgMuted, fontSize: "12px", textAlign: "center" });
      body.appendChild(empty);
      showInspectPanel();
      return;
    }

    const grid = document.createElement("div");
    css(grid, { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", minWidth: "0" });
    body.appendChild(grid);

    visible.forEach((item, idx) => {
      const card = document.createElement("div");
      css(card, {
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        border: `1px solid ${THEME.border}`,
        borderRadius: "6px",
        overflow: "hidden",
        background: "rgba(255,255,255,0.02)",
        position: "relative",
        minWidth: "0",
      });

      const thumb = document.createElement("div");
      css(thumb, {
        width: "100%",
        minWidth: "0",
        aspectRatio: "1",
        background:
          "linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%)," +
          "linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%)," +
          "linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%)," +
          "linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%), rgba(255,255,255,0.03)",
        backgroundSize: "10px 10px, 10px 10px, 10px 10px, 10px 10px",
        backgroundPosition: "0 0, 0 5px, 5px -5px, -5px 0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        position: "relative",
      });

      if (item.inline && item.element) {
        const svgBox = document.createElement("div");
        css(svgBox, { width: "85%", height: "85%", display: "flex", alignItems: "center", justifyContent: "center" });
        const clone = item.element.cloneNode(true);
        clone.setAttribute("width", "100%");
        clone.setAttribute("height", "100%");
        clone.style.maxWidth = "100%";
        clone.style.maxHeight = "100%";
        svgBox.appendChild(clone);
        thumb.appendChild(svgBox);
      } else if (item.type === "lottie") {
        const lottieBadge = document.createElement("div");
        lottieBadge.textContent = item.ext.toUpperCase();
        css(lottieBadge, {
          width: "70%",
          height: "70%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, rgba(168,85,247,0.45), rgba(236,72,153,0.45))",
          color: "#fff",
          fontWeight: "700",
          fontSize: "14px",
          letterSpacing: "0.1em",
          borderRadius: "6px",
          textShadow: "0 1px 2px rgba(0,0,0,0.4)",
          fontFamily: THEME.font,
        });
        thumb.appendChild(lottieBadge);
      } else if (item.type === "video") {
        const vid = document.createElement("video");
        vid.src = item.src;
        vid.muted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        css(vid, {
          width: "100%",
          height: "100%",
          maxWidth: "100%",
          maxHeight: "100%",
          minWidth: "0",
          minHeight: "0",
          objectFit: "contain",
          display: "block",
          background: "#000",
        });
        const playOverlay = document.createElement("div");
        css(playOverlay, {
          position: "absolute",
          inset: "0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          transition: "opacity .15s ease",
          opacity: "1",
        });
        const playSvg = document.createElementNS(SVG_NS, "svg");
        playSvg.setAttribute("viewBox", "0 0 24 24");
        playSvg.setAttribute("fill", "rgba(255,255,255,0.85)");
        css(playSvg, { width: "28px", height: "28px", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.5))" });
        const playPath = document.createElementNS(SVG_NS, "path");
        playPath.setAttribute("d", "M8 5v14l11-7z");
        playSvg.appendChild(playPath);
        playOverlay.appendChild(playSvg);

        card.addEventListener("mouseenter", () => {
          playOverlay.style.opacity = "0";
          const p = vid.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
        });
        card.addEventListener("mouseleave", () => {
          vid.pause();
          try { vid.currentTime = 0; } catch (_) {}
          playOverlay.style.opacity = "1";
        });
        thumb.appendChild(vid);
        thumb.appendChild(playOverlay);
      } else {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.alt || "";
        img.loading = "lazy";
        css(img, {
          width: "100%",
          height: "100%",
          maxWidth: "100%",
          maxHeight: "100%",
          minWidth: "0",
          minHeight: "0",
          objectFit: "contain",
          display: "block",
        });
        img.addEventListener("error", () => { img.style.opacity = "0.3"; });
        thumb.appendChild(img);
      }

      if (item.ext && item.ext !== "img") {
        const extBadge = document.createElement("div");
        extBadge.textContent = item.ext.toUpperCase();
        css(extBadge, {
          position: "absolute",
          bottom: "6px",
          left: "6px",
          background: "rgba(0,0,0,0.65)",
          color: "#fff",
          fontSize: "9px",
          fontWeight: "700",
          padding: "2px 5px",
          borderRadius: "3px",
          letterSpacing: "0.06em",
          pointerEvents: "none",
          fontFamily: THEME.font,
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
        });
        thumb.appendChild(extBadge);
      }

      const actionsOverlay = document.createElement("div");
      css(actionsOverlay, {
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        display: "flex",
        gap: "6px",
        opacity: "0",
        transition: "opacity .12s ease",
      });

      const dlOneBtn = makeOverlayBtn(
        t("imgDownload", "Download"),
        lucideStrokeSvg([
          { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
          { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
          { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } },
        ]),
        (btn) => {
          downloadImage(item, idx);
          const prev = btn.style.background;
          btn.style.background = "rgba(34,197,94,0.9)";
          setTimeout(() => { btn.style.background = prev; }, 700);
        }
      );

      const copyTip =
        item.type === "svg"
          ? t("imgCopySvg", "Copy SVG")
          : item.type === "lottie" || item.type === "video"
          ? t("imgCopyUrl", "Copy URL")
          : t("imgCopyImage", "Copy image");

      const copyOneBtn = makeOverlayBtn(
        copyTip,
        lucideStrokeSvg([
          { tag: "rect", attrs: { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2" } },
          { tag: "path", attrs: { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" } },
        ]),
        (btn) => {
          copyImageItemToClipboard(item).then((res) => {
            if (res && res.ok) flashCopiedIcon(btn);
          });
        }
      );

      const openTabBtn = makeOverlayBtn(
        t("imgOpenInNewTab", "Open in new tab"),
        lucideStrokeSvg([
          { tag: "path", attrs: { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" } },
          { tag: "polyline", attrs: { points: "15 3 21 3 21 9" } },
          { tag: "line", attrs: { x1: "10", y1: "14", x2: "21", y2: "3" } },
        ]),
        () => {
          if (item.inline && item.svg) {
            const url = URL.createObjectURL(new Blob([item.svg], { type: "image/svg+xml" }));
            window.open(url, "_blank", "noopener");
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          } else {
            window.open(item.src, "_blank", "noopener");
          }
        }
      );

      actionsOverlay.appendChild(dlOneBtn);
      actionsOverlay.appendChild(copyOneBtn);
      actionsOverlay.appendChild(openTabBtn);
      thumb.appendChild(actionsOverlay);

      card.addEventListener("mouseenter", () => { actionsOverlay.style.opacity = "1"; });
      card.addEventListener("mouseleave", () => { actionsOverlay.style.opacity = "0"; });

      const caption = document.createElement("div");
      css(caption, { padding: "6px 8px", fontSize: "10px", color: THEME.fgMuted, fontFamily: THEME.font, minWidth: "0" });

      const fileName = nameFor(item, idx);
      const nameEl = document.createElement("div");
      nameEl.textContent = fileName;
      nameEl.title = fileName;
      css(nameEl, { color: THEME.fg, fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });

      const dimEl = document.createElement("div");
      dimEl.textContent =
        item.width && item.height
          ? `${item.width} × ${item.height}${item.count > 1 ? ` · ×${item.count}` : ""}`
          : item.count > 1
          ? `×${item.count}`
          : "—";
      css(dimEl, { fontVariantNumeric: "tabular-nums" });

      caption.appendChild(nameEl);
      caption.appendChild(dimEl);
      card.appendChild(thumb);
      card.appendChild(caption);
      grid.appendChild(card);
    });

    showInspectPanel();
  }

  async function renderImagesPanel() {
    const { panel } = NS.state;
    showInspectLoading();
    const token = {};
    renderImagesPanel._token = token;

    let items;
    try {
      items = await gatherScan("images");
    } catch (_) {
      items = scanPageImages();
    }
    if (renderImagesPanel._token === token && window.__h2fInspectMode === "images" && panel && panel.isConnected) {
      renderImagesBody(items);
    }
  }

  NS.panels.renderImagesPanel = renderImagesPanel;
  NS.panels.renderImagesBody = renderImagesBody;
})();
