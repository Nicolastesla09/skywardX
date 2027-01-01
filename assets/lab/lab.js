/* SKY-200: The lab shell — 6 experiments, silky damped camera, hysteresis quality guard (floor 0.72),
   sRGB customDraw support for Point Nemo, keyboard forwarding, and bilingual VI/EN audio narration bar.
   SKY-224: full view, the story as film subtitles, and a quieter shell. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, FX = window.LabFX, $ = (id) => document.getElementById(id);
  const Q = new URLSearchParams(location.search);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} },
  };
  // Order: drop, orbit, hole, dyson, worm, fast
  const LIST = [
    window.LabGround[0],
    window.LabGround[1],
    window.LabBent[0],
    window.LabDyson,
    window.LabWorm,
    window.LabCosmosFlight,
    window.LabShip,
  ].filter(Boolean);

  const low = K.tier === 0;
  let lang = Q.get("lang") || store.get("skyward_lang_v1") || "vi";
  if (lang !== "en") lang = "vi";

  const TX = {
    vi: { h: "Thí nghiệm", life: "Vòng đời", home: "Về màn chính SkywardX", sky: "Màn chính", load: "Đang dựng thí nghiệm…", fail: "Máy này không mở được cảnh 3D.", fold: "Thu gọn hoặc mở bảng", mod: "Tính theo công thức thật", hyp: "Giả thuyết", pause: "Tạm dừng", play: "Tiếp tục", mute: "Tắt tiếng", unmute: "Bật tiếng", close: "Đóng kể chuyện", hear: "Nghe kể chuyện", stop: "Dừng kể chuyện", prev: "Chương trước", next: "Chương sau", narLang: "Ngôn ngữ kể chuyện", chapters: "Các chương", speed: "Tốc độ", seek: "Vị trí trong câu chuyện", full: "Toàn màn hình", exit: "Thoát toàn màn hình", more: "Thêm tuỳ chọn", pick: "Chọn thí nghiệm", ui: "Giao diện", basic: "Cơ bản", pro: "Đầy đủ", red: "Chế độ đêm đỏ", language: "Ngôn ngữ", langName: "Tiếng Việt" },
    en: { h: "Experiments", life: "Life cycles", home: "Back to the SkywardX home screen", sky: "Home", load: "Setting up the experiment…", fail: "This device cannot open the 3D scene.", fold: "Fold or open the panel", mod: "Computed from the real formulas", hyp: "Hypothesis", pause: "Pause", play: "Resume", mute: "Mute", unmute: "Unmute", close: "Close the story", hear: "Hear the story", stop: "Stop the story", prev: "Previous chapter", next: "Next chapter", narLang: "Story language", chapters: "Chapters", speed: "Speed", seek: "Position in the story", full: "Full screen", exit: "Leave full screen", more: "More options", pick: "Choose an experiment", ui: "Interface", basic: "Basic", pro: "Full", red: "Red night vision", language: "Language", langName: "English" },
  };
  const X = () => TX[lang];
  const say = (o) => (o == null ? "" : typeof o === "string" ? o : o[lang]);
  const num = (v, d) => (Number.isFinite(v) ? v : 0).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });

  /* SKY-226: the life cycles, listed beside the experiments: four films and the life of one star (in the app) */
  const LIFE = [
    { id: "universe", name: { vi: "Vũ trụ", en: "The universe" }, icon: "M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3" },
    { id: "sun", name: { vi: "Mặt Trời", en: "The Sun" }, icon: "M16 12a4 4 0 11-8 0 4 4 0 018 0zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" },
    { id: "earth", name: { vi: "Trái Đất", en: "The Earth" }, icon: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" },
    { id: "collide", name: { vi: "Ngân Hà và Andromeda", en: "Milky Way and Andromeda" }, icon: "M14 9a5 5 0 11-8 4M6 13c-2 0-3-1-3-2M10 15a5 5 0 118-4M18 11c2 0 3 1 3 2" },
    { id: "star", name: { vi: "Một ngôi sao", en: "One star" }, icon: "M12 3l2.4 6.2 6.6.4-5.1 4.2 1.7 6.4L12 16.6l-5.6 3.6 1.7-6.4L3 9.600l6.600-.4z" },
  ];
  const lifeHref = (id) => (id === "star" ? "./index.html?life=1" : "./films.html?film=" + id + "&from=lab");

  const S = { yaw: 0, pitch: 0, zoom: 1, yawCur: 0, pitchCur: 0, zoomCur: 1, cur: null, set: null, t: 0, frames: 0 };
  let cam3 = null, last = 0, slow = 0, job = 0;

  const Snd = {
    c: null,
    wake() {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A || store.get("skyward_film_sound") === "0") return;
      if (this.c) { this.c.resume(); return; }
      this.c = new A();
    },
    tone(a, b, v, l, type) {
      const c = this.c; if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(a, t);
      o.frequency.exponentialRampToValueAtTime(b, t + l);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + l);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + l + 0.05);
    },
    thud(k) { this.tone(130, 34, 0.5 * k, 0.45); },
    whoosh() { this.tone(180, 620, 0.06, 0.5, "triangle"); },
  };

  const NAR_KEY = "skyward_lab_nar_mode", MODES = ["vi", "en", "both"];
  const body = document.body;
  const phone = () => innerWidth < 900 || innerHeight <= 500;

  /* ---------- full view: the scene alone, with the story over it ---------- */
  let full = false, storyFull = false, nativeWas = false, idleTimer = 0;
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const quietly = (fn, self, arg) => {
    try { const p = fn.call(self, arg); if (p && p.catch) p.catch(() => {}); } catch (_) {}
  };
  function goNative() {
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    // without a user gesture the browser would refuse; the class alone still gives a clean scene
    if (!req || fsElement() || (navigator.userActivation && !navigator.userActivation.isActive)) return;
    quietly(req, el, { navigationUI: "hide" });
  }
  function endNative() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit && fsElement()) quietly(exit, document);
  }
  function sleep() {
    if (!full) return;
    const a = document.activeElement;
    const held = a && a.matches && a.matches("#full-exit:focus-visible, #full-home:focus-visible, #narration :focus-visible");
    if (held || drag || (speed && speed.open) || (narration && narration.state.active && narration.state.paused)) { idleTimer = setTimeout(sleep, 3000); return; }
    body.classList.add("idle");
  }
  function wake() {
    body.classList.remove("idle");
    clearTimeout(idleTimer);
    if (full) idleTimer = setTimeout(sleep, 3000);
  }
  function setFull(on, byStory) {
    if (on === full) return;
    const a = document.activeElement, keyboard = !!(a && a !== body && a.matches && a.matches(":focus-visible"));
    full = on;
    storyFull = on && !!byStory;
    body.classList.toggle("full", on);
    $("btn-full").setAttribute("aria-pressed", String(on));
    closeMenus();
    if (on) {
      goNative();
      if (keyboard) $(byStory ? "nar-pause" : "full-exit").focus();
    } else {
      nativeWas = false;
      endNative();
      if (narration && narration.state.active && phone()) fold(true);
      if (keyboard) $("btn-full").focus();
    }
    wake();
    dock();
    fit();
    size();
  }
  for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, () => {
    if (fsElement()) { if (full) nativeWas = true; else endNative(); }
    else if (nativeWas) { nativeWas = false; setFull(false); }
    size();
  });

  /* ---------- the player ---------- */
  // Outside full view the captions stand beside (or above) the panel, never on it.
  function dock() {
    const n = $("narration"), s = n.style;
    const box = full || n.hidden ? null : panelBox();
    n.classList.toggle("docked", !full);
    let left = 0, right = 0, bottom = 0;
    if (box) {
      if (tall()) bottom = innerHeight - box.top;
      else if (box.left + box.width / 2 > innerWidth / 2) right = innerWidth - box.left;
      else left = box.right;
    }
    const want = [left, right, bottom].map((v) => (v ? Math.round(v) + "px" : ""));
    if (s.left !== want[0]) s.left = want[0];
    if (s.right !== want[1]) s.right = want[1];
    if (s.bottom !== want[2]) s.bottom = want[2];
  }

  // A long pair of sentences gets smaller type, so the captions never climb over the scene.
  // Docked beside an open sheet, the line that is not being spoken gives way if there is still no room.
  function fit() {
    const n = $("narration");
    n.style.fontSize = "";
    n.classList.remove("tight");
    if (n.hidden) return;
    const limit = full
      ? innerHeight * (tall() ? 0.3 : 0.38) - 18 // room for the hairline under the text
      : innerHeight - (parseFloat(n.style.bottom) || 0) - (body.classList.contains("has-flight-hud") ? 128 : 60) - 56; // top bar or flight numbers, and the controls
    let size = parseFloat(getComputedStyle(n).fontSize);
    while (size > 13 && $("nar-cap").offsetHeight > limit) n.style.fontSize = (size -= 0.5) + "px";
    if ($("nar-cap").offsetHeight > limit) n.classList.add("tight");
  }

  /* SKY-233: the time line is one slider. A segment for each chapter, as long as the chapter takes to tell. */
  const N = window.LabNarration;
  let progressKey = "", told = "", line = null, drag = null, speed = null;
  function buildLine(script, ns, ui) {
    const el = $("nar-progress"), tl = N.timeline(script, ns.mode), spans = [];
    for (const p of tl.parts) (spans[p.index] || (spans[p.index] = [p.a, p.b]))[1] = p.b;
    const segs = spans.map(([a, b]) => {
      const e = document.createElement("span");
      e.className = "seg";
      e.style.flexGrow = (b - a).toFixed(3);
      e.append(document.createElement("i"));
      return e;
    });
    const thumb = document.createElement("b");
    el.replaceChildren(...segs, thumb);
    el.setAttribute("aria-valuemax", String(Math.round(tl.total)));
    line = { tl, spans, segs, thumb, titles: script.map((ch, i) => (ch.title ? ch.title[ui] : String(i + 1))), boxes: null, drawn: "", said: "" };
  }
  const chapterAt = (sec) => { let i = 0; while (i + 1 < line.spans.length && line.spans[i + 1][0] <= sec) i++; return i; };
  // where the segments lie; measured again only when the bar changes size
  function boxes() {
    if (!line.boxes && $("nar-progress").offsetWidth) line.boxes = line.segs.map((e) => [e.offsetLeft, e.offsetWidth]);
    return line.boxes;
  }
  if (window.ResizeObserver) new ResizeObserver(() => { if (line) { line.boxes = null; line.drawn = ""; } }).observe($("nar-progress"));
  // every frame: only transforms change, no text is laid out
  function paintLine(sec) {
    const box = line && boxes();
    if (!box) return;
    const i = chapterAt(sec), [a, b] = line.spans[i], f = K.clamp((sec - a) / (b - a), 0, 1), x = box[i][0] + f * box[i][1];
    const drawn = i + " " + x.toFixed(1);
    if (drawn === line.drawn) return;
    line.drawn = drawn;
    line.segs.forEach((e, j) => {
      e.firstChild.style.transform = `scaleX(${j < i ? 1 : j > i ? 0 : f.toFixed(4)})`;
      if (j === i) e.setAttribute("aria-current", "step"); else e.removeAttribute("aria-current");
    });
    line.thumb.style.transform = `translateX(${x.toFixed(1)}px)`;
    const said = Math.floor(sec) + " " + i;
    if (said === line.said) return;
    line.said = said;
    const el = $("nar-progress"), time = N.clock(sec) + " / " + N.clock(line.tl.total);
    el.setAttribute("aria-valuenow", String(Math.floor(sec)));
    el.setAttribute("aria-valuetext", line.titles[i] + ", " + time);
  }

  // while a finger is on the line the scene follows, a chapter at most every 120 ms
  function follow(index) {
    drag.want = index;
    if (drag.timer) return;
    const d = drag, show = () => {
      d.timer = 0;
      if (drag !== d || d.want === d.shown) return;
      d.shown = d.want;
      d.at = performance.now();
      const ch = (N.SCRIPTS[narration.state.scriptId] || [])[d.shown];
      if (ch && S.set && typeof S.set.onChapter === "function") S.set.onChapter(ch);
    };
    const wait = 120 - (performance.now() - d.at);
    if (wait <= 0) show(); else d.timer = setTimeout(show, wait);
  }
  // the caption of the sentence under the finger
  function preview(p) {
    const ns = narration.state, ch = (N.SCRIPTS[ns.scriptId] || [])[p.index];
    const lg = ns.mode === "both" ? ["vi", "en"][p.part] : ns.mode;
    updateNarrationBar(Object.assign(ns, { index: p.index, line: p.line, part: p.part, title: ch.title, src: ch.src, textVi: ch.vi[p.line], textEn: ch.en[p.line], text: ch[lg][p.line], speakingLang: lg, preview: true }));
  }
  function endDrag() {
    const d = drag;
    if (!d) return null;
    drag = null;
    clearTimeout(d.timer);
    body.classList.remove("peek");
    $("nar-progress").classList.remove("dragging");
    return d;
  }
  if (N) N.scrubber($("nar-progress"), {
    begin() {
      if (!narration.state.active || !line) return false;
      const ns = narration.state, el = $("nar-progress");
      // from a quiet full view the buttons come back after the finger leaves, so the line does not move under it
      if (body.classList.contains("idle")) body.classList.add("peek");
      drag = { from: [ns.index, ns.line, ns.part], shown: ns.index, want: ns.index, at: 0, timer: 0, part: null, left: el.getBoundingClientRect().left };
      el.classList.add("dragging");
      line.boxes = null;
      narration.hold();
    },
    at(clientX) {
      const box = drag && boxes();
      if (!box) return;
      const x = clientX - drag.left;
      let i = 0;
      while (i + 1 < box.length && box[i + 1][0] <= x) i++;
      const [a, b] = line.spans[i], sec = Math.min(b - 0.001, a + K.clamp((x - box[i][0]) / box[i][1], 0, 1) * (b - a));
      const p = N.find(line.tl, sec);
      if (p !== drag.part) { drag.part = p; preview(p); follow(p.index); }
      paintLine(sec);
      // the time stands beside the chapter's name, clear of the finger and of the words
      put($("nar-title"), line.titles[p.index] + " · " + N.clock(sec) + " / " + N.clock(line.tl.total));
    },
    end(cancelled) {
      const d = endDrag();
      if (!d || !narration.state.active) return;
      // the story goes on from the sentence let go on; a touch taken away by the system changes nothing
      if (!cancelled && d.part) narration.goTo(d.part.index, d.part.line, d.part.part);
      else if (d.shown !== d.from[0]) narration.goTo(...d.from);
      else narration.release();
      updateNarrationBar(narration.state);
      wake();
    },
  });
  $("nar-progress").addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
    if (!line || !narration || !narration.state.active || (!by && e.key !== "Home" && e.key !== "End")) return;
    e.preventDefault();
    e.stopPropagation();
    const parts = line.tl.parts, ns = narration.state;
    const now = parts.findIndex((p) => p.index === ns.index && p.line === ns.line && p.part === ns.part);
    let i = e.key === "Home" ? 0 : e.key === "End" ? parts.length - 1 : parts.indexOf(N.find(line.tl, narration.position() + by));
    if (by && i === now) i = K.clamp(now + Math.sign(by), 0, parts.length - 1); // a sentence longer than five seconds
    narration.goTo(parts[i].index, parts[i].line, parts[i].part);
  });

  function updateNarrationBar(ns) {
    const box = $("narration");
    if (!ns || !ns.active) { box.hidden = true; endDrag(); if (speed) speed.close(); return; }
    if (drag && !ns.preview) return;
    box.hidden = false;
    const both = ns.mode === "both", ui = both ? lang : ns.mode;
    box.classList.toggle("both", both);
    put($("nar-title"), ns.title ? ns.title[ui] : "");
    put($("nar-text"), both ? ns.textVi : ns.text);
    $("nar-text2").hidden = !both;
    put($("nar-text2"), both ? ns.textEn : "");
    $("nar-text").classList.toggle("dim", both && ns.speakingLang !== "vi");
    $("nar-text2").classList.toggle("dim", ns.speakingLang !== "en");
    for (const id of ["nar-text", "nar-text2"]) $(id).setAttribute("aria-live", ns.preview || (ns.speech && !ns.muted) ? "off" : "polite");
    put($("nar-src"), ns.src ? ns.src[ui] : "");

    const script = window.LabNarration.SCRIPTS[ns.scriptId] || [];
    const key = ns.scriptId + ui + ns.mode;
    if (key !== progressKey) {
      progressKey = key;
      buildLine(script, ns, ui);
    }
    $("nar-progress").setAttribute("aria-label", X().seek);
    if (speed) speed.paint();

    const label = (id, text) => { $(id).setAttribute("aria-label", text); $(id).title = text; };
    $("nar-pause").toggleAttribute("data-paused", ns.paused);
    label("nar-pause", ns.paused ? X().play : X().pause);
    $("nar-mute").toggleAttribute("data-muted", ns.muted);
    label("nar-mute", ns.muted ? X().unmute : X().mute);
    label("nar-prev", X().prev);
    label("nar-next", X().next);
    label("nar-close", X().close);
    put($("nar-lang"), both ? "VI+EN" : ns.mode.toUpperCase());
    $("nar-lang").setAttribute("aria-label", X().narLang + ": " + $("nar-lang").textContent);
    $("nar-next").disabled = ns.index >= ns.total - 1;
    dock();
    fit();
    if (!ns.preview) paintLine(narration ? narration.position() : 0);
  }

  const narration = window.LabNarration
    ? window.LabNarration.createEngine({
      sound: Snd,
      onState: (ns) => {
        const was = told;
        told = ns.active ? ns.scriptId + ns.paused : "";
        updateNarrationBar(ns);
        if (!was && told) { wake(); setFull(true, true); }
        else if (was && !told && storyFull) setFull(false);
        if (was !== told) {
          if (full) wake();
          if (S.set && ns.scriptId === (S.set.story ? S.set.story() : S.cur && S.cur.id)) panel();
        }
      },
      onChapter: (ch) => { if (S.set && typeof S.set.onChapter === "function") S.set.onChapter(ch); },
    })
    : null;

  if (narration) {
    narration.setRate(N.rateOf(store.get(N.RATE_KEY)));
    speed = N.speedMenu($("nar-rate"), {
      rate: () => narration.state.rate,
      pick: (r) => { store.set(N.RATE_KEY, String(r)); narration.setRate(r); speed.paint(); wake(); },
      words: () => ({ lang, speed: X().speed }),
    });
  }

  $("nar-lang").onclick = () => {
    if (!narration) return;
    const mode = MODES[(MODES.indexOf(narration.state.mode) + 1) % MODES.length];
    store.set(NAR_KEY, mode);
    narration.setMode(mode);
  };
  $("nar-mute").onclick = () => narration && narration.setMuted(!narration.state.muted);
  $("nar-pause").onclick = () => narration && narration.togglePause();
  $("nar-prev").onclick = () => narration && narration.prev();
  $("nar-next").onclick = () => narration && narration.next();
  $("nar-close").onclick = () => narration && narration.stop();

  const telling = (id) => !!narration && narration.state.active && narration.state.scriptId === id;
  function story(id) {
    if (!narration) return;
    if (telling(id)) narration.stop();
    else narration.start(id, MODES.includes(store.get(NAR_KEY)) ? store.get(NAR_KEY) : lang);
  }

  const ctx = {
    inv: { value: new T.Matrix4() },
    low,
    sound: Snd,
    narration,
    viewShift: 0, // pixels the picture is moved up to stay clear of the sheet and captions
    storyButton: (id) => {
      const k = telling(id) ? "stop" : "hear";
      return { type: "btn", label: { vi: TX.vi[k], en: TX.en[k] }, act: () => story(id) };
    },
    say,
    lang: () => lang,
    // SKY-229: a new place for the eye: no glide from the old one
    cut: () => { camSnap = true; S.yaw = S.pitch = S.yawCur = S.pitchCur = 0; S.zoom = S.zoomCur = 1; },
    refresh: (light) => { if (light) numbers(); else panel(); },
  };

  /* Smooth damped camera controller */
  const atCur = new T.Vector3(), atTgt = new T.Vector3();
  const eu = new T.Euler(), tmp = new T.Vector3(), rot = new T.Matrix4();
  const tall = () => innerHeight > innerWidth;
  let camDistCur = 12, camFovCur = 46, camSnap = true, lastDt = 0.016;
  let offX = 0, offY = 0, freeCur = 1;

  const boxOf = (id) => {
    const e = $(id);
    if (!e || e.hidden) return null;
    const r = e.getBoundingClientRect();
    return r.width && r.height ? r : null;
  };
  const panelBox = () => boxOf("panel");

  // How much of the screen the panel and the captions take; the picture glides to the free part.
  function inset() {
    const w = innerWidth, h = innerHeight, box = panelBox(), cap = boxOf("narration");
    const capH = cap ? Math.max(0, h - cap.top) : 0;
    let x = 0, y, free;
    if (tall()) {
      const covered = Math.min(h * 0.6, Math.max(box ? Math.min(box.height, h * 0.5) : 0, capH));
      y = covered ? covered / 2 - (box ? 22 : 0) : 0;
      free = w / Math.max(120, h - covered);
    } else {
      x = box ? (w - box.left) / 2 : 0;
      y = capH / 2;
      free = box ? Math.max(180, box.left) / h : w / h;
    }
    if (camSnap) { offX = x; offY = y; freeCur = free; }
    else {
      offX = FX.damp(offX, x, 6, lastDt);
      offY = FX.damp(offY, y, 6, lastDt);
      freeCur = FX.damp(freeCur, free, 6, lastDt);
    }
    ctx.viewShift = offY;
  }

  function view(v) {
    const c = cam3.cam, w = innerWidth, h = innerHeight;
    const targetFov = Math.min(100, v.fov * (tall() ? 1.18 : 1) * (v.look ? Math.sqrt(S.zoomCur) : 1));
    camFovCur = camSnap ? targetFov : FX.damp(camFovCur, targetFov, 7, lastDt);
    c.fov = camFovCur;
    c.near = 0.05;
    c.far = 2000;
    const lift = !tall() && !v.look && panelBox() ? -14 : 0;
    c.setViewOffset(w, h, Math.round(offX), Math.round(offY + lift), w, h);

    if (v.look) {
      c.position.set(0, 0, 0);
      c.quaternion.setFromEuler(eu.set(K.clamp(v.pitch + S.pitchCur, -1.5, 1.5), v.yaw + S.yawCur, 0, "YXZ"));
    } else {
      const targetDist = K.clamp(v.dist * S.zoomCur * Math.min(2.1, Math.max(1, 1.25 / freeCur) * (tall() ? 1.25 : 1)), v.min, v.max);
      atTgt.set(v.at[0], v.at[1], v.at[2]);
      if (camSnap) {
        atCur.copy(atTgt);
        camDistCur = targetDist;
      } else {
        atCur.x = FX.damp(atCur.x, atTgt.x, 7.5, lastDt);
        atCur.y = FX.damp(atCur.y, atTgt.y, 7.5, lastDt);
        atCur.z = FX.damp(atCur.z, atTgt.z, 7.5, lastDt);
        camDistCur = FX.damp(camDistCur, targetDist, 7.5, lastDt);
      }
      const p = K.clamp(v.pitch + S.pitchCur, v.floor != null ? -0.2 : -1.5, 1.5);
      const y = v.yaw + S.yawCur;
      c.position.set(
        atCur.x + camDistCur * Math.sin(y) * Math.cos(p),
        atCur.y + camDistCur * Math.sin(p),
        atCur.z + camDistCur * Math.cos(y) * Math.cos(p)
      );
      if (v.floor != null) c.position.y = Math.max(v.floor, c.position.y);
      c.lookAt(atCur);
      c.__d = camDistCur; // where the camera gathers frames from
    }
    camSnap = false;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    rot.copy(c.matrixWorldInverse).setPosition(0, 0, 0);
    ctx.inv.value.multiplyMatrices(c.projectionMatrix, rot).invert();
  }

  const tags = [];
  function labels() {
    const list = (S.set && S.set.labels) || [];
    while (tags.length < list.length) {
      const e = document.createElement("span");
      e.className = "tag";
      $("tags").appendChild(e);
      tags.push(e);
    }
    // labels never sit on the panel, the tracker, the captions or the exit button
    const covers = ["panel", "flight-hud", "orbit-pip", "legend", "narration", "full-home", "full-exit"].map(boxOf).filter(Boolean);
    if (full && body.classList.contains("idle") && covers.length && boxOf("full-exit")) covers.splice(-2);
    const used = [];
    tags.forEach((e, i) => {
      const l = list[i];
      if (!l) { e.hidden = true; return; }
      tmp.copy(l[0]); tmp.y += l[1]; tmp.project(cam3.cam);
      let x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (0.5 - tmp.y * 0.5) * innerHeight;
      const fits = (x, y) => tmp.z < 1 && x > 30 && x < innerWidth - 40 && y > (full ? 30 : 62) && y < innerHeight
        && !covers.some((b) => x > b.left - 44 && x < b.right + 20 && y > b.top - 8 && y < b.bottom + 28);
      if (l[3] === false && !fits(x, y)) {
        // On short screens the HUD can occupy the space above the orbit marker.
        const offset = [[0, 42], [56, 18], [-56, 18], [0, 66]].find(([dx, dy]) => fits(x + dx, y + dy));
        if (offset) { x += offset[0]; y += offset[1]; }
      }
      const ok = fits(x, y);
      e.hidden = !ok;
      if (ok) {
        while (used.some((u) => Math.abs(u[0] - x) < 160 && Math.abs(u[1] - y) < 26)) y -= 26;
        used.push([x, y]);
        const s = say(l[2]);
        if (e.textContent !== s) e.textContent = s;
        e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    });
  }

  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  function numbers() {
    if (!S.set) return;
    const r = S.set.read(num);
    put($("big"), say(r.big));
    put($("why"), say(r.why));
    const box = $("lines"), key = r.lines.length;
    if (box.childElementCount !== key * 2) {
      box.replaceChildren(...r.lines.flatMap(() => [document.createElement("dt"), document.createElement("dd")]));
    }
    r.lines.forEach(([a, b], i) => {
      const d = box.children[i * 2];
      put(d, say(a));
      d.className = b ? "" : "all";
      put(box.children[i * 2 + 1], b);
    });
    legend();
    if (typeof S.set.updateHud === "function") S.set.updateHud(num, S.t);
  }

  /* SKY-229: an experiment made of several stations shows them as a strip that stays when the panel is folded,
     and may hang a colour scale beside the scene */
  let strip = "", scale = "";
  function stations() {
    const s = S.set.stations, box = $("stations");
    box.hidden = !s;
    if (!s) { strip = ""; return; }
    if (strip !== lang + S.cur.id) {
      strip = lang + S.cur.id;
      box.setAttribute("aria-label", say(S.cur.name));
      box.replaceChildren(...s.list.map(([id, name]) => {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.station = id; b.textContent = say(name);
        b.onclick = () => { Snd.wake(); if (narration) narration.stop(); s.set(id); };
        return b;
      }));
    }
    for (const b of box.children) {
      const on = b.dataset.station === s.get();
      if (on && b.getAttribute("aria-pressed") !== "true") box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2 });
      b.setAttribute("aria-pressed", String(on));
    }
  }
  function legend() {
    const g = S.set.legend && S.set.legend(), box = $("legend"), key = g ? lang + JSON.stringify(g) : "";
    if (key === scale) return;
    scale = key;
    box.hidden = !g;
    if (!g) return;
    put(box.children[0], say(g.title));
    box.children[1].style.background = g.css;
    box.children[2].replaceChildren(...g.ticks.map((t) => { const e = document.createElement("span"); e.textContent = t; return e; }));
  }

  let shape = "";
  function panel() {
    if (!S.set) return;
    stations();
    const C = S.set.controls();
    const key = lang + S.cur.id + C.map((c) => c.type + (c.proOnly ? "P" : "") + (c.options ? c.options.map((o) => o[0]).join() : "")).join("|");
    const box = $("ctl");
    put($("kind"), X()[S.cur.kind]);
    $("kind").className = S.cur.kind;
    if (key !== shape) {
      shape = key;
      box.replaceChildren();
      let acts = null;
      for (const c of C) {
        if (c.type === "btn") {
          if (!acts) { acts = document.createElement("div"); acts.className = "acts"; box.append(acts); }
          const b = document.createElement("button"); b.type = "button";
          if (c.main) b.className = "main";
          if (c.proOnly) b.classList.add("ux-advanced-only");
          acts.append(b); c.el = b; continue;
        }
        acts = null;
        if (c.type === "specs") {
          const card = document.createElement("div");
          card.className = "spec-card" + (c.proOnly ? " ux-advanced-only" : "");
          const sum = document.createElement("p"); sum.className = "spec-summary";
          const grid = document.createElement("div"); grid.className = "spec-grid ux-advanced-only";
          card.append(sum, grid);
          box.append(card); c.el = card; continue;
        }
        const d = document.createElement(c.type === "check" ? "label" : "div");
        d.className = (c.type === "check" ? "chk" : "row") + (c.proOnly ? " ux-advanced-only" : "");
        if (c.type === "check") {
          const i = document.createElement("input"), s = document.createElement("span");
          i.type = "checkbox"; d.append(i, s);
        } else {
          const s = document.createElement("span"), a = document.createElement("i"), b = document.createElement("b");
          a.style.fontStyle = "normal"; s.append(a, b); d.append(s);
          if (c.type === "range") {
            const i = document.createElement("input"); i.type = "range"; i.min = c.min; i.max = c.max; i.step = c.step; d.append(i);
          } else {
            const o = document.createElement("div"); o.className = "opts"; o.setAttribute("role", "group");
            for (const [v] of c.options) {
              const b2 = document.createElement("button"); b2.type = "button"; b2.dataset.v = v; o.append(b2);
            }
            d.append(o);
          }
        }
        box.append(d); c.el = d;
      }
      box.__els = C.map((c) => c.el);
    }
    C.forEach((c, i) => {
      const e = box.__els[i], done = () => { panel(); };
      if (c.type === "btn") {
        put(e, say(c.label));
        e.onclick = () => { Snd.wake(); c.act(); done(); };
      } else if (c.type === "specs") {
        const data = c.get(num);
        put(e.firstChild, say(data.summary));
        const grid = e.lastChild;
        const cells = data.cells || [];
        if (grid.childElementCount !== cells.length) {
          grid.replaceChildren(...cells.map(() => {
            const cell = document.createElement("div");
            cell.className = "spec-cell";
            cell.append(document.createElement("small"), document.createElement("b"));
            return cell;
          }));
        }
        cells.forEach(([lbl, val], k) => {
          put(grid.children[k].firstChild, say(lbl));
          put(grid.children[k].lastChild, val);
        });
      } else if (c.type === "check") {
        const q = e.firstChild; q.checked = c.get(); q.disabled = !!c.off;
        put(e.lastChild, say(c.label));
        q.onchange = () => { c.set(q.checked); done(); };
      } else {
        put(e.firstChild.firstChild, say(c.label));
        if (c.type === "range") {
          const q = e.lastChild;
          if (document.activeElement !== q || Math.abs(q.value - c.get()) > c.step) q.value = c.get();
          q.disabled = !!c.off;
          const s = c.fmt(c.get(), num);
          put(e.firstChild.lastChild, s);
          q.setAttribute("aria-label", say(c.label));
          q.setAttribute("aria-valuetext", s);
          q.oninput = () => { c.set(+q.value); done(); };
        } else {
          e.lastChild.setAttribute("aria-label", say(c.label));
          [...e.lastChild.children].forEach((b, k) => {
            put(b, say(c.options[k][1]));
            b.setAttribute("aria-pressed", String(c.get() === c.options[k][0]));
            b.onclick = () => { Snd.wake(); c.set(c.options[k][0]); done(); };
          });
        }
      }
    });
    numbers();
  }

  function draw(dt) {
    lastDt = dt;
    S.t += dt;
    S.yawCur = FX.damp(S.yawCur, S.yaw, 12, dt);
    S.pitchCur = FX.damp(S.pitchCur, S.pitch, 12, dt);
    S.zoomCur = FX.damp(S.zoomCur, S.zoom, 10, dt);
    dock();
    inset();

    if (S.set.customDraw && S.set.customDraw(cam3, dt, S.t)) {
      cam3.reset();
      labels();
      return;
    }
    S.set.frame(dt, S.t, view, cam3.cam);
    cam3.draw(S.set, S.t);
    labels();
  }

  // the camera's guard keeps the frame rate: smaller pictures first, then a lower tier (kit.js)
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!S.set || document.hidden) return;
    cam3.tune(dt);
    draw(dt);
    if (narration && !drag && narration.state.active) paintLine(narration.position());
    if (S.frames++ % 3 === 0) numbers();
    slow = K.mix(slow || dt, dt, 0.05);
    S.ms = slow * 1000;
  }

  function size() {
    if (cam3) cam3.size(innerWidth, innerHeight, devicePixelRatio || 1);
  }

  function fold(small) {
    $("panel").classList.toggle("small", small);
    $("fold").setAttribute("aria-expanded", String(!small));
    dock();
    fit();
  }

  const MENUS = [["exp-title", "tabs"], ["btn-life", "life-menu"], ["btn-more", "more-menu"]];
  const menuOpen = (id) => (id === "tabs" ? $(id).classList.contains("open") : !$(id).hidden);
  function showMenu(id, on) {
    if (id === "tabs") $(id).classList.toggle("open", on);
    else $(id).hidden = !on;
    // SKY-226: the list of life cycles hangs under its button, wherever the top row has put it
    if (id === "life-menu" && on) Object.assign($(id).style, { left: Math.min($("btn-life").getBoundingClientRect().left, innerWidth - 280) + "px", right: "auto" });
    $(MENUS.find((m) => m[1] === id)[0]).setAttribute("aria-expanded", String(on));
  }
  function closeMenus() {
    let closed = false;
    for (const [btn, id] of MENUS) if (menuOpen(id)) {
      const inside = $(id).contains(document.activeElement);
      showMenu(id, false);
      if (inside) $(btn).focus();
      closed = true;
    }
    return closed;
  }
  for (const [btn, id] of MENUS) $(btn).onclick = () => { const on = !menuOpen(id); closeMenus(); showMenu(id, on); };
  document.addEventListener("pointerdown", (e) => {
    for (const [btn, id] of MENUS) if (menuOpen(id) && !$(id).contains(e.target) && !$(btn).contains(e.target)) showMenu(id, false);
  }, true);

  const symbol = window.SkySymbols.svg;
  for (const [id, icon] of [["home", "home"], ["full-home", "home"], ["btn-full", "full"],
    ["full-exit", "exit"], ["btn-more", "more"], ["btn-life", "life"]]) {
    $(id).querySelector("svg").outerHTML = symbol(icon);
  }
  function names() {
    document.documentElement.lang = lang;
    document.title = X().h + " · SkywardX";
    put($("lang").firstElementChild, X().language);
    put($("lang").lastElementChild, X().langName);
    put($("ui-label"), X().ui);
    put($("lab-ui-basic"), X().basic);
    put($("lab-ui-pro"), X().pro);
    put($("btn-red-night").firstElementChild, X().red);
    put($("exp-title").firstElementChild, S.cur ? say(S.cur.name) : X().h);
    $("exp-title").setAttribute("aria-label", X().pick + ": " + $("exp-title").textContent);
    put($("home").lastElementChild, X().sky);
    for (const [id, k] of [["home", "home"], ["full-home", "home"], ["fold", "fold"], ["btn-full", "full"], ["full-exit", "exit"], ["btn-more", "more"]]) {
      $(id).setAttribute("aria-label", X()[k]);
      $(id).title = X()[k];
    }
    if (narration) updateNarrationBar(narration.state);
    $("view").setAttribute("aria-label", S.cur ? say(S.cur.name) : X().h);
    const head = (text) => { const h = document.createElement("p"); h.className = "mhead"; h.textContent = text; return h; };
    const films = () => LIFE.map((f) => {
      const b = document.createElement("button"), s = document.createElement("span");
      b.type = "button"; b.dataset.life = f.id;
      b.innerHTML = symbol(f.id);
      s.textContent = say(f.name);
      b.append(s);
      b.onclick = () => { closeMenus(); if (narration) narration.stop(); location.href = lifeHref(f.id); };
      return b;
    });
    // SKY-230: the long journey has its own page, the cockpit
    const voyage = () => {
      const b = document.createElement("button"), s = document.createElement("span");
      b.type = "button"; b.dataset.go = "voyage";
      b.innerHTML = symbol("voyage");
      s.textContent = lang === "vi" ? "Du hành" : "Voyage";
      b.append(s);
      b.onclick = () => { closeMenus(); if (narration) narration.stop(); location.href = "./starflight.html?from=lab&lang=" + lang; };
      return b;
    };
    put($("btn-life").lastElementChild, X().life);
    $("btn-life").setAttribute("aria-label", X().life);
    $("life-menu").replaceChildren(...films());
    $("tabs").replaceChildren(head(X().h), ...LIST.map((e) => {
      const b = document.createElement("button"), s = document.createElement("span");
      b.type = "button"; b.dataset.exp = e.id;
      b.innerHTML = symbol(e.id);
      s.textContent = say(e.name);
      b.append(s);
      b.setAttribute("aria-label", say(e.name));
      b.setAttribute("aria-current", String(S.cur === e));
      b.onclick = () => { Snd.wake(); closeMenus(); open(e.id); };
      return b;
    }), voyage(), head(X().life), ...films());
    const c = $("tabs").querySelector('[aria-current="true"]');
    if (c) c.scrollIntoView({ block: "nearest", inline: "center" });
    shape = "";
    panel();
  }

  async function open(id, init) {
    const e = LIST.find((x) => x.id === id) || LIST[0], my = ++job;
    closeMenus();
    if (S.set && typeof S.set.onLeave === "function") S.set.onLeave();
    if (narration) narration.stop();
    const isOrbit = e.id === "orbit";
    if ($("flight-hud")) $("flight-hud").hidden = !isOrbit;
    if ($("orbit-pip")) $("orbit-pip").hidden = !isOrbit;
    document.body.classList.toggle("has-flight-hud", isOrbit);
    $("load").hidden = false;
    $("legend").hidden = true; scale = "";
    put($("load").firstElementChild, X().load);
    S.set = null;
    await new Promise((r) => setTimeout(r, 20));
    try {
      if (!cam3) {
        cam3 = new K.Camera($("view"), low);
        size();
      }
      const s = e.made || (e.made = e.build(ctx));
      if (init) init(s);
      await s.ready;
      if (my !== job) return;
      S.cur = e; S.set = s;
      S.yaw = S.pitch = S.yawCur = S.pitchCur = 0;
      S.zoom = S.zoomCur = 1;
      if (s.onEnter) s.onEnter();
      camSnap = true;
      const q = new URLSearchParams(location.search);
      q.set("exp", e.id);
      history.replaceState(null, "", "?" + q);
      names();
      draw(0.001);
      $("load").hidden = true;
      S.ready = e.id;
    } catch (x) {
      console.error(x);
      if (my === job) put($("load").firstElementChild, X().fail);
    }
  }

  /* Pointer & keyboard input handling */
  const pts = new Map(), V = $("view"), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3();
  let gap = 0, aim = null;
  const onPlane = (e) => {
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam3.cam);
    return ray.ray.intersectPlane(plane, hit);
  };
  let tap = null;
  V.addEventListener("pointerdown", (e) => {
    tap = pts.size ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    Snd.wake();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    gap = 0;
    try { V.setPointerCapture(e.pointerId); } catch (_) {}
    aim = null;
    if (S.set && S.set.drag && pts.size === 1) {
      for (const l of S.set.labels) {
        if (l[3] === false) continue; // information only, no aiming handle
        tmp.copy(l[0]).project(cam3.cam);
        if (Math.hypot((tmp.x * 0.5 + 0.5) * innerWidth - e.clientX, (0.5 - tmp.y * 0.5) * innerHeight - e.clientY) < 46) aim = e.pointerId;
      }
    }
  });
  V.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    p[0] = e.clientX; p[1] = e.clientY;
    if (tap && tap.id === e.pointerId) tap.far = Math.max(tap.far, Math.hypot(e.clientX - tap.x, e.clientY - tap.y));
    if (aim === e.pointerId) { if (onPlane(e)) S.set.drag(hit.x, hit.y); return; }
    if (pts.size === 1) { S.yaw -= dx * 0.0052; S.pitch = K.clamp(S.pitch + dy * 0.0042, -1.5, 1.5); }
    else {
      const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) S.zoom = K.clamp(S.zoom * gap / g, 0.35, 2.5);
      gap = g;
    }
  });
  for (const n of ["pointerup", "pointercancel"]) V.addEventListener(n, (e) => { pts.delete(e.pointerId); gap = 0; aim = null; });
  // a tap (not a drag) shows or hides the controls of the full view
  V.addEventListener("pointerup", (e) => {
    if (!tap || tap.id !== e.pointerId || tap.far >= 8) return;
    if (S.set && S.set.tap) {
      ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam3.cam);
      if (S.set.tap(ray)) { panel(); return; }
    }
    if (!full) return;
    if (body.classList.contains("idle")) wake();
    else { clearTimeout(idleTimer); body.classList.add("idle"); }
  });
  addEventListener("pointermove", (e) => { if (full && e.pointerType === "mouse") wake(); });
  for (const id of ["narration", "full-home", "full-exit"]) {
    for (const n of ["pointerdown", "focusin", "keydown"]) $(id).addEventListener(n, wake);
  }
  V.addEventListener("wheel", (e) => {
    e.preventDefault();
    S.zoom = K.clamp(S.zoom * Math.exp(K.clamp(e.deltaY, -120, 120) * 0.0011), 0.35, 2.5);
  }, { passive: false });
  V.addEventListener("dblclick", () => { S.yaw = S.pitch = 0; S.zoom = 1; });

  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (closeMenus()) e.preventDefault();
      else if (full) { e.preventDefault(); setFull(false); }
      return;
    }
    if (full && e.key === "Tab") wake();
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) return;
    if (e.code === "KeyF" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) { setFull(!full); return; }
    // Space on a button presses the button; it is not a jump
    if (e.code === "Space" && e.target && e.target.tagName === "BUTTON") return;
    if (S.set && typeof S.set.onKey === "function") {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      S.set.onKey(e.code, true);
    }
  });
  addEventListener("keyup", (e) => {
    if (S.set && typeof S.set.onKey === "function") S.set.onKey(e.code, false);
  });

  /* SKY-228: always the star screen. Going one step back is only right when that step is the star screen itself
     (it then comes back as it was left); after a film it would only lead to the films again. */
  const fromSky = () => {
    if (history.length < 2 || !document.referrer) return false;
    const r = new URL(document.referrer);
    return r.origin === location.origin && r.pathname.replace(/index\.html$/, "") === new URL("./", location.href).pathname;
  };
  const home = () => {
    if (narration) narration.stop();
    if (fromSky()) history.back();
    else location.href = "./index.html";
  };
  $("home").onclick = $("full-home").onclick = home;
  window.SkyBack = {
    back() {
      if (closeMenus()) return true;
      if (full) { setFull(false); return true; }
      home();
      return true;
    },
  };
  $("btn-full").onclick = () => setFull(!full);
  $("full-exit").onclick = () => setFull(false);
  $("lang").onclick = () => { lang = lang === "en" ? "vi" : "en"; store.set("skyward_lang_v1", lang); names(); };
  // phones open on the scene: the panel starts folded; the arrow, the grabber or the headline open it
  $("fold").onclick = () => fold(!$("panel").classList.contains("small"));
  fold(phone());
  for (const id of ["grab", "big"]) {
    let from = null;
    $(id).addEventListener("pointerdown", (e) => {
      if (!phone() && !tall()) return;
      from = e.clientY;
      try { $(id).setPointerCapture(e.pointerId); } catch (_) {}
    });
    $(id).addEventListener("pointercancel", () => { from = null; });
    $(id).addEventListener("pointerup", (e) => {
      if (from == null) return;
      const dy = e.clientY - from;
      from = null;
      fold(Math.abs(dy) < 8 ? !$("panel").classList.contains("small") : dy > 0);
    });
  }
  // SKY-221: Sync Basic | Pro UI complexity mode with index.html
  if (window.SkyUXControls) {
    const urlUi = Q.get("ui");
    const initMode = (urlUi === "pro" || urlUi === "advanced" || urlUi === "basic")
      ? window.SkyUXControls.setUiMode(urlUi)
      : window.SkyUXControls.getUiMode();
    window.SkyUXControls.applyUiMode(document, initMode);
    const setLabUi = (m) => {
      const next = window.SkyUXControls.setUiMode(m);
      window.SkyUXControls.applyUiMode(document, next);
      panel();
    };
    if ($("lab-ui-basic")) $("lab-ui-basic").onclick = () => setLabUi("basic");
    if ($("lab-ui-pro")) $("lab-ui-pro").onclick = () => setLabUi("advanced");
  }
  const RED_KEY = "skw_red_night_v1";
  const applyRedNight = (on) => {
    const active = !!on;
    document.documentElement.classList.toggle("night-vision", active);
    const ov = $("red-night"); if (ov) ov.hidden = !active;
    const rb = $("btn-red-night");
    if (rb) {
      rb.setAttribute("aria-pressed", active ? "true" : "false");
      const lbl = lang === "vi" ? "Chế độ đêm đỏ" : "Red night vision";
      rb.title = lbl;
      rb.setAttribute("aria-label", lbl);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", active ? "#0a0000" : "#07090F");
  };
  const redBtn = $("btn-red-night");
  if (redBtn) {
    redBtn.onclick = () => {
      const next = !document.documentElement.classList.contains("night-vision");
      store.set(RED_KEY, next ? "1" : "0");
      applyRedNight(next);
    };
  }
  applyRedNight(store.get(RED_KEY) === "1");
  // SKY-223: Allow dragging lab panels freely on wide screens (double-click resets)
  if (window.SkyPanelDrag && typeof window.SkyPanelDrag.attach === "function") {
    const labWide = () => window.innerWidth >= 900 && window.innerHeight > 500;
    window.SkyPanelDrag.attach($("panel"), [$("big"), $("kind")], { key: "lab-panel", fixed: true, enabled: labWide });
    window.SkyPanelDrag.attach($("orbit-pip"), document.querySelector("#orbit-pip .pip-head"), { key: "lab-pip", fixed: true, enabled: labWide });
  }
  addEventListener("resize", () => { size(); dock(); fit(); });
  addEventListener("orientationchange", () => setTimeout(size, 250));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && narration && narration.state.active && !narration.state.paused) narration.togglePause();
    if (Snd.c) { if (document.hidden) Snd.c.suspend(); else Snd.c.resume(); }
  });

  window.LAB = { S, open, ctx, applyRedNight, get cam() { return cam3; } };
  names();
  requestAnimationFrame(loop);
  open(Q.get("exp") || "drop", (s) => {
    const st = s.state, w = Q.get("world");
    if (w && "world" in st && window.LabPhysics.WORLDS[w]) {
      const world = s.controls().find(c => c.options?.some(o => o[0] === w));
      world?.set(w);
    }
    if (Q.get("hole") && "hole" in st && s.controls()[0].options.some((o) => o[0] === Q.get("hole"))) s.controls()[0].set(Q.get("hole"));
  });
})();
