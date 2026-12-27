/* SkyMySkyExport (SKY-210 C2): Privacy-first 9:16 / 16:9 PNG composer and Pro clip recorder.
   - Composites ONLY real sky canvases (WebGL + 2D overlay) — zero HUD, popups, camera feed, toasts, or account cards.
   - ALL personal details (name, date, place) are OFF by default (explicit opt-in toggles in preview modal).
   - Exact coordinates are NEVER drawn or embedded in metadata. Generic filename: "skywardx-sky.png".
   - Honest note: "Personal details hidden on image." (never claims mathematical anonymity from star positions).
   - Pro 8-10s clip gated by SkyLicense.can("clean_export"), with instant PNG fallback if MediaRecorder is unavailable,
     strict cleanup of tracks/blob URLs/timers/canvases, and AbortError-safe Web Share.
   Pure UMD: module.exports under Node, window.SkyMySkyExport in the browser. */
(function (global) {
  "use strict";

  const GENERIC_FILENAME = "skywardx-sky.png";
  const PRESETS = {
    "9:16": { width: 1080, height: 1920 },
    "16:9": { width: 1920, height: 1080 },
  };

  let modalEl = null;
  let activeUrl = "";
  let activeClipUrl = "";
  let activeRecorder = null;
  let activeStream = null;
  let activeTimer = 0;

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);

  function canCleanExport() {
    return !!(global.SkyLicense && global.SkyLicense.can && global.SkyLicense.can("clean_export"));
  }

  function defaultExportOptions() {
    return {
      preset: "9:16",
      includeName: false,
      includeDate: false,
      includePlace: false,
    };
  }

  function buildCaptionLines(st, opts, lang) {
    opts = Object.assign(defaultExportOptions(), opts || {});
    const lines = [];
    const title = st && st.kind === "birth"
      ? txt(lang, "Bầu trời lúc sinh", "Birth Sky")
      : st && st.kind === "compare"
        ? txt(lang, "Hai bầu trời (EQJ)", "Two Skies (EQJ)")
        : st && st.kind === "shared"
          ? txt(lang, "Khoảnh khắc chung", "A shared moment")
          : txt(lang, "Bầu trời của tôi", "My Sky");
    lines.push(title);

    // Strictly opt-in personal fields; exact coordinates are NEVER included.
    if (opts.includeName && opts.displayName) {
      lines.push(String(opts.displayName).slice(0, 48));
    }
    if (opts.includeDate && st && Number.isFinite(st.cursorMs)) {
      const tz = (st.observerOverride && st.observerOverride.tz) || (st.birthContext && st.birthContext.tz) || "UTC";
      try {
        lines.push(new Intl.DateTimeFormat(isVi(lang) ? "vi-VN" : "en-US", {
          timeZone: tz, year: "numeric", month: "short", day: "2-digit",
        }).format(new Date(st.cursorMs)));
      } catch (_) {
        lines.push(new Date(st.cursorMs).toISOString().slice(0, 10));
      }
    }
    if (opts.includePlace && st) {
      const place = (st.birthContext && st.birthContext.place) || (st.observerOverride && st.observerOverride.locName) || "";
      if (place) lines.push(String(place).replace(/\d+\.\d+[°]?/g, "").trim().slice(0, 48));
    }
    return {
      lines: lines.filter(Boolean),
      hasHiddenDetails: !opts.includeName || !opts.includeDate || !opts.includePlace,
      brand: canCleanExport() ? "" : "✦ SkywardX",
    };
  }

  function grabSkySourceCanvas() {
    if (typeof document === "undefined") return null;
    const E = global.SkyWebGLEngine;
    const gl = E && E.getCompositeSource ? E.getCompositeSource(true) : null;
    const c2 = document.getElementById("sky-canvas");
    const hasGl = gl && gl.width > 1 && gl.height > 1;
    const has2d = c2 && c2.width > 1 && c2.height > 1;
    if (!hasGl && !has2d) return null;
    const w = hasGl ? gl.width : c2.width;
    const h = hasGl ? gl.height : c2.height;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#07090F";
    ctx.fillRect(0, 0, w, h);
    // Intentionally NEVER draws #ar-video or HUD overlays into private export.
    if (hasGl) {
      try { ctx.drawImage(gl, 0, 0, w, h); } catch (_) {}
    }
    if (has2d) {
      try { ctx.drawImage(c2, 0, 0, w, h); } catch (_) {}
    }
    return out;
  }

  function composePrivatePng(st, opts, lang) {
    opts = Object.assign(defaultExportOptions(), opts || {});
    const size = PRESETS[opts.preset] || PRESETS["9:16"];
    const src = opts.sourceCanvas || grabSkySourceCanvas();
    const out = document.createElement("canvas");
    out.width = size.width;
    out.height = size.height;
    const ctx = out.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#07090F";
    ctx.fillRect(0, 0, size.width, size.height);

    if (src && src.width > 0 && src.height > 0) {
      // Center-crop cover so the main sky region fills the vertical/landscape frame cleanly.
      const scale = Math.max(size.width / src.width, size.height / src.height);
      const dw = src.width * scale;
      const dh = src.height * scale;
      ctx.drawImage(src, (size.width - dw) / 2, (size.height - dh) / 2, dw, dh);
    }

    // Subtle dark footer vignette for caption legibility
    const bandH = Math.round(size.height * 0.19);
    const grad = ctx.createLinearGradient(0, size.height - bandH, 0, size.height);
    grad.addColorStop(0, "rgba(7,9,15,0)");
    grad.addColorStop(1, "rgba(7,9,15,0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, size.height - bandH, size.width, bandH);

    const cap = buildCaptionLines(st, opts, lang);
    const pad = Math.round(size.width * 0.055);
    const titlePx = Math.round(size.width * (opts.preset === "16:9" ? 0.028 : 0.046));
    const subPx = Math.round(titlePx * 0.62);

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    let y = size.height - pad - (cap.lines.length > 1 ? subPx * (cap.lines.length - 1) * 1.35 : 0);
    ctx.font = `700 ${titlePx}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = "#F4F0E8";
    ctx.fillText(cap.lines[0] || "SkywardX", pad, y);

    ctx.font = `500 ${subPx}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "#CBD2DF";
    for (let i = 1; i < cap.lines.length; i++) {
      y += Math.round(subPx * 1.4);
      ctx.fillText(cap.lines[i], pad, y);
    }

    if (cap.brand) {
      ctx.font = `700 ${Math.round(subPx * 1.05)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = "#DFBC72";
      ctx.textAlign = "right";
      ctx.fillText(cap.brand, size.width - pad, size.height - pad);
    }

    return { canvas: out, width: size.width, height: size.height, filename: GENERIC_FILENAME, caption: cap };
  }

  function supportsMediaRecorder() {
    if (typeof window === "undefined") return false;
    if (typeof window.MediaRecorder === "undefined") return false;
    const c = document.createElement("canvas");
    return typeof c.captureStream === "function";
  }

  function cleanupClip() {
    if (activeTimer) { clearTimeout(activeTimer); activeTimer = 0; }
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try { activeRecorder.stop(); } catch (_) {}
    }
    activeRecorder = null;
    if (activeStream) {
      try { activeStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      activeStream = null;
    }
    if (activeClipUrl) {
      try { URL.revokeObjectURL(activeClipUrl); } catch (_) {}
      activeClipUrl = "";
    }
  }

  function recordProClip(st, opts, lang, callbacks) {
    callbacks = callbacks || {};
    if (!canCleanExport()) {
      if (callbacks.onLocked) callbacks.onLocked();
      return { ok: false, reason: "locked" };
    }
    if (!supportsMediaRecorder()) {
      if (callbacks.onFallbackPng) callbacks.onFallbackPng();
      return { ok: false, reason: "unsupported" };
    }
    cleanupClip();
    const durationMs = Math.min(12000, Math.max(8000, Number(opts && opts.durationMs) || 9000));
    const built = composePrivatePng(st, Object.assign({}, opts, { preset: (opts && opts.preset) || "9:16" }), lang);
    if (!built || !built.canvas) return { ok: false, reason: "no_canvas" };

    const recCanvas = built.canvas;
    let stream;
    try { stream = recCanvas.captureStream(24); } catch (_) {
      if (callbacks.onFallbackPng) callbacks.onFallbackPng();
      return { ok: false, reason: "capture_failed" };
    }
    activeStream = stream;
    const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    let mime = "";
    for (const m of mimeCandidates) {
      try { if (window.MediaRecorder.isTypeSupported(m)) { mime = m; break; } } catch (_) {}
    }
    let rec;
    try { rec = new window.MediaRecorder(stream, mime ? { mimeType: mime } : undefined); } catch (_) {
      cleanupClip();
      if (callbacks.onFallbackPng) callbacks.onFallbackPng();
      return { ok: false, reason: "recorder_failed" };
    }
    activeRecorder = rec;
    const chunks = [];
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime || "video/webm" });
      if (activeStream) {
        try { activeStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
        activeStream = null;
      }
      activeRecorder = null;
      if (activeTimer) { clearTimeout(activeTimer); activeTimer = 0; }
      activeClipUrl = URL.createObjectURL(blob);
      if (callbacks.onDone) callbacks.onDone({ url: activeClipUrl, blob, filename: "skywardx-clip.webm" });
    };
    rec.start(250);
    activeTimer = setTimeout(() => {
      if (activeRecorder && activeRecorder.state !== "inactive") {
        try { activeRecorder.stop(); } catch (_) {}
      }
    }, durationMs);
    return { ok: true, durationMs, cancel: cleanupClip };
  }

  async function shareOrSaveBlob(blob, filename, nav) {
    nav = nav || (typeof navigator !== "undefined" ? navigator : null);
    let file = null;
    try {
      if (blob && typeof File === "function") file = new File([blob], filename || GENERIC_FILENAME, { type: "image/png" });
    } catch (_) {}
    if (file && nav && nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: "SkywardX" });
        return { action: "shared" };
      } catch (e) {
        // AbortError must NEVER trigger an unwanted fallback download!
        if (e && e.name === "AbortError") return { action: "cancelled" };
      }
    }
    return { action: "save" };
  }

  function closeModal() {
    cleanupClip();
    if (activeUrl) {
      try { URL.revokeObjectURL(activeUrl); } catch (_) {}
      activeUrl = "";
    }
    if (modalEl) modalEl.hidden = true;
  }

  function openModal(st, lang) {
    if (typeof document === "undefined") return null;
    lang = lang || (global.state && global.state.lang) || "en";
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "mysky-export-modal";
      modalEl.className = "mysky-modal";
      modalEl.hidden = true;
      modalEl.setAttribute("role", "dialog");
      modalEl.setAttribute("aria-modal", "true");
      document.body.appendChild(modalEl);
    }

    const opts = defaultExportOptions();
    let lastBlob = null;

    const render = () => {
      modalEl.textContent = "";
      const card = document.createElement("div");
      card.className = "mysky-modal-card";

      const h = document.createElement("h3");
      h.style.cssText = "margin:0;font-size:17px;color:#dfbc72;font-weight:700";
      h.textContent = txt(lang, "📸 Xuất ảnh / clip riêng tư", "📸 Private Sky Export");
      card.appendChild(h);

      const note = document.createElement("p");
      note.style.cssText = "margin:0;font-size:12px;color:#cbd2df;line-height:1.4";
      note.textContent = txt(lang,
        "Đã ẩn thông tin cá nhân trên ảnh theo mặc định. Không đính kèm link thời gian sinh, không tọa độ chính xác, không ảnh camera.",
        "Personal details hidden on image by default. No birth-time links, no exact coordinates, no camera feed.");
      card.appendChild(note);

      const built = composePrivatePng(st, opts, lang);
      const previewWrap = document.createElement("div");
      previewWrap.style.cssText = "display:flex;justify-content:center;background:#07090f;border-radius:12px;overflow:hidden;border:1px solid rgba(244,240,232,0.16)";
      const img = document.createElement("img");
      img.alt = txt(lang, "Bản xem trước ảnh bầu trời", "Sky export preview");
      img.style.cssText = "max-height:280px;max-width:100%;object-fit:contain;display:block";
      if (built && built.canvas) {
        if (typeof built.canvas.toBlob === "function") {
          built.canvas.toBlob((blob) => {
            if (!blob) return;
            lastBlob = blob;
            if (activeUrl) URL.revokeObjectURL(activeUrl);
            activeUrl = URL.createObjectURL(blob);
            img.src = activeUrl;
          }, "image/png");
        } else {
          img.src = built.canvas.toDataURL("image/png");
        }
      }
      previewWrap.appendChild(img);
      card.appendChild(previewWrap);

      const presetRow = document.createElement("div");
      presetRow.className = "mysky-seg";
      ["9:16", "16:9"].forEach((pr) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mysky-btn" + (opts.preset === pr ? " is-active" : "");
        b.textContent = pr;
        b.addEventListener("click", () => { opts.preset = pr; render(); });
        presetRow.appendChild(b);
      });
      card.appendChild(presetRow);

      // Opt-in checkboxes (all OFF by default)
      const mkChk = (key, label) => {
        const w = document.createElement("label");
        w.style.cssText = "display:flex;flex-direction:row;align-items:center;gap:8px;min-height:44px;font-size:13px;cursor:pointer";
        const c = document.createElement("input");
        c.type = "checkbox";
        c.checked = !!opts[key];
        c.style.cssText = "width:20px;height:20px;min-height:20px;accent-color:#dfbc72";
        c.addEventListener("change", () => { opts[key] = c.checked; render(); });
        w.appendChild(c);
        const s = document.createElement("span");
        s.textContent = label;
        w.appendChild(s);
        card.appendChild(w);
      };
      mkChk("includeDate", txt(lang, "Hiện ngày (không có tọa độ)", "Include date (no coordinates)"));
      mkChk("includePlace", txt(lang, "Hiện tên thành phố ngắn", "Include short city name"));

      const status = document.createElement("p");
      status.style.cssText = "margin:0;font-size:12px;color:#f0ca7d";
      card.appendChild(status);

      const acts = document.createElement("div");
      acts.className = "mysky-seg";
      const dl = (url, name) => {
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      };

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "mysky-btn is-gold";
      saveBtn.textContent = txt(lang, "⬇ Lưu PNG", "⬇ Save PNG");
      saveBtn.addEventListener("click", () => {
        const url = activeUrl || (built && built.canvas ? built.canvas.toDataURL("image/png") : "");
        if (url) dl(url, GENERIC_FILENAME);
      });

      const shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "mysky-btn";
      shareBtn.textContent = txt(lang, "📤 Chia sẻ", "📤 Share");
      shareBtn.addEventListener("click", async () => {
        const res = await shareOrSaveBlob(lastBlob, GENERIC_FILENAME);
        if (res.action === "save") saveBtn.click();
      });

      const clipBtn = document.createElement("button");
      clipBtn.type = "button";
      clipBtn.className = "mysky-btn";
      clipBtn.textContent = canCleanExport()
        ? txt(lang, "🎬 Clip 9s (Pro)", "🎬 9s Clip (Pro)")
        : txt(lang, "🔒 Clip 9s (Pro)", "🔒 9s Clip (Pro)");
      clipBtn.addEventListener("click", () => {
        const r = recordProClip(st, opts, lang, {
          onLocked: () => {
            if (global.SkyMySkyOverlayHost && global.SkyMySkyOverlayHost.openPro) global.SkyMySkyOverlayHost.openPro();
          },
          onFallbackPng: () => {
            status.textContent = txt(lang, "Thiết bị không hỗ trợ quay MediaRecorder — hãy lưu PNG ngay.", "MediaRecorder unavailable on this device — use Save PNG.");
          },
          onDone: (info) => {
            status.textContent = txt(lang, "Đã tạo clip! Sẵn sàng tải xuống.", "Clip ready to download.");
            dl(info.url, info.filename);
          },
        });
        if (r.ok) status.textContent = txt(lang, "Đang ghi clip…", "Recording clip…");
      });

      const clBtn = document.createElement("button");
      clBtn.type = "button";
      clBtn.className = "mysky-btn";
      clBtn.textContent = txt(lang, "Đóng", "Close");
      clBtn.addEventListener("click", closeModal);

      acts.appendChild(saveBtn);
      acts.appendChild(shareBtn);
      acts.appendChild(clipBtn);
      acts.appendChild(clBtn);
      card.appendChild(acts);
      modalEl.appendChild(card);
    };

    render();
    modalEl.hidden = false;
    return modalEl;
  }

  const api = {
    GENERIC_FILENAME,
    PRESETS,
    defaultExportOptions,
    buildCaptionLines,
    composePrivatePng,
    supportsMediaRecorder,
    recordProClip,
    cleanupClip,
    shareOrSaveBlob,
    openModal,
    closeModal,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkyExport = api;
})(typeof window !== "undefined" ? window : globalThis);
