/* SkyVoiceControl (SKY-134): the 🎤 buttons, the listening bar and what each understood command does.
   SkyVoice (app/core/voice-commands.js) decides what a sentence means; SkyVoiceInput (app/ui/voice-input.js) hears it.
   Every command is carried out with the app's own functions and buttons. Payment, sign-in, deletion, feedback and
   sharing are only ever OPENED, never confirmed. The microphone starts only from a tap, never in the background.
   init(app) -> { refresh(), close(), ask(), isOpen() }. All text is written with textContent. */
(function () {
  "use strict";

  const OK_KEY = "skw_voice_ok_v1";   // the privacy notice has been read and the microphone was asked for
  const HIDE_MS = 4000;
  const TEXT = {
    vi: {
      mic: "Ra lệnh bằng giọng nói", micStop: "Dừng nghe", bar: "Điều khiển bằng giọng nói", listening: "Đang nghe…", ready: "Bấm “🎤 Nói tiếp” rồi nói một câu ngắn.",
      orb: "Trợ lý: bạn muốn làm gì?", title: "Bạn muốn làm gì?", type: "⌨ Gõ câu hỏi", askAssistant: "Hỏi trợ lý: ",
      stop: "⏹ Dừng", again: "🎤 Nói tiếp", close: "Đóng", lang: "Ngôn ngữ nói", understood: "Đã hiểu: ",
      introTitle: "Thử nói một trong các câu này:", samples: ["Bay tới sao Hoả", "Chạy tới tương lai", "Phóng to", "Xem bề mặt sao Thổ"],
      privacy: "Khi nghe, dịch vụ nhận giọng nói của trình duyệt hoặc điện thoại có thể gửi âm thanh lên máy chủ của hãng làm ra nó. App này không ghi âm và không lưu gì.",
      start: "Bật micro", later: "Để sau", search: "Tìm: ", noSpin: "Màn này không có quả cầu nào đang quay.", noFlight: "Không có chuyến bay nào đang chạy.",
      compass: "La bàn AR đang bật: tắt nó để xoay bằng lệnh.",
    },
    en: {
      mic: "Voice command", micStop: "Stop listening", bar: "Voice control", listening: "Listening…", ready: "Tap “🎤 Speak again” and say a short sentence.",
      orb: "Assistant: what would you like to do?", title: "What would you like to do?", type: "⌨ Type instead", askAssistant: "Ask the assistant: ",
      stop: "⏹ Stop", again: "🎤 Speak again", close: "Close", lang: "Spoken language", understood: "Understood: ",
      introTitle: "Try saying one of these:", samples: ["Fly to Mars", "Play forward", "Zoom in", "Show Saturn surface"],
      privacy: "While listening, the speech service of your browser or phone may send the audio to its maker's servers. This app records and stores nothing.",
      start: "Turn on the microphone", later: "Not now", search: "Search: ", noSpin: "There is no turning globe on this screen.", noFlight: "No flight is running.",
      compass: "The AR compass is on: turn it off to turn by voice.",
    },
  };
  const COMPASS = { north: 0, east: 90, south: 180, west: 270 };
  const LAYERS = { const: ["showConstellations", "btn-toggle-const"], art: ["showConstellationArt", "btn-toggle-const-art"], labels: ["showLabels", "btn-toggle-labels"],
    atmosphere: ["atmosphereOn", "btn-toggle-atmo"], ecliptic: ["showEcliptic", "btn-toggle-ecliptic"], xray: ["xrayMode", "btn-toggle-xray"] };
  const SKY_MODES = ["globe3d", "dome2d"];
  // the parser names constellations in full, the catalogue by their IAU letters ("Orion" alone would find the nebula)
  const IAU = { Orion: "Ori", UrsaMajor: "UMa", Aries: "Ari", Taurus: "Tau", Gemini: "Gem", Cancer: "Cnc", Virgo: "Vir", Libra: "Lib",
    Scorpius: "Sco", Sagittarius: "Sgr", Capricornus: "Cap", Aquarius: "Aqr", Pisces: "Psc" };
  const HALF_NAMES = /^(kim|ngưu)$/i;   // fits two things: leave the choice to the person, not to a catalogue alias
  const MIC_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>';

  function init(app) {
    const doc = document, state = app.state;
    const $ = (id) => doc.getElementById(id);
    const click = (id) => { const e = $(id); if (e) e.click(); return !!e; };
    const lang = () => (state.lang === "en" ? "en" : "vi");
    const tx = () => TEXT[lang()];
    const input = window.SkyVoiceInput.create({ window, stopSpeech: app.stopSpeech });
    let speak = lang(), hideTimer = 0, phase = "ready";

    const el = (tag, cls, attrs) => { const e = doc.createElement(tag); if (cls) e.className = cls; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
    const button = (cls, attrs) => el("button", cls, Object.assign({ type: "button" }, attrs));

    /* ---- the two buttons ---- */
    const mics = ["voice-mic-search", "voice-mic-rail"].map((id) => { const b = button("voice-mic", { id }); b.innerHTML = MIC_SVG; const n = el("span", "voice-mic-lbl"); b.appendChild(n); b.addEventListener("click", toggle); return b; });
    const help = $("btn-help-chat"); if (help) help.before(mics[0]);   // SKY-178: on a phone the orb in the bottom bar stands in for it (voice.css)
    const rail = $("sky-right-rail"); if (rail) rail.insertBefore(mics[1], $("sky-rail-scroll"));
    const orb = $("btn-ask"); if (orb && !window.SkySearchOrb) orb.addEventListener("click", ask);

    /* ---- the bar ---- */
    const bar = el("section", "voice-bar", { id: "voice-bar", role: "dialog" }); bar.hidden = true;
    const status = el("p", "voice-status", { id: "voice-status", "aria-live": "polite" });
    const langs = el("div", "voice-langs", { role: "group" });
    const langBtns = ["vi", "en"].map((l) => {
      const b = button("voice-btn", { "data-lang": l });
      b.textContent = l.toUpperCase();
      b.addEventListener("click", () => { speak = l; draw(); if (input.listening()) { said.textContent = ""; input.setLang(l); } });
      langs.appendChild(b);
      return b;
    });
    const action = button("voice-btn voice-action", { id: "voice-stop" }), x = button("voice-btn", { id: "voice-close" });
    x.textContent = "✕";
    const head = el("div", "voice-head"); head.append(langs, action, x);
    const title = el("h2", "voice-title", { id: "voice-title" });
    const said = el("p", "voice-said", { id: "voice-said", "aria-live": "polite" });
    const heard = el("p", "voice-heard", { id: "voice-heard", "aria-live": "polite" });
    const choices = el("div", "voice-choices", { id: "voice-choices" });
    const intro = el("div", "voice-intro", { id: "voice-intro" });
    const introTitle = el("p"), list = el("ul"), privacy = el("p", "voice-privacy", { id: "voice-privacy" });
    const startB = button("voice-btn voice-primary", { id: "voice-start" }), laterB = button("voice-btn", { id: "voice-later" });
    const introRow = el("div", "voice-row"); introRow.append(startB, laterB);
    intro.append(introTitle, list, privacy, introRow);
    const typeB = button("voice-btn", { id: "voice-type" }), typeRow = el("div", "voice-row"); typeRow.append(typeB);
    bar.append(head, title, status, said, heard, choices, intro, typeRow);
    doc.body.appendChild(bar);
    x.addEventListener("click", close);
    laterB.addEventListener("click", close);
    typeB.addEventListener("click", () => { close(); app.helpOpen(true); const i = $("help-input"); if (i) i.focus(); });
    startB.addEventListener("click", () => { try { localStorage.setItem(OK_KEY, "1"); } catch (e) { /* asked again next time */ } listen(); });
    action.addEventListener("click", () => { if (input.listening()) input.stop(); else listen(); });
    bar.addEventListener("pointerdown", () => clearTimeout(hideTimer));
    bar.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
    ["pointerdown", "wheel", "touchstart"].forEach((n) => bar.addEventListener(n, (e) => e.stopPropagation(), { passive: true }));

    const consented = () => { try { return localStorage.getItem(OK_KEY) === "1"; } catch (e) { return false; } };
    function draw() {
      const t = tx(), on = input.listening();
      bar.setAttribute("aria-label", t.bar);
      for (const b of mics) {
        b.setAttribute("aria-label", on ? t.micStop : t.mic); b.title = on ? t.micStop : t.mic;
        b.setAttribute("aria-pressed", on ? "true" : "false"); b.lastChild.textContent = on ? t.micStop : t.mic;
      }
      langs.setAttribute("aria-label", t.lang);
      for (const b of langBtns) b.setAttribute("aria-pressed", b.dataset.lang === speak ? "true" : "false");
      action.textContent = on ? t.stop : t.again;
      action.hidden = phase === "intro" || !input.available();
      langs.hidden = !input.available();
      x.setAttribute("aria-label", t.close);
      intro.hidden = phase !== "intro";
      status.hidden = phase === "intro" || phase === "error" || (!on && !!said.textContent);
      status.textContent = on ? t.listening : t.ready;
      title.textContent = t.title; title.hidden = !!said.textContent; typeB.textContent = t.type;
      if (orb) {
        if (!window.SkySearchOrb) {
          orb.setAttribute("aria-label", t.orb); orb.title = t.orb;
          orb.setAttribute("aria-expanded", String(!bar.hidden));
        }
        orb.toggleAttribute("data-listening", on);
      }
      introTitle.textContent = t.introTitle;
      list.textContent = "";
      for (const s of TEXT[speak].samples) { const li = el("li"); li.textContent = "“" + s + "”"; list.appendChild(li); }
      privacy.textContent = t.privacy; startB.textContent = t.start; laterB.textContent = t.later;
    }
    function place() {
      const nav = doc.querySelector('.nav-btn[data-tab="sky"]'), box = nav && nav.parentElement.getBoundingClientRect();
      bar.style.bottom = (box && box.height ? Math.max(8, window.innerHeight - box.top + 8) : 8) + "px";
    }
    function show(next) {
      clearTimeout(hideTimer);
      phase = next;
      said.textContent = ""; heard.textContent = ""; choices.textContent = "";
      bar.hidden = false;
      place(); draw();
    }
    function close() {
      clearTimeout(hideTimer);
      input.abort();
      bar.hidden = true;
      draw();
    }
    function listen() {
      show("ready");
      for (const s of TEXT[speak].samples) choice(s, () => sample(s)).classList.add("voice-sample");
      if (!input.start({ lang: speak })) return;
      draw();
    }
    function sample(s) {   // tapped instead of said
      input.abort();
      said.textContent = s;
      handle(window.SkyVoice.parse(s, speak, context()), s);
      draw();
    }
    function cannot() {
      show("error");
      heard.textContent = window.SkyVoiceInput.message("unsupported", lang());
    }
    /* SKY-178: the orb. A second tap stops the listening, or closes the bar */
    function ask() {
      if (!bar.hidden) { if (input.listening()) input.stop(); else close(); return; }
      app.helpOpen(false);
      if (!input.available()) cannot();
      else if (!consented()) { show("intro"); startB.focus(); }
      else listen();
    }
    function toggle() {
      if (input.listening()) { input.stop(); return; }
      if (!input.available()) {   // say so, and offer typing instead
        app.openSearch();
        cannot();
        return;
      }
      if (!consented()) { show("intro"); startB.focus(); return; }
      listen();
    }

    input.on("partial", (e) => { if (!said.textContent) choices.textContent = ""; said.textContent = e.text; title.hidden = !!e.text; });
    input.on("error", (e) => { phase = "error"; choices.textContent = ""; heard.textContent = window.SkyVoiceInput.message(e.code, lang()); });
    input.on("end", () => draw());
    input.on("final", (e) => {
      said.textContent = e.text;
      let r = null;
      for (const text of e.alternatives) {   // the recogniser's second guess may be the one that makes sense
        const one = window.SkyVoice.parse(text, lang(), context());
        if (!r) r = one;
        if (one.intent !== "unknown") { r = one; said.textContent = text; break; }
      }
      handle(r, said.textContent);
      draw();
    });
    doc.addEventListener("visibilitychange", () => { if (doc.hidden && input.listening()) close(); });

    function context() {
      const c = state.cockpit;
      return {
        timePlaying: app.tmPlaying() || !!state.timelapseOn || (state.skyMode === "system3d" && state.sys.speed !== "live" && !state.sys.paused),
        timeDir: state.skyMode === "system3d" ? state.sys.dir : state.timelapseDir,
        flying: state.skyMode === "cockpit3d" && c.phase === "flying",
        spinning: app.spinMoving(),
        findObject: (text) => { const o = HALF_NAMES.test(text) ? null : app.resolve(text); return o ? { id: o.id, name: (lang() === "en" ? o.en : o.vi) || text } : null; },
      };
    }

    function choice(label, fn) {
      const b = button("voice-btn voice-choice"); b.textContent = label;
      b.addEventListener("click", fn);
      choices.appendChild(b);
      return b;
    }
    function handle(r, text) {
      choices.textContent = "";
      if (r.intent === "choose") {
        heard.textContent = r.say;
        for (const c of r.choices) choice(c.say, () => perform(c));
        return;
      }
      if (r.intent === "unknown") {
        heard.textContent = r.say;
        const query = String(text || "").trim().slice(0, 80);
        if (query && app.hasMatch(query)) choice(tx().search + query, () => { close(); toSky(); app.search(query); });
        for (const s of tx().samples) {
          if (choices.children.length >= 3) break;
          const c = window.SkyVoice.parse(s, lang(), context());
          if (c.intent !== "unknown" && c.intent !== "choose") choice(s, () => perform(c));
        }
        const asked = String(text || "").trim();
        if (asked) choice(tx().askAssistant + asked.slice(0, 80), () => { close(); app.helpOpen(true); app.helpAsk(asked); });
        return;
      }
      perform(r);
    }
    function perform(r) {
      choices.textContent = "";
      const done = tx().understood + r.say;
      heard.textContent = done;
      // these cover the screen: leave first, and say what was understood in a toast
      const leaves = r.intent === "open" || r.intent === "help" || r.intent === "ask" || (r.intent === "close" && r.args.target !== "mic") || r.intent === "back";
      if (leaves || (r.intent === "close" && r.args.target === "mic")) close();
      const problem = run(r.intent, r.args);
      if (leaves) app.showToast(problem || done);
      else if (problem) heard.textContent = problem;
      else { clearTimeout(hideTimer); hideTimer = setTimeout(close, HIDE_MS); }
      draw();
    }

    const toSky = () => {
      if (state.activeTab !== "sky") app.switchTab("sky");
      const dr = $("search-drawer"); if (dr) dr.classList.add("hidden");
    };
    const toDome = () => { toSky(); if (!SKY_MODES.includes(state.skyMode)) app.setSkyMode("dome2d"); };

    /* returns a short sentence when the command cannot be done here, "" when it was carried out */
    function run(intent, a) {
      switch (intent) {
        case "show": return show_(a);
        case "view": return view(a);
        case "zoom": toSky(); click(a.dir === "in" ? "btn-zoom-in" : a.dir === "out" ? "btn-zoom-out" : "btn-zoom-fit"); return "";
        case "turn": return turn(a.dir);
        case "time.set": return timeSet(a);
        case "time.play": return timePlay(a);
        case "time.pause":
          app.tmPause(true);
          if (state.timelapseOn) app.toggleTimelapse(state.timelapseDir);
          if (state.skyMode === "system3d" && !state.sys.paused && state.sys.speed !== "live") click("sys-pause");
          return "";
        case "time.now":
          toSky();
          if (state.skyMode === "system3d") app.sysLive(); else app.goLiveTime();
          return "";
        case "flight.stop":
          if (state.skyMode !== "cockpit3d" || state.cockpit.phase !== "flying") return tx().noFlight;
          click("ck-btn-play"); return "";
        case "layer": { const l = LAYERS[a.layer]; toDome(); if (!!state[l[0]] !== a.on) click(l[1]); return ""; }
        case "ui.hide": toSky(); app.setImmersive(true); return "";
        case "ui.show": app.setImmersive(false); return "";
        case "spin": return app.spin(a.mode) ? "" : tx().noSpin;
        case "lang": speak = a.lang; app.setLanguage(a.lang); return "";
        case "back": case "close": if (a.target !== "mic") app.back(); return "";
        case "help": toSky(); app.helpOpen(true); return "";
        case "ask": toSky(); app.helpOpen(true); app.helpAsk(a.text); return "";
        case "open": return openPage(a.page);
        default: return "";
      }
    }
    function show_(a) {
      toSky();
      if (a.id === "meteors") {
        toDome();
        const d = $("meteor-radar-drawer"); if (d && d.classList.contains("hidden")) click("btn-toggle-meteors");
        return "";
      }
      const e = lookup(a);
      if (!e) { app.search(a.query); return ""; }   // no exact object: show what the search finds, never guess
      if (a.fly && app.flyable(e.id)) { app.fly(e.id); return ""; }
      if (!app.openEntry(e)) app.search(a.query);
      return "";
    }
    function lookup(a) { return (a.id && app.resolve(IAU[a.id] || a.id)) || app.resolve(a.query); }
    function view(a) {
      toSky();
      const e = a.id ? lookup(a) : null;
      if (a.view === "orbit3d") app.openOrbit(e ? e.id : state.lockedTarget ? state.lockedTarget.id : state.orbit.targetId);
      else if (a.view === "system3d") app.openSystem(e ? e.id : "");
      else if (a.view === "cockpit3d" && e && app.flyable(e.id)) app.arm(e.id);
      else { app.setSkyMode(a.view); if (e) app.openEntry(e); }
      return "";
    }
    function turn(dir) {
      toSky();
      const sx = dir === "left" ? -1 : dir === "right" ? 1 : 0, sy = dir === "up" ? 1 : dir === "down" ? -1 : 0;
      const mod = (v) => ((v % 360) + 360) % 360, lim = (v, m) => Math.max(-m, Math.min(m, v));
      if (sx || sy) {
        if (state.skyMode === "cockpit3d") {
          const c = state.cockpit;
          c.lookYawDeg = mod(c.lookYawDeg + sx * 30 + 180) - 180; c.lookPitchDeg = lim(c.lookPitchDeg + sy * 20, 80);
          return "";
        }
        if (state.skyMode === "orbit3d") {
          const o = state.orbit;
          o.tween = null; o.lastInteract = performance.now(); o.lonDeg = mod(o.lonDeg + sx * 30); o.latDeg = lim(o.latDeg + sy * 20, 89);
          return "";
        }
        if (state.skyMode === "system3d") { const s = state.sys; s.camLon = mod(s.camLon + sx * 30); s.camLat = lim(s.camLat + sy * 15, 89.5); return ""; }
      }
      if (state.compassOn) return tx().compass;
      toDome();
      const az = COMPASS[dir] !== undefined ? COMPASS[dir] : mod(state.viewAz + sx * 45);
      state.slewingTo = { az, alt: sy ? lim(state.viewAlt + sy * 30, 85) : COMPASS[dir] !== undefined ? 30 : state.viewAlt };
      return "";
    }
    function timeSet(a) {
      toDome();
      if (a.tonight) { app.tonight(); return ""; }
      if (a.epochYears !== undefined) { app.setTimeTier("cosmic"); app.setEpochYears(a.epochYears); return ""; }
      app.setTimeTier("millennia");
      app.setYearOffset(a.calendarYear !== undefined ? a.calendarYear - new Date().getFullYear() : a.offsetYears);
      return "";
    }
    function timePlay(a) {
      toSky();
      const dir = a.dir || 0;
      if (state.skyMode === "system3d") {
        const s = state.sys;
        if (a.speed) { const k = ["day", "month", "year"], i = k.indexOf(s.speed); app.sysSpeed(k[Math.max(0, Math.min(2, i + (a.speed === "faster" ? 1 : -1)))]); return ""; }
        if (s.speed === "live") app.sysSpeed("day");
        if (s.dir !== dir) app.sysReverse(); else if (s.paused) app.sysSpeed(s.speed);
        return "";
      }
      if (state.skyMode === "orbit3d" && !a.fromStart && !a.speed) {
        if (!(state.timelapseOn && state.timelapseDir === dir)) app.toggleTimelapse(dir);
        return "";
      }
      toDome();
      const tier = state.timeTier === "cosmic" ? "cosmic" : "millennia";
      app.setTimeTier(tier);
      const b = (k) => doc.querySelector("#tm-panel-" + tier + " [data-tm=" + k + "]");
      if (a.speed) {
        const speeds = [0.5, 1, 2, 4], sp = b("speed"), i = speeds.indexOf(parseFloat(sp.textContent));
        const j = Math.max(0, Math.min(3, i + (a.speed === "faster" ? 1 : -1)));
        for (let n = (j - i + 4) % 4; n > 0; n--) sp.click();
        if (!app.tmPlaying()) b(state.timelapseDir === -1 ? "back" : "fwd").click();
        return "";
      }
      if (a.fromStart) { b("start").click(); return ""; }
      const go = b(dir < 0 ? "back" : "fwd");
      if (go.getAttribute("aria-pressed") !== "true" || !app.tmPlaying()) go.click();
      return "";
    }
    /* opening is all the voice may do: whatever happens next needs a tap */
    function openPage(page) {
      if (page === "pricing") { app.openPricing(); return ""; }
      if (page === "snapshot") { toSky(); app.snapshot(); return ""; }
      app.switchTab("settings");
      const target = $(page === "feedback" ? "contact-feedback-btn" : page === "account" ? "pf-pane-account" : "tab-panel-settings");
      if (target) target.scrollIntoView({ block: page === "feedback" ? "center" : "start" });
      return "";
    }

    function refresh() { speak = lang(); draw(); }
    window.addEventListener("resize", () => { if (!bar.hidden) place(); });
    refresh();
    return { refresh, close, ask, isOpen: () => !bar.hidden };
  }

  window.SkyVoiceControl = { init };
})();
