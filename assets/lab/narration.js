/* SKY-200/224: Bilingual VI/EN story narration & subtle procedural ambient audio for lab.html.
   Sentence-by-sentence playback (one utterance each: Android Chrome cuts long ones), with a
   reading-timer fallback when muted or without a voice. Testable in node with fake timers. */
(function (root) {
  "use strict";

  // The stories themselves live in narration-scripts.js (chapter = title, src, vi[], en[] sentence by sentence).
  const SCRIPTS = root.LabNarrationScripts
    || (typeof require === "function" && typeof module !== "undefined" ? require("./narration-scripts.js") : {});

  function pickVoice(voices, lang) {
    const want = lang === "vi" ? "vi-vn" : "en-us";
    const pre = lang === "vi" ? "vi" : "en";
    const QUALITY = /natural|neural|online|enhanced|premium|wavenet|studio|chirp/i;
    const NOVELTY = /zarvox|trinoids|whisper|bells|boing|bubbles|cellos|bad news|good news|pipe organ|jester|superstar|wobble|albert|bahh|deranged|hysterical/i;
    let best = null, bs = 0;
    for (let i = 0; i < (voices || []).length; i++) {
      const v = voices[i];
      const vl = String(v.lang || "").toLowerCase().replace(/_/g, "-");
      let sc = 0;
      if (vl === want) sc = 4;
      else if (lang !== "vi" && vl === "en-gb") sc = 3;
      else if (vl === pre || vl.indexOf(pre + "-") === 0) sc = 2;
      if (!sc) continue;
      if (v.localService) sc += 1;
      if (v.default) sc += 0.5;
      if (QUALITY.test(v.name || "")) sc += 3;
      if (NOVELTY.test(v.name || "")) sc = Math.max(0.1, sc - 5);
      if (sc > bs) { bs = sc; best = v; }
    }
    return best;
  }

  const GAP_LINE = 250, GAP_CHAPTER = 900;
  const readMs = (text) => Math.max(2200, (text.length / 14) * 1000);

  /* SKY-233: playback speed, one setting for the lab and the films */
  const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2], RATE_KEY = "skyward_play_rate_v1";
  const rateOf = (v) => (RATES.includes(Number(v)) ? Number(v) : 1);
  const rateLabel = (r, lang) => String(r).replace(".", lang === "vi" ? "," : ".") + "×";
  const clock = (sec) => { const s = Math.max(0, Math.floor(sec)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  /* SKY-233: a story as a time line. Every sentence part gets the seconds the reading timer would give it, its pause included. */
  function timeline(script, mode) {
    const langs = mode === "both" ? ["vi", "en"] : [mode === "en" ? "en" : "vi"], parts = [];
    let a = 0;
    (script || []).forEach((ch, index) => ch.vi.forEach((_, line) => langs.forEach((l, part) => {
      const last = line === ch.vi.length - 1 && part === langs.length - 1;
      const b = a + (readMs(ch[l][line] || "") + (last ? GAP_CHAPTER : GAP_LINE)) / 1000;
      parts.push({ index, line, part, a, b });
      a = b;
    })));
    return { total: a, parts };
  }
  // the sentence part at this second
  function find(tl, seconds) {
    let i = 0;
    while (i + 1 < tl.parts.length && tl.parts[i + 1].a <= seconds) i++;
    return tl.parts[i] || null;
  }

  function createEngine(opts) {
    opts = opts || {};
    const onState = typeof opts.onState === "function" ? opts.onState : () => {};
    const sound = opts.sound || null;
    const scripts = opts.scripts || SCRIPTS; // SKY-226: the films bring their own stories
    const st = {
      active: false,
      paused: false,
      muted: false,
      rate: 1,
      mode: "both", // "vi" | "en" | "both"
      scriptId: null,
      index: 0,      // chapter
      total: 0,
      line: 0,       // sentence within the chapter
      lines: 0,
      part: 0,       // in "both" mode: 0 = vi, 1 = en
      speakingLang: "vi",
      text: "",
      textVi: "",
      textEn: "",
      title: null,   // { vi, en }
      src: null,     // { vi, en }
      cam: null,
      speech: false, // true while the current sentence goes through a voice
      token: 0,
    };
    let timer = null;
    let utterance = null; // kept referenced: Android Chrome may otherwise drop onend
    let ambNodes = null;
    let between = false; // the sentence is over and the pause before the next one is running
    // SKY-233: how far into the current sentence the time line is, in seconds; it glides from one value towards another
    const now = typeof opts.now === "function" ? opts.now : () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    let glide = { from: 0, to: 0, ms: 0, t0: 0 }, spot = "", planned = null, plannedKey = "";
    const moved = () => (glide.ms > 0 ? glide.from + (glide.to - glide.from) * Math.min(1, (now() - glide.t0) / glide.ms) : glide.from);
    const still = () => { glide = { from: moved(), to: 0, ms: 0, t0: 0 }; };
    const drift = (to, ms) => { const from = moved(); glide = { from, to: Math.max(from, to), ms, t0: now() }; };
    function here() {
      const key = [st.scriptId, st.mode].join();
      if (key !== plannedKey) { plannedKey = key; planned = timeline(chapters(), st.mode); }
      const at = [key, st.index, st.line, st.part].join();
      if (at !== spot) { spot = at; glide = { from: 0, to: 0, ms: 0, t0: 0 }; }
      return planned.parts.find((p) => p.index === st.index && p.line === st.line && p.part === st.part) || null;
    }
    function position() {
      const p = st.active ? here() : null;
      return p ? p.a + Math.min(moved(), p.b - p.a - 0.001) : 0;
    }

    function clearTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function synthesis() {
      return typeof window !== "undefined" ? window.speechSynthesis || null : null;
    }

    function cancelSpeech() {
      const synth = synthesis();
      if (synth) { try { synth.cancel(); } catch (_) {} }
    }

    // ask early: some browsers fill the voice list only after the first request
    if (synthesis() && synthesis().getVoices) { try { synthesis().getVoices(); } catch (_) {} }

    function stopAmbient() {
      if (!ambNodes) return;
      try {
        ambNodes.gain.gain.setTargetAtTime(0.0001, ambNodes.ctx.currentTime, 0.15);
        const old = ambNodes;
        setTimeout(() => {
          try { old.oscs.forEach((o) => o.stop()); old.gain.disconnect(); } catch (_) {}
        }, 450);
      } catch (_) {}
      ambNodes = null;
    }

    function startAmbient(kind) {
      stopAmbient();
      if (st.muted || !sound || !sound.c || sound.c.state === "suspended") return;
      const c = sound.c;
      try {
        const gain = c.createGain();
        gain.gain.value = 0.0001;
        gain.connect(c.destination);
        const oscs = [];
        const freqs = kind === "dyson" ? [55, 82.4, 164.8] : kind === "worm" ? [48.99, 73.42, 110] : kind === "hole" ? [41.2, 61.7] : [55, 110];
        const filter = c.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = kind === "dyson" ? 240 : 180;
        filter.connect(gain);
        freqs.forEach((f, i) => {
          const o = c.createOscillator();
          o.type = i === 0 ? "sine" : "triangle";
          o.frequency.value = f;
          const og = c.createGain();
          og.gain.value = i === 0 ? 0.55 : 0.2 / i;
          o.connect(og);
          og.connect(filter);
          o.start();
          oscs.push(o);
        });
        gain.gain.setTargetAtTime(0.022, c.currentTime, 0.6);
        ambNodes = { ctx: c, gain, oscs };
      } catch (_) {}
    }

    const chapters = () => scripts[st.scriptId] || [];
    const langs = () => (st.mode === "both" ? ["vi", "en"] : [st.mode]);

    function emit() {
      const out = Object.assign({}, st);
      delete out.token;
      onState(out);
    }

    function fill() {
      const list = chapters(), ch = list[st.index];
      if (!ch) return;
      st.total = list.length;
      st.lines = ch.vi.length;
      st.title = ch.title || null;
      st.src = ch.src || null;
      st.cam = ch.cam || null;
      st.textVi = ch.vi[st.line] || "";
      st.textEn = ch.en[st.line] || "";
      const l = langs();
      st.speakingLang = l[st.part] || l[0];
      st.text = st.speakingLang === "en" ? st.textEn : st.textVi;
    }

    function announce() {
      fill();
      if (typeof opts.onChapter === "function") opts.onChapter(chapters()[st.index], st.index, st.total);
    }

    function halt() {
      still();
      between = false;
      ++st.token;
      clearTimer();
      cancelSpeech();
      utterance = null;
    }

    // Speak (or time) the current sentence from the start.
    function run() {
      halt();
      const token = st.token;
      fill();
      const synth = synthesis(), text = st.text, lang = st.speakingLang;
      const voice = !st.muted && synth && typeof SpeechSynthesisUtterance !== "undefined"
        ? pickVoice(synth.getVoices ? synth.getVoices() : [], lang) : null;
      st.speech = !!voice;
      const at = here(), gap = at && at.line === st.lines - 1 && at.part === langs().length - 1 ? GAP_CHAPTER : GAP_LINE;
      const say = at ? at.b - at.a - gap / 1000 : 0;
      drift(say, (say * 1000) / st.rate);
      emit();
      if (token !== st.token) return;

      const done = () => { if (token === st.token) advance(); };
      const read = () => { clearTimer(); st.speech = false; timer = setTimeout(done, readMs(text) / st.rate); };
      if (!voice) { read(); return; }

      let over = false;
      const settle = (next) => () => {
        if (over || token !== st.token) return;
        over = true;
        next();
      };
      // Watchdog for browsers that never fire onend; it must not cut a sentence still being spoken.
      const estimate = ((text.length / 11 + 4) * 1000) / st.rate;
      let waited = 0;
      const watch = () => {
        waited += estimate;
        if (synth.speaking && waited < estimate * 3) { timer = setTimeout(watch, estimate); return; }
        over = true;
        if (synth.speaking) cancelSpeech();
        done();
      };
      try {
        const u = utterance = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang || (lang === "vi" ? "vi-VN" : "en-US");
        u.rate = Math.max(0.1, Math.min(10, (lang === "vi" ? 0.96 : 0.95) * st.rate));
        u.pitch = 1.0;
        u.onend = settle(done);
        u.onerror = settle(() => { read(); emit(); });
        timer = setTimeout(watch, estimate);
        synth.speak(u);
      } catch (_) {
        over = true;
        read();
      }
    }

    function advance() {
      clearTimer();
      const token = st.token;
      let { index, line, part } = st, gap = GAP_LINE;
      if (++part >= langs().length) {
        part = 0;
        if (++line >= st.lines) { line = 0; index++; gap = GAP_CHAPTER; }
      }
      between = true;
      const at = here();
      if (at) drift(at.b - at.a, gap / st.rate);
      timer = setTimeout(() => {
        if (token !== st.token) return;
        between = false;
        if (index >= chapters().length) { stop(); return; }
        const changed = index !== st.index;
        Object.assign(st, { index, line, part });
        if (changed) announce();
        if (st.active && !st.paused) run();
      }, gap / st.rate);
    }

    const lineAt = (i, line) => Math.max(0, Math.min(Math.floor(line) || 0, chapters()[i].vi.length - 1));

    // at, line: begin there instead of at the first sentence
    function start(scriptId, mode, at, line) {
      if (!scripts[scriptId] || !scripts[scriptId].length) return;
      halt();
      if (mode === "vi" || mode === "en" || mode === "both") st.mode = mode;
      Object.assign(st, { active: true, paused: false, scriptId, index: 0, line: 0, part: 0 });
      spot = "";
      if (at > 0 && at < chapters().length) st.index = Math.floor(at);
      if (line > 0) st.line = lineAt(st.index, line);
      startAmbient(scriptId);
      announce();
      if (st.active && !st.paused) run();
    }

    function togglePause() {
      if (!st.active) return;
      if (st.paused) {
        st.paused = false;
        startAmbient(st.scriptId);
        run();
      } else {
        st.paused = true;
        halt();
        stopAmbient();
        emit();
      }
    }

    function setMode(mode) {
      if (mode !== "vi" && mode !== "en" && mode !== "both") return;
      st.mode = mode;
      st.part = 0;
      if (st.active && !st.paused) { run(); return; }
      if (st.active) fill();
      emit();
    }

    function setMuted(m) {
      if (st.muted === !!m) return;
      st.muted = !!m;
      if (st.muted) stopAmbient();
      else if (st.active && !st.paused) startAmbient(st.scriptId);
      if (st.active && !st.paused) { run(); return; } // same sentence again, the new way
      emit();
    }

    // SKY-233: a new speed: the sentence being said starts again with it; in a pause only the pause changes
    function setRate(r) {
      const rate = r > 0 ? Number(r) : 1;
      if (rate === st.rate) return;
      still();
      st.rate = rate;
      if (st.active && !st.paused) {
        if (!between) { run(); return; }
        advance();
      }
      emit();
    }

    // SKY-233: silent while a finger is on the time line; release() says the sentence again, goTo() another one
    function hold() { if (st.active) halt(); }
    function release() { if (st.active && !st.paused) run(); }

    function goTo(i, line, part) {
      if (!st.active || !(i >= 0 && i < chapters().length)) return;
      halt();
      Object.assign(st, { index: Math.floor(i), line: lineAt(Math.floor(i), line), part: Math.max(0, Math.min(part || 0, langs().length - 1)) });
      spot = "";
      announce();
      if (!st.active) return;
      if (st.paused) emit();
      else run();
    }

    function next() { goTo(st.index + 1); }

    function prev() { goTo(st.line > 0 ? st.index : Math.max(0, st.index - 1)); }

    function stop() {
      halt();
      stopAmbient();
      Object.assign(st, { active: false, paused: false, text: "", textVi: "", textEn: "", title: null, src: null, cam: null, speech: false, line: 0, part: 0 });
      emit();
    }

    function sonicBoom() {
      if (st.muted || !sound || !sound.c) return;
      const c = sound.c;
      try {
        const len = Math.floor(c.sampleRate * 0.55);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const t = i / c.sampleRate;
          const n = Math.random() * 2 - 1;
          d[i] = (n * 0.65 + Math.sin(2 * Math.PI * 55 * Math.exp(-t * 3) * t) * 0.85) * Math.exp(-t * 7.5);
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        const lp = c.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1100, c.currentTime);
        lp.frequency.exponentialRampToValueAtTime(90, c.currentTime + 0.5);
        const g = c.createGain();
        g.gain.value = 0.28;
        src.connect(lp); lp.connect(g); g.connect(c.destination);
        src.start();
      } catch (_) {}
    }

    return { start, stop, togglePause, setMode, setMuted, setRate, hold, release, position, next, prev, goTo, sonicBoom, get state() { return Object.assign({}, st); } };
  }

  /* SKY-233: the two controls both pages share. */
  // a finger or a mouse on a time line: begin(), then at(x) on every move, then end(cancelled)
  function scrubber(el, { begin, at, end }) {
    let id = null;
    el.addEventListener("pointerdown", (e) => {
      if (id !== null || e.button > 0 || begin() === false) return;
      id = e.pointerId;
      e.preventDefault();
      try { el.setPointerCapture(id); } catch (_) {}
      at(e.clientX);
    });
    el.addEventListener("pointermove", (e) => { if (e.pointerId === id) at(e.clientX); });
    const done = (cancelled) => (e) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!cancelled) at(e.clientX);
      end(cancelled);
    };
    el.addEventListener("pointerup", done(false));
    el.addEventListener("pointercancel", done(true));
    el.addEventListener("lostpointercapture", done(true));
  }

  // the speed button and its little menu; words() gives { lang, speed }
  function speedMenu(button, { rate, pick, words }) {
    const menu = document.createElement("div");
    menu.id = "nar-rates";
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    const items = RATES.map((r) => {
      const b = document.createElement("button");
      b.type = "button";
      b.tabIndex = -1;
      b.dataset.rate = r;
      b.setAttribute("role", "menuitemradio");
      b.onclick = () => { close(true); pick(r); paint(); };
      menu.append(b);
      return b;
    });
    document.body.append(menu);
    function paint() {
      const w = words(), now = rate(), text = rateLabel(now, w.lang), name = w.speed + ": " + text;
      if (button.textContent !== text) button.textContent = text;
      if (button.title !== name) { button.title = name; button.setAttribute("aria-label", name); menu.setAttribute("aria-label", w.speed); }
      for (const b of items) {
        const r = Number(b.dataset.rate);
        b.textContent = rateLabel(r, w.lang);
        b.setAttribute("aria-checked", String(r === now));
      }
    }
    // a tap outside only closes: on the scene it must not also hide the controls
    const outside = (e) => {
      if (menu.contains(e.target) || button.contains(e.target)) return;
      close();
      if (e.target.tagName === "CANVAS") e.stopPropagation();
    };
    const keys = (e) => {
      if (e.key === "Tab") { close(true); return; }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (e.key !== "Escape" && !step && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") { close(true); return; }
      const i = items.indexOf(document.activeElement), n = items.length;
      items[e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + step + n) % n].focus();
    };
    // beside its button, again when the window changes (a phone's address bar, a turn of the screen)
    function place() {
      const r = button.getBoundingClientRect(), w = menu.offsetWidth;
      menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
      menu.style.bottom = Math.max(8, innerHeight - r.top + 6) + "px";
    }
    function close(back) {
      if (menu.hidden) return;
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside, true);
      removeEventListener("keydown", keys, true);
      removeEventListener("resize", place);
      if (back) button.focus({ preventScroll: true });
    }
    button.onclick = () => {
      if (!menu.hidden) { close(); return; }
      paint();
      menu.hidden = false;
      button.setAttribute("aria-expanded", "true");
      place();
      document.addEventListener("pointerdown", outside, true);
      addEventListener("keydown", keys, true);
      addEventListener("resize", place);
      items[RATES.indexOf(rate())].focus({ preventScroll: true });
    };
    return { paint, close, get open() { return !menu.hidden; } };
  }

  const api = { SCRIPTS, pickVoice, createEngine, RATES, RATE_KEY, rateOf, rateLabel, clock, timeline, find, scrubber, speedMenu };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LabNarration = api;
})(typeof window !== "undefined" ? window : globalThis);
