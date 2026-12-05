/**
 * Settings panel renderer: WebGL pyramid prism backdrop, CSS animated user orb,
 * account/plan status, Paddle customer portal, language switcher, diagnostics email,
 * and Chrome Web Store rate pill.
 */
(function initSettingsPanel() {
  "use strict";

  const NS = window.__e2fToolbarNS;
  const { THEME, SVG_NS, XLINK_NS, URLS, STAR_PATH } = NS;
  const { css, lucideSvg, makeChevron, makePanelCloseBtn, makeScrollable, makeSection, showInspectPanel } = NS.helpers;

  const PADDLE_PORTAL_URL = "https://customer-portal.paddle.com/cpl_01kp2w47m3f2j9myjxb0kht5gv";
  const FAQ_URL = "https://www.exporttofigma.com/#faq";
  const PRIVACY_URL = "https://www.exporttofigma.com/privacy";

  function buildBrandMarquee() {
    const wrap = document.createElement("div");
    wrap.setAttribute("aria-hidden", "true");
    css(wrap, {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "6px",
      zIndex: "1",
      overflow: "hidden",
      pointerEvents: "none",
      userSelect: "none",
    });

    window.__h2fMqSeq = (window.__h2fMqSeq || 0) + 1;
    const pathId = "h2fMq" + window.__h2fMqSeq;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 460 20");
    svg.setAttribute("fill", "none");
    css(svg, {
      display: "block",
      width: "calc(100% + 104px)",
      marginLeft: "-52px",
      height: "auto",
      aspectRatio: "460 / 20",
    });

    const defs = document.createElementNS(SVG_NS, "defs");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("id", pathId);
    path.setAttribute("d", "M 0 14 L 460 14");
    defs.appendChild(path);
    svg.appendChild(defs);

    const textEl = document.createElementNS(SVG_NS, "text");
    textEl.setAttribute("text-anchor", "middle");
    textEl.setAttribute("fill", "rgba(255,255,255,0.4)");
    textEl.setAttribute("font-size", "13");
    textEl.setAttribute("font-weight", "800");
    textEl.setAttribute("letter-spacing", "1.2");
    textEl.setAttribute("font-family", `${THEME.font}, "Apple Symbols", "Segoe UI Symbol"`);

    const textPath = document.createElementNS(SVG_NS, "textPath");
    textPath.setAttribute("href", `#${pathId}`);
    textPath.setAttributeNS(XLINK_NS, "xlink:href", `#${pathId}`);
    textPath.setAttribute("startOffset", "50%");
    const chunk = "EXPORT TO FIGMA \u2726 ";
    textPath.textContent = chunk + chunk + chunk + chunk;
    textEl.appendChild(textPath);
    svg.appendChild(textEl);
    wrap.appendChild(svg);

    let reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {}

    if (!reduced) {
      requestAnimationFrame(() => {
        if (!wrap.isConnected) return;
        let stepPct = 0;
        try {
          const tLen = textEl.getComputedTextLength();
          const pLen = path.getTotalLength();
          if (tLen > 0 && pLen > 0) stepPct = ((tLen / 4) / pLen) * 100;
        } catch (_) {}
        if (stepPct > 0.5 && stepPct < 100) {
          const anim = document.createElementNS(SVG_NS, "animate");
          anim.setAttribute("attributeName", "startOffset");
          anim.setAttribute("from", "50%");
          anim.setAttribute("to", `${(50 - stepPct).toFixed(3)}%`);
          anim.setAttribute("dur", "18s");
          anim.setAttribute("repeatCount", "indefinite");
          textPath.appendChild(anim);
        }
      });
    }
    return wrap;
  }

  function buildPrismBand(heightPx) {
    const band = document.createElement("div");
    band.setAttribute("aria-hidden", "true");
    css(band, {
      position: "relative",
      height: heightPx,
      overflow: "hidden",
      isolation: "isolate",
      background: "#000",
    });
    band.appendChild(buildBrandMarquee());

    let canvas;
    try {
      canvas = document.createElement("canvas");
    } catch (_) {
      return band;
    }
    css(canvas, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block" });

    let gl = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: "low-power",
      });
    } catch (_) {
      gl = null;
    }
    if (!gl) return band;

    const vertSrc = "attribute vec2 position;void main(){ gl_Position = vec4(position, 0.0, 1.0); }";
    const fragSrc =
      "precision highp float;uniform vec2 iResolution; uniform float iTime;uniform float uHeight, uBaseHalf, uGlow, uNoise, uSaturation, uHueShift, uColorFreq, uBloom, uCenterShift, uInvBaseHalf, uInvHeight, uMinAxis, uPxScale, uTimeScale;uniform vec2 uOffsetPx; uniform mat3 uRot;" +
      "vec4 tanh4(vec4 x){ vec4 e2x = exp(2.0*x); return (e2x - 1.0) / (e2x + 1.0); }" +
      "float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453123); }" +
      "float sdOctaAnisoInv(vec3 p){ vec3 q = vec3(abs(p.x) * uInvBaseHalf, abs(p.y) * uInvHeight, abs(p.z) * uInvBaseHalf); float m = q.x + q.y + q.z - 1.0; return m * uMinAxis * 0.5773502691896258; }" +
      "float sdPyramidUpInv(vec3 p){ return max(sdOctaAnisoInv(p), -p.y); }" +
      "mat3 hueRotation(float a){ float c = cos(a), s = sin(a); mat3 W = mat3(0.299,0.587,0.114, 0.299,0.587,0.114, 0.299,0.587,0.114); mat3 U = mat3(0.701,-0.587,-0.114, -0.299,0.413,-0.114, -0.300,-0.588,0.886); mat3 V = mat3(0.168,-0.331,0.500, 0.328,0.035,-0.500, -0.497,0.296,0.201); return W + U * c + V * s; }" +
      "void main(){ vec2 f = (gl_FragCoord.xy - 0.5 * iResolution.xy - uOffsetPx) * uPxScale; float z = 5.0; float d = 0.0; vec3 p; vec4 o = vec4(0.0); float t = iTime * uTimeScale; mat2 wob = mat2(cos(t), cos(t + 33.0), cos(t + 11.0), cos(t)); " +
      "for (int i = 0; i < 100; i++) { p = vec3(f, z); p.xz = p.xz * wob; p = uRot * p; vec3 q = p; q.y += uCenterShift; d = 0.1 + 0.2 * abs(sdPyramidUpInv(q)); z -= d; o += (sin((p.y + z) * uColorFreq + vec4(0.0, 1.0, 2.0, 3.0)) + 1.0) / d; } " +
      "o = tanh4(o * o * (uGlow * uBloom) / 1e5); vec3 col = o.rgb; float n = rand(gl_FragCoord.xy + vec2(iTime)); col += (n - 0.5) * uNoise; col = clamp(col, 0.0, 1.0); float L = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = clamp(mix(vec3(L), col, uSaturation), 0.0, 1.0); " +
      "if (abs(uHueShift) > 0.0001) { col = clamp(hueRotation(uHueShift) * col, 0.0, 1.0); } gl_FragColor = vec4(col, o.a); }";

    function compile(type, source) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
      gl.deleteShader(sh);
      return null;
    }

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return band;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return band;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, "position");
    const uLoc = (name) => gl.getUniformLocation(prog, name);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uHeight = 3.5;
    const uBaseHalf = 2.75;
    const scaleDenom = 3.6;
    const timeScale = 0.5;
    gl.uniform1f(uLoc("uHeight"), uHeight);
    gl.uniform1f(uLoc("uBaseHalf"), uBaseHalf);
    gl.uniform1f(uLoc("uGlow"), 1);
    gl.uniform1f(uLoc("uNoise"), 0);
    gl.uniform1f(uLoc("uSaturation"), 1.5);
    gl.uniform1f(uLoc("uHueShift"), 0);
    gl.uniform1f(uLoc("uColorFreq"), 1);
    gl.uniform1f(uLoc("uBloom"), 1);
    gl.uniform1f(uLoc("uCenterShift"), 0.25 * uHeight);
    gl.uniform1f(uLoc("uInvBaseHalf"), 1 / uBaseHalf);
    gl.uniform1f(uLoc("uInvHeight"), 1 / uHeight);
    gl.uniform1f(uLoc("uMinAxis"), Math.min(uBaseHalf, uHeight));
    gl.uniform1f(uLoc("uTimeScale"), timeScale);
    gl.uniform2f(uLoc("uOffsetPx"), 0, 0);

    const uResLoc = uLoc("iResolution");
    const uTimeLoc = uLoc("iTime");
    const uPxScaleLoc = uLoc("uPxScale");
    const uRotLoc = uLoc("uRot");

    const f1 = 0.3 + 0.6 * Math.random();
    const f2 = 0.2 + 0.7 * Math.random();
    const f3 = 0.1 + 0.5 * Math.random();
    const ph1 = Math.random() * Math.PI * 2;
    const ph2 = Math.random() * Math.PI * 2;
    const rotMat = new Float32Array(9);

    function setRot(a, b, c) {
      const ca = Math.cos(a), sa = Math.sin(a);
      const cb = Math.cos(b), sb = Math.sin(b);
      const cc = Math.cos(c), sc = Math.sin(c);
      rotMat[0] = ca * cc + sa * sb * sc;
      rotMat[3] = -ca * sc + sa * sb * cc;
      rotMat[6] = sa * cb;
      rotMat[1] = cb * sc;
      rotMat[4] = cb * cc;
      rotMat[7] = -sb;
      rotMat[2] = -sa * cc + ca * sb * sc;
      rotMat[5] = sa * sc + ca * sb * cc;
      rotMat[8] = ca * cb;
      gl.uniformMatrix3fv(uRotLoc, false, rotMat);
    }

    function tumble(sec) {
      const s = sec * timeScale;
      setRot(s * f2, 0.6 * Math.sin(s * f1 + ph1), 0.5 * Math.sin(s * f3 + ph2));
    }

    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    function resize() {
      const rect = band.getBoundingClientRect();
      const w = Math.max(1, Math.round((rect.width || 336) * dpr));
      const h = Math.max(1, Math.round((rect.height || 48) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uResLoc, w, h);
        gl.uniform1f(uPxScaleLoc, 1 / (0.1 * Math.max(w, h) * scaleDenom));
      }
    }

    let reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {}

    let rafId = 0;
    let t0 = 0;
    let dead = false;

    function teardown() {
      if (dead) return;
      dead = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      try {
        const ext = gl.getExtension("WEBGL_lose_context");
        if (ext) ext.loseContext();
      } catch (_) {}
    }

    function tick(now) {
      if (!band.isConnected) {
        teardown();
        return;
      }
      if (!document.hidden) {
        if (!t0) t0 = now;
        resize();
        const elapsed = 0.001 * (now - t0);
        gl.uniform1f(uTimeLoc, elapsed);
        tumble(elapsed);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      rafId = requestAnimationFrame(tick);
    }

    band.appendChild(canvas);
    if (reduced) {
      requestAnimationFrame(() => {
        if (!band.isConnected) {
          teardown();
          return;
        }
        resize();
        gl.uniform1f(uTimeLoc, 0);
        tumble(0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
    } else {
      rafId = requestAnimationFrame(tick);
    }

    canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      teardown();
      try { canvas.remove(); } catch (_) {}
    });
    return band;
  }

  function buildUserOrb(size, initial) {
    const wrap = document.createElement("div");
    wrap.className = "h2fOrbWrap";
    wrap.setAttribute("aria-hidden", "true");
    css(wrap, { width: `${size}px`, height: `${size}px` });

    const orb = document.createElement("div");
    orb.className = "h2fOrb";
    css(orb, { width: "100%", height: "100%" });

    const vars = {
      "--obg": "#1C0E33",
      "--obase": "#140A28",
      "--oinit": `${Math.round(0.36 * size)}px`,
      "--oc1": "#F0127C",
      "--oc2": "#00BDF2",
      "--oc3": "#9E31FC",
      "--oc4": "#2E7BFC",
      "--oblur": `${Math.max(0.008 * size, 1).toFixed(2)}px`,
      "--ocontrast": Math.max(1.2 * Math.max(0.004 * size, 1.2), 1.3).toFixed(2),
      "--oshadow": `${Math.max(0.004 * size, 0.5).toFixed(2)}px`,
      "--orim": `${Math.max(0.06 * size, 1.5).toFixed(2)}px`,
      "--oring": "3px",
      "--oringc": "#323232",
      "--ospin": "20s",
      "--odrift": "12s",
    };
    Object.keys(vars).forEach((k) => wrap.style.setProperty(k, vars[k]));

    const sheen = document.createElement("span");
    sheen.className = "h2fOrbSheen";
    const rim = document.createElement("span");
    rim.className = "h2fOrbRim";
    orb.appendChild(sheen);
    orb.appendChild(rim);

    if (initial) {
      const initSpan = document.createElement("span");
      initSpan.className = "h2fOrbInit";
      initSpan.textContent = initial;
      orb.appendChild(initSpan);
    }
    wrap.appendChild(orb);
    return wrap;
  }

  function renderSettingsPanel() {
    const { config, t, nFmt, isSignedIn, panel, shadow, toggleInspectMode } = NS.state;
    panel.replaceChildren();

    const surfaceBg = "rgba(255,255,255,0.04)";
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

    const title = document.createElement("div");
    title.textContent = t("setTitle", "Settings");
    css(title, { fontSize: "12px", fontWeight: "600", color: THEME.fg, flex: "1", minWidth: "0" });
    header.appendChild(title);

    const verEl = document.createElement("div");
    verEl.textContent = `${t("setVersionLabel", "Version")} ${config.version || ""}`;
    css(verEl, {
      color: THEME.fgMuted,
      fontSize: "11px",
      fontWeight: "500",
      flexShrink: "0",
      whiteSpace: "nowrap",
      fontVariantNumeric: "tabular-nums",
    });
    header.appendChild(verEl);

    const closeBtn = makePanelCloseBtn(() => toggleInspectMode("settings"));
    closeBtn.title = t("uiClose", "Close");
    closeBtn.setAttribute("aria-label", closeBtn.title);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const scrollBody = document.createElement("div");
    css(scrollBody, { flex: "1", minHeight: "0", overflow: "auto", paddingBottom: "10px" });
    panel.appendChild(scrollBody);
    makeScrollable(scrollBody);

    const bcp = (window.__E2F_I18N && window.__E2F_I18N.bcp) || "en";
    const userName = config.name || null;

    function mkBigBtn(label, variant, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      const baseCss = {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        width: "100%",
        height: THEME.pillSize,
        padding: "0 12px",
        boxSizing: "border-box",
        borderRadius: THEME.pillRadius,
        cursor: "pointer",
        fontFamily: THEME.font,
        fontSize: "12px",
        fontWeight: "600",
        transition: "filter .12s ease, background .12s ease",
      };
      const variantCss =
        variant === "gold"
          ? {
              border: "1px solid rgba(255,215,0,0.45)",
              color: "#FFD700",
              background: "linear-gradient(135deg, rgba(255,215,0,0.22), rgba(255,215,0,0.06))",
            }
          : variant === "secondary"
          ? { border: `1px solid ${THEME.border}`, color: THEME.fg, background: THEME.bgHover }
          : { border: "none", color: "#fff", background: THEME.accent };
      css(btn, Object.assign(baseCss, variantCss));

      if (variant === "gold") {
        const star = document.createElement("span");
        star.textContent = "\u2726";
        css(star, { fontSize: "11px", lineHeight: "1", flexShrink: "0" });
        btn.appendChild(star);
      }

      const span = document.createElement("span");
      span.textContent = label;
      css(span, { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: "0" });
      btn.appendChild(span);

      btn.addEventListener("mouseenter", () => {
        if (variant === "secondary") btn.style.background = "rgba(255,255,255,0.16)";
        else btn.style.filter = "brightness(1.1)";
      });
      btn.addEventListener("mouseleave", () => {
        if (variant === "secondary") btn.style.background = THEME.bgHover;
        else btn.style.filter = "";
      });
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onClick();
      });
      return btn;
    }

    function openDiagnosticsMail(subject) {
      const diag = [
        `Export to Figma v${config.version || "?"}`,
        `Locale: ${(window.__E2F_I18N && window.__E2F_I18N.lang) || "?"} (setting: ${config.locale || "auto"})`,
        `Plan: ${config.plan || "unknown"} · Exports left: ${config.exportsLeft == null ? "unknown" : config.exportsLeft}`,
        `Viewport: ${window.innerWidth}×${window.innerHeight}`,
        `Site: ${location.hostname}`,
        `UA: ${navigator.userAgent}`,
      ].join("\n");
      const mailto = `mailto:hello@exporttofigma.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`\n\n---\n${diag}\n`)}`;
      const a = document.createElement("a");
      a.href = mailto;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    const cardWrap = document.createElement("div");
    css(cardWrap, { padding: "4px 12px 12px 12px" });
    scrollBody.appendChild(cardWrap);

    const isPro = config.plan === "premium";
    const hasPlan = config.plan !== null && config.plan !== undefined;

    const profileCard = document.createElement("div");
    css(profileCard, {
      position: "relative",
      borderRadius: "8px",
      border: `1px solid ${THEME.border}`,
      overflow: "hidden",
      background: "rgba(255,255,255,0.03)",
      flexShrink: "0",
    });
    cardWrap.appendChild(profileCard);
    profileCard.appendChild(buildPrismBand("72px"));

    const identityBox = document.createElement("div");
    css(identityBox, {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "0 12px",
      minWidth: "0",
      marginTop: "-28px",
    });
    profileCard.appendChild(identityBox);

    let initial = null;
    if (isSignedIn) {
      const src = (userName && userName.trim()) || String(config.email || "");
      const first = Array.from(src.trim())[0];
      if (first && /\p{L}/u.test(first)) initial = first.toLocaleUpperCase(bcp);
    }
    identityBox.appendChild(buildUserOrb(56, initial));

    const ellipsisStyle = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: "0", maxWidth: "100%" };
    if (isSignedIn) {
      if (userName) {
        const nameEl = document.createElement("div");
        nameEl.textContent = userName;
        nameEl.title = userName;
        css(nameEl, Object.assign({ color: THEME.fg, fontSize: "13px", fontWeight: "600", lineHeight: "1.35", textAlign: "center", paddingTop: "9px" }, ellipsisStyle));
        identityBox.appendChild(nameEl);
      }
      const emailEl = document.createElement("div");
      emailEl.textContent = config.email || "";
      emailEl.title = config.email || "";
      css(
        emailEl,
        Object.assign(
          userName
            ? { color: THEME.fgMuted, fontSize: "11px", lineHeight: "1.4", textAlign: "center", paddingTop: "1px" }
            : { color: THEME.fg, fontSize: "13px", fontWeight: "600", lineHeight: "1.35", textAlign: "center", paddingTop: "9px" },
          ellipsisStyle
        )
      );
      identityBox.appendChild(emailEl);
    } else {
      const signInMsg = document.createElement("div");
      signInMsg.textContent = t("setNotSignedIn", "Sign in to start exporting");
      css(signInMsg, { color: THEME.fgMuted, fontSize: "11px", lineHeight: "1.45", textAlign: "center", paddingTop: "9px" });
      identityBox.appendChild(signInMsg);
    }

    function mkCardFoot(leftText, rightText) {
      const foot = document.createElement("div");
      css(foot, { display: "flex", alignItems: "center", gap: "8px", minWidth: "0" });

      const chip = document.createElement("span");
      chip.textContent = config.localMode
        ? t("authLocal", "Local")
        : isPro
        ? t("authPro", "Pro")
        : t("setPlanFree", "Free");
      css(
        chip,
        Object.assign(
          {
            maxWidth: "120px",
            flexShrink: "0",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            borderRadius: "20px",
            padding: "2px 8px",
            fontSize: "11px",
            fontWeight: "600",
          },
          isPro
            ? { background: "rgba(13,200,100,0.15)", color: "#0dc864", border: "1px solid rgba(13,200,100,0.3)" }
            : { background: THEME.bgHover, color: THEME.fg, border: `1px solid ${THEME.border}` }
        )
      );
      foot.appendChild(chip);

      const leftSpan = document.createElement("span");
      leftSpan.textContent = leftText;
      css(leftSpan, {
        color: THEME.fg,
        fontSize: "11px",
        fontWeight: "600",
        flex: "1",
        minWidth: "0",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      });
      foot.appendChild(leftSpan);

      if (rightText) {
        const rightSpan = document.createElement("span");
        rightSpan.textContent = rightText;
        css(rightSpan, { color: THEME.fgMuted, fontSize: "11px", flexShrink: "0", whiteSpace: "nowrap" });
        foot.appendChild(rightSpan);
      }
      return foot;
    }

    const actionsBox = document.createElement("div");
    css(actionsBox, { padding: "13px 12px 14px 12px", display: "flex", flexDirection: "column", gap: "12px" });
    profileCard.appendChild(actionsBox);

    if (isSignedIn) {
      if (hasPlan) {
        if (config.localMode) {
          actionsBox.appendChild(mkCardFoot(t("authUnlimitedExports", "Unlimited Exports"), null));
        } else if (isPro) {
          actionsBox.appendChild(mkBigBtn(t("setManageSub", "Manage Account"), "primary", () => window.open(PADDLE_PORTAL_URL, "_blank")));
          const expDate = (() => {
            if (!config.planExpiresAt) return null;
            const d = new Date(config.planExpiresAt);
            return isNaN(d.getTime()) ? null : d;
          })();
          const fmtLong = (d) => {
            try {
              return new Intl.DateTimeFormat(bcp, { day: "numeric", month: "short", year: "numeric" }).format(d);
            } catch (_) {
              return "";
            }
          };
          actionsBox.appendChild(
            mkCardFoot(
              t("authUnlimitedExports", "Unlimited Exports"),
              expDate ? t("setRenewsOn", "Renews {date}", { date: fmtLong(expDate) }) : t("setLifetime", "Lifetime")
            )
          );
        } else {
          actionsBox.appendChild(mkBigBtn(t("setUpgradeBtn", "Upgrade to Pro"), "gold", () => window.open(URLS.PRICING, "_blank")));
          const left = typeof config.exportsLeft === "number" ? config.exportsLeft : null;
          const now = new Date();
          const fmtShort = (d) => {
            try {
              return new Intl.DateTimeFormat(bcp, { month: "short", day: "numeric" }).format(d);
            } catch (_) {
              return "";
            }
          };
          actionsBox.appendChild(
            mkCardFoot(
              left != null ? nFmt("authExportsLeft", left, "{n} Exports Left", { n: left }) : "…",
              t("setResetsOn", "Resets {date}", { date: fmtShort(new Date(now.getFullYear(), now.getMonth() + 1, 1)) })
            )
          );
        }
      }
    } else {
      actionsBox.appendChild(mkBigBtn(t("authSignInLink", "Sign in"), "primary", () => window.open(URLS.LOGIN, "_blank")));
    }

    // Language Section
    const langSection = makeSection(t("setLanguageSection", "Language"), { divider: false });
    scrollBody.appendChild(langSection);

    let currentLocale = config.locale || "auto";
    const autoName = config.localeAuto || "en";
    const localeNames = config.localeNames || {};
    const locales = config.locales || ["en"];

    const labelOfLocale = (code) =>
      code === "auto"
        ? t("setLangAuto", "Auto · {name}", { name: localeNames[autoName] || autoName })
        : localeNames[code] || code;

    const langWrap = document.createElement("div");
    css(langWrap, { display: "flex", flexDirection: "column", alignItems: "stretch", padding: "0 0 2px 0", minWidth: "0" });

    let langMenu = null;
    let langOutside = null;
    let chev = null;

    function closeLangDrop() {
      if (langMenu) {
        langMenu.remove();
        langMenu = null;
      }
      if (langOutside) {
        document.removeEventListener("mousedown", langOutside, true);
        langOutside = null;
      }
      if (chev) chev.style.transform = "";
    }
    NS.state.closeLangDrop = closeLangDrop;

    const langBtn = document.createElement("button");
    langBtn.type = "button";
    langBtn.setAttribute("aria-haspopup", "listbox");
    css(langBtn, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      width: "100%",
      minWidth: "0",
      height: THEME.pillSize,
      padding: "0 8px",
      boxSizing: "border-box",
      border: `1px solid ${THEME.border}`,
      borderRadius: THEME.pillRadius,
      background: surfaceBg,
      color: THEME.fg,
      cursor: "pointer",
      fontSize: "12px",
      fontWeight: "500",
      fontFamily: THEME.font,
      transition: "background .1s",
    });

    const globeSvg = lucideSvg([
      [{ cx: "12", cy: "12", r: "10" }, "circle"],
      [{ d: "M2 12h20" }],
      [{ d: "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" }],
    ]);
    globeSvg.setAttribute("stroke", THEME.fgMuted);
    globeSvg.style.cssText = "width:14px;height:14px;flex-shrink:0;display:block";

    const langText = document.createElement("span");
    langText.textContent = labelOfLocale(currentLocale);
    css(langText, { flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left" });

    chev = makeChevron();
    langBtn.appendChild(globeSvg);
    langBtn.appendChild(langText);
    langBtn.appendChild(chev);
    langBtn.addEventListener("mouseenter", () => { langBtn.style.background = THEME.bgHover; });
    langBtn.addEventListener("mouseleave", () => { langBtn.style.background = surfaceBg; });
    langWrap.appendChild(langBtn);
    langSection.appendChild(langWrap);

    langBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (langMenu) {
        closeLangDrop();
        return;
      }
      chev.style.transform = "rotate(180deg)";
      langMenu = document.createElement("div");
      langMenu.setAttribute("role", "listbox");
      css(langMenu, {
        position: "fixed",
        background: THEME.bg,
        borderRadius: "6px",
        border: `1px solid ${THEME.border}`,
        boxShadow: THEME.shadowDrop,
        overflow: "auto",
        zIndex: "2147483647",
        padding: "4px 0",
        boxSizing: "border-box",
      });
      makeScrollable(langMenu);

      ["auto"].concat(locales).forEach((locCode) => {
        const opt = document.createElement("button");
        opt.type = "button";
        opt.setAttribute("role", "option");
        const active = currentLocale === locCode;
        opt.setAttribute("aria-selected", active ? "true" : "false");
        css(opt, {
          display: "flex",
          alignItems: "center",
          gap: "8px",
          width: "100%",
          padding: "6px 10px",
          border: "none",
          background: "transparent",
          cursor: "pointer",
          textAlign: "left",
          fontFamily: THEME.font,
          fontSize: "12px",
          fontWeight: active ? "600" : "500",
          color: active ? THEME.accent : THEME.fg,
          boxSizing: "border-box",
        });

        const optLabel = document.createElement("span");
        optLabel.textContent = labelOfLocale(locCode);
        css(optLabel, { flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
        opt.appendChild(optLabel);

        const tickWrap = document.createElement("span");
        css(tickWrap, { width: "13px", flexShrink: "0", display: "inline-flex", justifyContent: "flex-end" });
        if (active) {
          const tick = lucideSvg([[{ d: "M20 6 9 17l-5-5" }]]);
          tick.setAttribute("stroke", THEME.accent);
          tick.setAttribute("stroke-width", "3");
          tick.style.cssText = "width:13px;height:13px;flex-shrink:0;pointer-events:none";
          tickWrap.appendChild(tick);
        }
        opt.appendChild(tickWrap);

        opt.addEventListener("mouseenter", () => { opt.style.background = THEME.bgHover; });
        opt.addEventListener("mouseleave", () => { opt.style.background = "transparent"; });
        opt.addEventListener("click", (cev) => {
          cev.stopPropagation();
          closeLangDrop();
          if (locCode !== currentLocale) {
            window.__h2fLocaleRequested = locCode;
            currentLocale = locCode;
            langText.textContent = labelOfLocale(locCode);
          }
        });
        langMenu.appendChild(opt);
      });

      const rect = langBtn.getBoundingClientRect();
      css(langMenu, { left: `${rect.left}px`, width: `${rect.width}px` });
      const spaceBelow = window.innerHeight - rect.bottom - 6 - 12;
      const spaceAbove = rect.top - 6 - 12;
      const openUp = spaceBelow < Math.min(300, spaceAbove);
      const maxH = Math.max(120, openUp ? spaceAbove : spaceBelow);
      css(langMenu, { maxHeight: `${Math.min(300, maxH)}px` });
      css(
        langMenu,
        openUp
          ? { top: "auto", bottom: `${window.innerHeight - rect.top + 6}px` }
          : { bottom: "auto", top: `${rect.bottom + 6}px` }
      );
      shadow.appendChild(langMenu);

      langOutside = (mev) => {
        const path = mev.composedPath ? mev.composedPath() : [];
        if (langMenu && path.includes(langMenu)) return;
        if (!path.includes(langBtn)) closeLangDrop();
      };
      document.addEventListener("mousedown", langOutside, true);
    });

    if (!config.localMode) {
      // Help & Support Section
      const helpSection = makeSection(t("setHelpSection", "Help & support"), { divider: false });
      scrollBody.appendChild(helpSection);

      const helpActions = [
        { label: t("setReportBug", "Report bug"), act: () => openDiagnosticsMail("Export to Figma — bug report") },
        { label: t("setFaq", "FAQs"), act: () => window.open(FAQ_URL, "_blank") },
        { label: t("setPrivacy", "Privacy"), act: () => window.open(PRIVACY_URL, "_blank") },
      ];
      const helpGrid = document.createElement("div");
      css(helpGrid, { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" });
      helpSection.appendChild(helpGrid);

      helpActions.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = item.label;
        css(btn, {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: "0",
          height: THEME.pillSize,
          padding: "0 6px",
          boxSizing: "border-box",
          border: `1px solid ${THEME.border}`,
          borderRadius: THEME.pillRadius,
          background: surfaceBg,
          color: THEME.fg,
          cursor: "pointer",
          fontFamily: THEME.font,
          fontSize: "11px",
          fontWeight: "500",
          transition: "background .1s",
        });
        const lbl = document.createElement("span");
        lbl.textContent = item.label;
        css(lbl, { minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
        btn.appendChild(lbl);
        btn.addEventListener("mouseenter", () => { btn.style.background = THEME.bgHover; });
        btn.addEventListener("mouseleave", () => { btn.style.background = surfaceBg; });
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          item.act();
        });
        helpGrid.appendChild(btn);
      });

      // Footer Rate Extension Pill
      const footer = document.createElement("div");
      css(footer, { flexShrink: "0", padding: "10px 12px", borderTop: `1px solid ${THEME.border}`, background: THEME.bg });
      const rateBtn = document.createElement("button");
      rateBtn.type = "button";
      rateBtn.className = "h2fRatePill";
      css(rateBtn, { height: THEME.pillSize, padding: "0 12px", fontFamily: THEME.font, fontSize: "12px", fontWeight: "600" });

      const rateLbl = document.createElement("span");
      rateLbl.className = "h2fRateLbl";
      rateLbl.textContent = t("setRateExtension", "Rate Extension");
      rateBtn.appendChild(rateLbl);

      const starSvg = document.createElementNS(SVG_NS, "svg");
      starSvg.setAttribute("viewBox", "0 0 24 24");
      starSvg.setAttribute("fill", THEME.accent);
      starSvg.setAttribute("stroke", THEME.accent);
      starSvg.setAttribute("stroke-width", "1.5");
      starSvg.setAttribute("stroke-linecap", "round");
      starSvg.setAttribute("stroke-linejoin", "round");
      starSvg.setAttribute("aria-hidden", "true");
      css(starSvg, { width: "18px", height: "18px", display: "block" });
      const starPath = document.createElementNS(SVG_NS, "path");
      starPath.setAttribute("d", STAR_PATH);
      starSvg.appendChild(starPath);
      rateBtn.appendChild(starSvg);
      rateBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        window.open(URLS.REVIEW, "_blank");
      });

      footer.appendChild(rateBtn);
      panel.appendChild(footer);
    }
    showInspectPanel();
  }

  NS.panels.renderSettingsPanel = renderSettingsPanel;
})();
