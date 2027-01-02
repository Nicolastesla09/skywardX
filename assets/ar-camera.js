/* SKY-259: iPhone-inspired Camera AR UI controller for SkywardX.
   Original geometric SVG icons (zero Apple icons/assets, zero emojis).
   Handles: AR overlay toggle, shutter flash + haptic + fly-to-thumbnail,
   opening #snap-sheet only when tapping thumbnail, Sun/Moon calibration button,
   VI/EN aria-labels, reduced-motion, and Android WebView honest save helper. */
(function (global) {
  "use strict";

  // Unified optical stroke weight (1.85px) across all camera & snap-sheet controls
  const ICONS = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 16.5h17"/><path d="M7.5 16.5a4.5 4.5 0 0 1 9 0"/><path d="M12 6.5v2M6.2 9.4l1.4 1.4M17.8 9.4l-1.4 1.4"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/></svg>',
    flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 10a7.8 7.8 0 0 0-13.2-3.5L4.5 8.5"/><path d="M4.5 4.5v4h4"/><path d="M4.5 14a7.8 7.8 0 0 0 13.2 3.5l1.8-2"/><path d="M19.5 19.5v-4h-4"/></svg>',
    ar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3.8l1.75 4.95L17.7 10.5l-4.95 1.75L11 17.2l-1.75-4.95L4.3 10.5l4.95-1.75L11 3.8Z" fill="currentColor" fill-opacity="0.18"/><circle cx="18.2" cy="5.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="17.8" cy="18.2" r="1.4" fill="currentColor" stroke="none"/></svg>',
    photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.8" cy="9.5" r="1.4" fill="currentColor" stroke="none"/><path d="M4.5 16.5l4.8-4.6 3.7 3.6 2.8-2.6 3.7 3.6"/></svg>',
  };

  // Monochrome geometric icons for #snap-sheet (zero OS emojis)
  const SNAP_ICONS = {
    camera: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 8.5A2.5 2.5 0 0 1 7 6h2l1.2-2h3.6L15 6h2a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 17 19H7a2.5 2.5 0 0 1-2.5-2.5v-8Z"/><circle cx="12" cy="12.5" r="3.2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 1 0-13 0c0 4.9 6.5 10.5 6.5 10.5Z"/><circle cx="12" cy="10" r="2.2"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11.5"/><path d="M7.5 8l4.5-4.5L16.5 8"/><path d="M5.5 13.5v4.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4.5"/></svg>',
    save: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v11"/><path d="M7.5 11.5L12 16l4.5-4.5"/><path d="M5.5 19.5h13"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l2.83-2.83a4 4 0 1 0-5.66-5.66L11.5 6.84"/><path d="M14 10a4 4 0 0 0-5.66 0l-2.83 2.83a4 4 0 1 0 5.66 5.66l1.33-1.33"/></svg>',
  };

  let overlayOn = true;
  let lastShot = null;   // { canvas, title, withPlace, link, url, dataUrl }
  let mounted = false;

  const $ = (id) => document.getElementById(id);
  const reducedMotion = () => {
    try { return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (_) { return false; }
  };

  function isNativeAndroid() {
    try {
      return !!(global.Capacitor && typeof global.Capacitor.isNativePlatform === "function" && global.Capacitor.isNativePlatform()
        && (!global.Capacitor.getPlatform || global.Capacitor.getPlatform() === "android"));
    } catch (_) {
      return false;
    }
  }

  function labelsFor(lang) {
    const en = lang === "en";
    return {
      close: en ? "Close camera" : "Đóng camera",
      cal: en ? "Align sky to Sun or Moon" : "Căn bầu trời theo Mặt Trời hoặc Mặt Trăng",
      reset: en ? "Reset alignment" : "Đặt lại góc căn",
      flip: en ? "Switch front and back camera" : "Đổi camera trước và sau",
      arOn: en ? "Hide AR sky overlay" : "Tắt lớp sao AR",
      arOff: en ? "Show AR sky overlay" : "Bật lớp sao AR",
      shutter: en ? "Take photo" : "Chụp ảnh",
      thumbEmpty: en ? "No photo taken yet" : "Chưa có ảnh chụp",
      thumbOpen: en ? "Open last captured photo" : "Mở ảnh vừa chụp",
      androidNoSave: en
        ? "Android app can't download directly yet. Tap Share to save to Photos."
        : "App Android chưa hỗ trợ tải trực tiếp. Hãy bấm Chia sẻ để lưu vào thư viện.",
    };
  }

  function syncLabels(lang) {
    const L = labelsFor(lang);
    const set = (id, text) => {
      const el = $(id);
      if (el) { el.setAttribute("aria-label", text); el.title = text; }
    };
    set("ar-x", L.close);
    set("ar-cal", L.cal);
    set("ar-reset", L.reset);
    set("ar-flip", L.flip);
    set("ar-shutter", L.shutter);
    const tg = $("ar-toggle");
    if (tg) {
      tg.setAttribute("aria-pressed", String(overlayOn));
      const txt = overlayOn ? L.arOn : L.arOff;
      tg.setAttribute("aria-label", txt);
      tg.title = txt;
    }
    const th = $("ar-thumb");
    if (th) {
      const has = !!lastShot;
      th.disabled = !has;
      th.classList.toggle("has-photo", has);
      const txt = has ? L.thumbOpen : L.thumbEmpty;
      th.setAttribute("aria-label", txt);
      th.title = txt;
    }
  }

  function setOverlay(on, lang) {
    overlayOn = !!on;
    const sh = $("phone-shell");
    if (sh) sh.classList.toggle("ar-overlay-off", !overlayOn);
    syncLabels(lang || document.documentElement.lang);
  }

  function triggerFlash() {
    const el = $("ar-flash");
    if (!el || reducedMotion()) return;
    el.classList.remove("is-flashing");
    void el.offsetWidth;
    el.classList.add("is-flashing");
  }

  function triggerHaptic() {
    if (reducedMotion()) return;
    try { if (navigator.vibrate) navigator.vibrate(18); } catch (_) {}
  }

  function flyThumbnail(dataUrl) {
    const shBtn = $("ar-shutter");
    const thBtn = $("ar-thumb");
    if (!shBtn || !thBtn || reducedMotion() || !dataUrl) return;
    const from = shBtn.getBoundingClientRect();
    const to = thBtn.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const img = document.createElement("img");
    img.src = dataUrl;
    img.className = "ar-fly-shot";
    img.alt = "";
    const w = Math.max(48, Math.min(76, from.width));
    img.style.width = w + "px";
    img.style.height = w + "px";
    img.style.left = (from.left + from.width * 0.5 - w * 0.5) + "px";
    img.style.top = (from.top + from.height * 0.5 - w * 0.5) + "px";
    img.style.transform = "translate3d(0,0,0) scale(1)";
    img.style.opacity = "0.96";
    document.body.appendChild(img);
    const dx = (to.left + to.width * 0.5) - (from.left + from.width * 0.5);
    const dy = (to.top + to.height * 0.5) - (from.top + from.height * 0.5);
    const scale = Math.max(0.2, to.width / w);
    const anim = img.animate([
      { transform: "translate3d(0,0,0) scale(1)", opacity: 0.96 },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(${scale})`, opacity: 0.85 },
    ], { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
    anim.onfinish = () => img.remove();
    setTimeout(() => { if (img.parentNode) img.remove(); }, 480);
  }

  function updateThumb(shot) {
    lastShot = shot || null;
    const thImg = $("ar-thumb-img");
    const thIcon = $("ar-thumb-icon");
    if (thImg) {
      if (lastShot && lastShot.dataUrl) {
        thImg.src = lastShot.dataUrl;
        thImg.hidden = false;
      } else {
        thImg.removeAttribute("src");
        thImg.hidden = true;
      }
    }
    if (thIcon) thIcon.style.display = lastShot && lastShot.dataUrl ? "none" : "";
    syncLabels(document.documentElement.lang);
  }

  function setAndroidNote(msg) {
    const sh = $("snap-sheet");
    const box = sh ? sh.querySelector(".snap-box") : null;
    if (!box) return;
    const saveBtn = $("snap-save");
    let note = $("snap-android-note");
    if (!msg) {
      if (note) note.hidden = true;
      if (saveBtn) saveBtn.classList.remove("snap-save-unavailable");
      return;
    }
    if (!note) {
      note = document.createElement("p");
      note.id = "snap-android-note";
      note.className = "snap-android-note";
      note.setAttribute("role", "status");
      box.appendChild(note);
    }
    note.textContent = msg;
    note.hidden = false;
    if (saveBtn) saveBtn.classList.add("snap-save-unavailable");
  }

  function mount(hooks) {
    if (mounted) return;
    mounted = true;
    const bar = $("ar-bar");
    if (!bar) return;

    // Ensure flash overlay sits inside #sky-stage
    const stage = $("sky-stage");
    if (stage && !$("ar-flash")) {
      const fl = document.createElement("div");
      fl.id = "ar-flash";
      fl.setAttribute("aria-hidden", "true");
      stage.appendChild(fl);
    }

    // Build clean iPhone-inspired Camera DOM keeping original button IDs (#ar-x, #ar-reset, #ar-flip)
    const arX = $("ar-x") || document.createElement("button");
    const arReset = $("ar-reset") || document.createElement("button");
    const arFlip = $("ar-flip") || document.createElement("button");
    for (const b of [arX, arReset, arFlip]) {
      b.type = "button";
      b.className = "ar-btn ar-glass-btn";
    }
    arX.id = "ar-x"; arX.innerHTML = ICONS.close;
    arReset.id = "ar-reset"; arReset.innerHTML = ICONS.reset;
    arFlip.id = "ar-flip"; arFlip.innerHTML = ICONS.flip;

    const arCal = document.createElement("button");
    arCal.id = "ar-cal"; arCal.type = "button"; arCal.className = "ar-btn ar-glass-btn"; arCal.innerHTML = ICONS.cal;

    const arToggle = document.createElement("button");
    arToggle.id = "ar-toggle"; arToggle.type = "button"; arToggle.setAttribute("aria-pressed", "true");
    arToggle.innerHTML = ICONS.ar + "<span>AR</span>";

    const arShutter = document.createElement("button");
    arShutter.id = "ar-shutter"; arShutter.type = "button";

    const arThumb = document.createElement("button");
    arThumb.id = "ar-thumb"; arThumb.type = "button"; arThumb.disabled = true;
    arThumb.innerHTML = `<span id="ar-thumb-icon" aria-hidden="true">${ICONS.photo}</span><img id="ar-thumb-img" alt="" hidden />`;

    const topBar = document.createElement("div");
    topBar.className = "ar-top-bar";
    const topRight = document.createElement("div");
    topRight.className = "ar-top-right";
    topRight.append(arCal, arReset);
    topBar.append(arX, topRight);

    const deck = document.createElement("div");
    deck.className = "ar-bottom-deck";
    const row = document.createElement("div");
    row.className = "ar-shutter-row";
    row.append(arThumb, arShutter, arFlip);
    deck.append(arToggle, row);

    bar.replaceChildren(topBar, deck);
    bar.setAttribute("role", "region");

    const h = hooks || {};
    arCal.addEventListener("click", () => { if (h.onCalibrate) h.onCalibrate(); });
    arToggle.addEventListener("click", () => setOverlay(!overlayOn, h.getLang ? h.getLang() : document.documentElement.lang));
    arShutter.addEventListener("click", () => {
      if (!h.onShutter) return;
      arShutter.classList.add("is-capturing");
      setTimeout(() => arShutter.classList.remove("is-capturing"), 140);
      triggerFlash();
      triggerHaptic();
      const shot = h.onShutter();
      if (shot) {
        updateThumb(shot);
        flyThumbnail(shot.dataUrl);
      }
    });
    arThumb.addEventListener("click", () => {
      if (lastShot && h.onOpenLast) h.onOpenLast(lastShot);
    });

    syncLabels(h.getLang ? h.getLang() : document.documentElement.lang);
  }

  const api = {
    mount,
    setOverlay,
    isOverlayOn: () => overlayOn,
    syncLabels,
    updateThumb,
    setAndroidNote,
    getLastShot: () => lastShot,
    isNativeAndroid,
    labelsFor,
    ICONS,
    SNAP_ICONS,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyARCamera = api;
})(typeof window !== "undefined" ? window : globalThis);
