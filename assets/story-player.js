/* Skyward story player: sentence splitting, chunking, voice choice, a small speechSynthesis queue with a captions fallback,
   and templated narratives built from catalogue data. Pure and injectable (no DOM): index.html wires it to the UI.
   UMD-style: module.exports under node (unit tests), window.SkyStory in the browser. */
(function (global) {
  "use strict";

  const ABBR = new Set(["TP", "St", "Dr", "Mr", "Mrs", "Ms", "Prof", "No", "Jr", "Sr", "vs", "ThS", "TS", "PGS", "GS", "Mt", "Fr"]);
  const UPPER = /[\p{Lu}0-9"“(\[]/u;

  /* Split on . ! ? … followed by whitespace and an uppercase letter or digit. "4,2", "26.700", "TP.HCM" have no space after the
     dot so they stay whole; "St. Peter", "Dr. Smith" are protected by the abbreviation list. */
  function splitSentences(text) {
    const s = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    if (!s) return [];
    const out = [];
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c !== "." && c !== "!" && c !== "?" && c !== "…") continue;
      let j = i + 1;
      while (j < s.length && /["”')\]]/.test(s[j])) j++;
      if (j >= s.length) { i = j; continue; }
      if (s[j] !== " ") continue;
      let k = j;
      while (k < s.length && s[k] === " ") k++;
      if (k >= s.length || !UPPER.test(s[k])) continue;
      if (c === ".") {
        let w = i - 1;
        while (w >= 0 && /[\p{L}]/u.test(s[w])) w--;
        const word = s.slice(w + 1, i);
        if (ABBR.has(word)) continue;
      }
      out.push(s.slice(start, j).trim());
      start = k; i = k - 1;
    }
    const last = s.slice(start).trim();
    if (last) out.push(last);
    return out;
  }

  /* Break a long sentence at ; , : — (whole words only) into pieces of at most `max` characters. */
  function chunk(sentence, max) {
    max = max || 200;
    const s = String(sentence || "").trim();
    if (s.length <= max) return s ? [s] : [];
    const parts = s.split(/(?<=[;,:—])\s+/);
    const out = [];
    let cur = "";
    const flush = () => { if (cur) { out.push(cur); cur = ""; } };
    const addWords = (p) => {
      const words = p.split(/\s+/);
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (cur && cur.length + 1 + w.length > max) flush();
        cur = cur ? cur + " " + w : w;
      }
    };
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.length > max) { addWords(p); continue; }
      if (cur && cur.length + 1 + p.length > max) flush();
      cur = cur ? cur + " " + p : p;
    }
    flush();
    return out;
  }

  /* Neural/natural voices sound far less robotic; the macOS novelty voices are never a good default. */
  const QUALITY = /natural|neural|online|enhanced|premium|wavenet|studio|chirp/i;
  const NOVELTY = /zarvox|trinoids|whisper|bells|boing|bubbles|cellos|bad news|good news|pipe organ|jester|superstar|wobble|albert|bahh|deranged|hysterical/i;
  const normLang = (l) => String(l || "").toLowerCase().replace(/_/g, "-");
  /* score: exact (vi-VN | en-US) 4, en-GB 3, same language prefix 2; +1 localService; +0.5 default. null when no voice speaks the language. */
  function pickVoice(voices, lang, preferName) {
    const want = lang === "vi" ? "vi-vn" : "en-us";
    const pre = lang === "vi" ? "vi" : "en";
    let best = null, bs = 0;
    for (let i = 0; i < (voices || []).length; i++) {
      const v = voices[i], vl = normLang(v.lang);
      let sc = 0;
      if (vl === want) sc = 4; else if (lang !== "vi" && vl === "en-gb") sc = 3; else if (vl === pre || vl.indexOf(pre + "-") === 0) sc = 2;
      if (!sc) continue;
      if (v.localService) sc += 1;
      if (v.default) sc += 0.5;
      if (QUALITY.test(v.name || "")) sc += 3;
      if (NOVELTY.test(v.name || "")) sc = Math.max(0.1, sc - 5);
      if (preferName && v.name === preferName) sc += 10;
      if (sc > bs) { bs = sc; best = v; }
    }
    return best;
  }

  /* Written units become words so every engine reads them alike; symbols and emoji are dropped. */
  function speechText(text, lang) {
    const vi = lang === "vi";
    let s = String(text == null ? "" : text);
    s = s.replace(/\p{Extended_Pictographic}️?/gu, "").replace(/[‍️]/g, "");
    s = s.replace(/(\d)\s*Mly\b/g, vi ? "$1 triệu năm ánh sáng" : "$1 million light-years");
    s = s.replace(/(\d)\s*ly\b/g, vi ? "$1 năm ánh sáng" : "$1 light-years");
    s = s.replace(/(\d)\s*km\/s\b/g, vi ? "$1 ki-lô-mét mỗi giây" : "$1 kilometres per second");
    s = s.replace(/(\d)\s*AU\b/g, vi ? "$1 đơn vị thiên văn" : "$1 astronomical units");
    s = s.replace(/~\s*/g, vi ? "khoảng " : "about ");
    s = s.replace(/\s*°/g, vi ? " độ" : " degrees");
    return s.replace(/\s{2,}/g, " ").trim();
  }

  /* Recorded clips are named by language + a 32-bit FNV-1a hash of the exact spoken text, so a changed sentence
     simply has no clip (and falls back to the device voice) until tools/gen-guide-audio.mjs is run again. */
  function clipKey(lang, text) {
    let h = 0x811c9dc5;
    const t = String(text == null ? "" : text);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return (lang === "en" ? "en" : "vi") + "-" + h.toString(16).padStart(8, "0");
  }

  /* ---------------- player ---------------- */
  function createPlayer(o) {
    const synth = o.synth || null, Utt = o.Utt || null;
    const st = o.setTimeout || ((f, ms) => setTimeout(f, ms)), ct = o.clearTimeout || ((h) => clearTimeout(h));
    const onState = o.onState || function () {}, onCaption = o.onCaption || function () {}, onNotice = o.onNotice || function () {};
    const getRate = o.getRate || (() => 1), getPrefVoice = o.getPrefVoice || (() => "");
    // clipFor(text, lang) -> url of a recorded clip for that whole sentence, or null
    const clipFor = typeof o.clipFor === "function" ? o.clipFor : null;
    const makeAudio = o.makeAudio || (typeof Audio === "function" ? (src) => new Audio(src) : null);
    const P = {
      state: "idle", key: "", lang: "vi", queue: [], sentences: [], idx: 0, complete: true, voice: null, captionsOnly: false,
      _refs: [], _cur: null, _timer: null, _wd: null, _vc: null, _vcT: null, _noticed: false, _seq: 0, lastEnd: "", _audio: null, _noClip: {},
    };
    const setState = (s) => { if (P.state !== s) { P.state = s; onState(s, P); } };
    const clearTimers = () => { if (P._timer != null) { ct(P._timer); P._timer = null; } if (P._wd != null) { ct(P._wd); P._wd = null; } };
    const hasApi = () => !!(synth && Utt && typeof synth.speak === "function");

    function load(list) {
      list.forEach((sen) => {
        const si = P.sentences.length; P.sentences.push(sen);
        chunk(sen, P.maxChunk || o.maxChunk || 160).forEach((c) => P.queue.push({ text: c, si }));
      });
    }
    function notice(k) { if (!P._noticed) { P._noticed = true; onNotice(k); } }
    // SKY-115: "no voice on this device" is only worth saying when the story has no recorded sentence at all
    const anyClip = () => !!clipFor && !!makeAudio && !P._forceCaptions && P.sentences.some((s, si) => !P._noClip[si] && !!clipFor(s, P.lang));
    function noVoice(k) { P._nv = k; if (P.complete && !anyClip()) notice(k); }

    function chooseVoice() {
      if (P._forceCaptions) { P.captionsOnly = true; return true; }
      if (!hasApi()) { P.captionsOnly = true; noVoice("storyNoApi"); return true; }
      const vs = typeof synth.getVoices === "function" ? synth.getVoices() : [];
      if (!vs || !vs.length) return false;                 // not loaded yet
      P.voice = pickVoice(vs, P.lang, getPrefVoice(P.lang));
      if (!P.voice) { P.captionsOnly = true; noVoice(P.lang === "vi" ? "storyNoVoice" : "storyNoVoiceEn"); }
      return true;
    }

    function stopAudio() {
      const a = P._audio; P._audio = null;
      if (a) { a.onended = null; a.onerror = null; try { a.pause(); } catch (e) { /* ignore */ } }
    }
    // the clip for queue item idx: only on a sentence's first chunk, never in text-only mode
    function clipAt(idx) {
      if (!clipFor || !makeAudio || P._forceCaptions) return null;
      const it = P.queue[idx];
      if (!it || (idx > 0 && P.queue[idx - 1].si === it.si) || P._noClip[it.si]) return null;
      return clipFor(P.sentences[it.si], P.lang) || null;
    }
    function allClipped() {
      if (!clipFor || !makeAudio || P._forceCaptions || !P.sentences.length) return false;
      return P.sentences.every((s, si) => !P._noClip[si] && !!clipFor(s, P.lang));
    }
    function clipFail(si, tok) {
      if (tok !== P._seq) return;
      P._noClip[si] = true; stopAudio(); clearTimers(); P._seq++;
      if (!P.captionsOnly && !P.voice && !chooseVoice()) P.captionsOnly = true;
      speakCurrent();
    }
    function playClip(url, it) {
      setState("playing");
      const tok = ++P._seq, si = it.si;
      const a = makeAudio(url);
      P._audio = a;
      try { a.playbackRate = rateNow(); } catch (e) { /* ignore */ }
      a.onended = () => {
        if (tok !== P._seq) return;
        P._audio = null;
        while (P.idx + 1 < P.queue.length && P.queue[P.idx + 1].si === si) P.idx++;   // the clip covered every chunk
        advanceFrom(tok, null)();
      };
      a.onerror = () => clipFail(si, tok);
      // a clip that never starts (stalled download) falls back; one that is playing is left alone
      P._wd = st(() => { if (tok === P._seq && !(a.currentTime > 0)) clipFail(si, tok); }, 12000);
      let pr = null;
      try { pr = a.play(); } catch (e) { clipFail(si, tok); return; }
      if (pr && typeof pr.catch === "function") pr.catch((e) => {
        if (tok !== P._seq) return;
        if (e && e.name === "NotAllowedError") { pauseKeep(); notice("storyTapToHear"); P._noticed = false; return; }
        clipFail(si, tok);
      });
    }

    function rateNow() { const r = Number(getRate()); return r > 0 ? r : 1; }

    function speakCurrent() {
      clearTimers();
      if (P.state === "idle" || P.state === "paused") return;
      if (P.idx >= P.queue.length) {
        if (P.complete) { finish(); return; }
        setState("loading"); return;                         // waiting for the rest of the story
      }
      const it = P.queue[P.idx];
      onCaption(it.si, P.sentences[it.si], P.sentences.length, P);
      const rate = rateNow();
      const clip = clipAt(P.idx);
      if (clip) { playClip(clip, it); return; }
      if (!P.captionsOnly && !P.voice && !chooseVoice()) { P.captionsOnly = true; noVoice(P.lang === "vi" ? "storyNoVoice" : "storyNoVoiceEn"); }
      if (P.captionsOnly) {
        // SKY-115: a recorded story on a device without a voice: the few live sentences (tonight's height, light time) have no
        // sound, so they are passed over instead of leaving a silent gap in the middle of the story
        if (P._nv && P.complete && !P._forceCaptions) { if (anyClip()) { P.idx++; speakCurrent(); return; } notice(P._nv); }
        setState("captions");
        P._timer = st(advanceFrom(P._seq, null), Math.max(1800, it.text.length * 65 / rate));
        return;
      }
      setState("playing");
      const u = new Utt(it.text);
      const tok = ++P._seq;
      u.lang = P.voice.lang; u.voice = P.voice; u.rate = rate;
      P._cur = u; P._refs.push(u);
      if (P._refs.length > 4) P._refs.shift();
      u.onend = advanceFrom(tok, u);
      u.onerror = (e) => {
        if (tok !== P._seq) return;
        const err = e && e.error;
        if (err === "interrupted" || err === "canceled") return;
        if (err === "not-allowed") { pauseKeep(); notice("storyTapToHear"); P._noticed = false; return; }
        advanceFrom(tok, u)();
      };
      P._wd = st(advanceFrom(tok, u), it.text.length * 110 / rate + 4000);
      try { synth.speak(u); } catch (e) { advanceFrom(tok, u)(); }
    }

    function advanceFrom(tok, u) {
      return function () {
        if (tok !== P._seq) return;                          // stale event from a cancelled or replaced utterance
        if (P.state === "idle" || P.state === "paused") return;
        clearTimers();
        P._seq++;
        P._cur = null;
        P.idx++;
        speakCurrent();
      };
    }

    function finish() {
      P.lastEnd = "done";
      clearTimers(); P._cur = null; P._refs.length = 0; P.queue = []; P.sentences = []; P.idx = 0;
      setState("idle");
      onCaption(-1, "", 0, P);
    }

    function startWhenVoicesReady() {
      if (chooseVoice()) { speakCurrent(); return; }
      setState("loading");
      const go = () => {
        if (P._vcT != null) { ct(P._vcT); P._vcT = null; }
        if (P._vc && synth && synth.removeEventListener) synth.removeEventListener("voiceschanged", P._vc);
        P._vc = null;
        if (P.state !== "loading") return;
        if (!chooseVoice()) {                                // still nothing after the wait: no voices on this device
          P.captionsOnly = true; noVoice(P.lang === "vi" ? "storyNoVoice" : "storyNoVoiceEn");
        }
        speakCurrent();
      };
      P._vc = go;
      if (synth && synth.addEventListener) synth.addEventListener("voiceschanged", go);
      P._vcT = st(go, 1500);
    }

    /* play(sentences, {lang, key, loading}) : call it inside the user gesture; the first sentence is spoken synchronously when voices are known.
       With loading:true the queue stays open for append() and is closed by close(). */
    P.play = function (sentences, opts) {
      opts = opts || {};
      P.stop("restart", true);
      P.lang = opts.lang === "en" ? "en" : "vi"; P.key = opts.key || "";
      P.queue = []; P.sentences = []; P.idx = 0; P.voice = null; P.captionsOnly = false; P._noticed = false; P._jumpSi = null; P._noClip = {}; P._nv = "";
      P.complete = !opts.loading;
      load(sentences || []);
      setState("loading");
      if (allClipped()) { speakCurrent(); return; }        // every sentence is recorded: no device voice needed
      startWhenVoicesReady();
    };
    P.append = function (sentences, done) {
      if (P.state === "idle") return;
      load(sentences || []);
      if (P._jumpSi != null) { const q = P.queue.findIndex((it) => it.si >= P._jumpSi); if (q >= 0) { P.idx = q; P._jumpSi = null; } }
      if (done !== false) P.complete = true;
      if (P.state === "loading" && P._vc == null) speakCurrent();
    };
    function pauseKeep() {
      if (P.state === "idle" || P.state === "paused") return;
      clearTimers(); P._seq++; P._cur = null; stopAudio();
      if (synth && !P.captionsOnly && typeof synth.cancel === "function") { try { synth.cancel(); } catch (e) { /* ignore */ } }
      if (P.idx < P.queue.length) { const si = P.queue[P.idx].si; while (P.idx > 0 && P.queue[P.idx - 1].si === si) P.idx--; }   // resume re-speaks the sentence
      setState("paused");
    }
    /* jumpTo(si): continue from sentence si (the next one that exists); past the end of a complete story it ends with lastEnd "end" */
    P.jumpTo = function (si) {
      if (P.state === "idle") return false;
      let q = P.queue.findIndex((it) => it.si >= si);
      if (q < 0) { if (P.complete) { P.stop("end"); return true; } q = P.queue.length; P._jumpSi = si; }   // the rest has not arrived yet
      clearTimers(); P._seq++; P._cur = null; stopAudio();
      if (synth && !P.captionsOnly && typeof synth.cancel === "function") { try { synth.cancel(); } catch (e) { /* ignore */ } }
      P.idx = q;
      if (P.state === "paused") { if (q < P.queue.length) onCaption(P.queue[q].si, P.sentences[P.queue[q].si], P.sentences.length, P); return true; }
      setState("loading"); speakCurrent(); return true;
    };
    P.pause = pauseKeep;
    /* Text only (no speech) on or off, also mid-sentence: the current sentence restarts in the new mode.
       The choice is kept for the next play(). */
    P.setCaptionsOnly = function (on) {
      P._forceCaptions = !!on;
      if (P.state === "idle") return;
      const wasPaused = P.state === "paused";
      pauseKeep();
      if (on) P.captionsOnly = true;
      else { P.captionsOnly = false; P._noticed = false; if (!allClipped() && !P.voice && !chooseVoice()) P.captionsOnly = true; }
      if (!wasPaused) P.resume();
    };
    P.resume = function () {
      if (P.state !== "paused") return;
      setState("loading");
      speakCurrent();
    };
    P.stop = function (reason, quiet) {
      clearTimers();
      if (P._vcT != null) { ct(P._vcT); P._vcT = null; }
      if (P._vc && synth && synth.removeEventListener) synth.removeEventListener("voiceschanged", P._vc);
      P._vc = null; P._seq++; P._cur = null; stopAudio();
      const was = P.state !== "idle";
      if (was) P.lastEnd = reason || "stop";
      if (was && synth && typeof synth.cancel === "function") { try { synth.cancel(); } catch (e) { /* ignore */ } }
      P._refs.length = 0; P.queue = []; P.sentences = []; P.idx = 0;
      if (was) { P.state = "idle"; if (!quiet) { onState("idle", P); onCaption(-1, "", 0, P); } }
      return was;
    };
    P.close = function () { P.complete = true; if (P.state === "loading" && P._vc == null && P.idx >= P.queue.length) finish(); };
    return P;
  }

  /* ---------------- templated narratives ---------------- */
  const RE_LC = /(Iab|Ia|Ib|VII|III|II|IV|VI|V|I)(?![A-Za-z])/;
  function lumClass(spect) {
    const s = String(spect || "").trim();
    if (!s) return "";
    if (/^D/.test(s)) return "D";
    const m = s.match(RE_LC);
    if (!m) return "";
    const c = m[1];
    if (c === "V") return "V";
    if (c === "III" || c === "II") return "III";
    if (c === "I" || c === "Ia" || c === "Iab" || c === "Ib") return "I";
    return "";
  }
  const CLS = { V: ["sao dãy chính", "main-sequence star"], III: ["sao khổng lồ", "giant"], I: ["sao siêu khổng lồ", "supergiant"], D: ["sao lùn trắng", "white dwarf"], "": ["ngôi sao", "star"] };
  const COL = {
    O: ["trắng xanh rất nóng", "hot blue-white"], B: ["trắng xanh rất nóng", "hot blue-white"], A: ["trắng", "white"], F: ["trắng ngà", "yellow-white"],
    G: ["vàng giống Mặt Trời", "yellow, like the Sun,"], K: ["cam", "orange"], M: ["đỏ và nguội hơn Mặt Trời", "red and cooler than the Sun"],
  };
  const ok = (x) => x != null && x !== "" && !(typeof x === "number" && !isFinite(x));

  function sig2(x) { if (!(x > 0)) return 0; const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; }
  /* distance rounding: < 20 one decimal, < 100 integer, < 1000 nearest 10, otherwise 2 significant figures */
  function roundDist(d) {
    if (d < 20) return Math.round(d * 10) / 10;
    if (d < 100) return Math.round(d);
    if (d < 1000) return Math.round(d / 10) * 10;
    return sig2(d);
  }
  function fmtNum(n, lang) {
    const opts = { maximumFractionDigits: 1, useGrouping: Math.abs(n) >= 10000 };
    try { return n.toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", opts); } catch (e) { return String(n); }
  }
  /* the year the light left: year - distLy, rounded like the distance; BC when negative */
  function lookbackYear(year, distLy, lang) {
    const y = year - distLy;
    const a = Math.abs(y);
    const r = a < 20 ? Math.round(a) : (a < 100 ? Math.round(a) : (a < 1000 ? Math.round(a / 10) * 10 : sig2(a)));
    const rr = distLy < 100 ? Math.round(a) : r;
    return y < 0 ? (lang === "vi" ? fmtNum(rr, lang) + " trước Công nguyên" : fmtNum(rr, lang) + " BC") : fmtNum(rr, lang);
  }
  function distText(distLy, lang, year) {
    const vi = lang === "vi";
    if (distLy < 15000) {
      const d = fmtNum(roundDist(distLy), lang);
      const tail = ok(year) ? (vi ? ", nên ánh sáng bạn thấy hôm nay đã rời nó vào khoảng năm " : ", so the light you see today left it around ") + lookbackYear(year, distLy, lang) : "";
      return vi ? "cách chúng ta khoảng " + d + " năm ánh sáng" + tail : "about " + d + " light-years away" + tail;
    }
    if (distLy < 1e6) {
      const d = fmtNum(sig2(distLy), lang);
      return vi ? "cách chúng ta khoảng " + d + " năm ánh sáng, nên ánh sáng bạn thấy đã đi chừng ngần ấy năm" : "about " + d + " light-years away, so its light has travelled for about that many years";
    }
    const mly = distLy / 1e6;
    const m = fmtNum(mly < 10 ? Math.round(mly * 10) / 10 : (mly < 100 ? Math.round(mly) : sig2(mly)), lang);
    return vi ? "cách chúng ta khoảng " + m + " triệu năm ánh sáng, nên ánh sáng bạn thấy đã lên đường cách đây chừng ngần ấy triệu năm" : "about " + m + " million light-years away, so its light set out about that many million years ago";
  }
  function magSentence(mag, lang) {
    if (!ok(mag)) return "";
    const vi = lang === "vi";
    if (mag <= 1.5) return vi ? "Đây là một trong những ngôi sao sáng nhất bầu trời." : "It is one of the brightest stars in the sky.";
    if (mag <= 6) return vi ? "Bạn có thể thấy nó bằng mắt thường ở nơi trời tối." : "It is visible to the naked eye from a dark site.";
    if (mag <= 9) return vi ? "Bạn cần ống nhòm để thấy nó." : "You need binoculars to see it.";
    return vi ? "Bạn cần kính thiên văn để thấy nó." : "You need a telescope to see it.";
  }
  const FOOT = { vi: "", en: "" };

  /* The generated stories live in story-templates.js (window.SkyStoryT); template() keeps the old entry point and returns the sentences only. */
  function templateT() {
    if (global.SkyStoryT) return global.SkyStoryT;
    try { return typeof require === "function" ? require("./story-templates.js") : null; } catch (e) { return null; }
  }
  function build(d, lang) { const T = templateT(); return T ? T.build(d, lang) : { sentences: [], secs: [] }; }
  function template(d, lang) { return build(d, lang).sentences; }

  /* ---------------- durations ---------------- */
  const WPS = { vi: 2.5, en: 2.5 };   // spoken words per second at rate 1; calibrate here
  /* estimated speaking time in seconds: words / WPS / rate + 0.3 s per spoken chunk */
  function estimateSec(sentences, lang, rate, maxChunk) {
    const r = rate > 0 ? rate : 1, mc = maxChunk || 160;
    let words = 0, chunks = 0;
    (sentences || []).forEach((s) => { const t = String(s || "").trim(); if (!t) return; words += t.split(/\s+/).length; chunks += chunk(t, mc).length; });
    return words / (WPS[lang === "en" ? "en" : "vi"]) / r + 0.3 * chunks;
  }
  /* "0:45", "1:25": rounded to 5 seconds */
  function fmtDur(sec) {
    const s = Math.max(0, Math.round(sec / 5) * 5), m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  /* merge the part files (window.SkyStoriesParts) into window.SkyStories = {v:3, items, topics, aliases}; safe to call again as parts arrive */
  function mergeParts(win) {
    win = win || global;
    const parts = win.SkyStoriesParts || [];
    const M = { v: 3, items: {}, topics: {}, aliases: {} };
    parts.forEach((p) => { ["items", "topics", "aliases"].forEach((k) => Object.assign(M[k], p[k] || {})); });
    win.SkyStories = M;
    return M;
  }

  const api = { clipKey, splitSentences, chunk, pickVoice, speechText, createPlayer, template, build, lumClass, roundDist, fmtNum, lookbackYear, distText, sig2, CLS, COL, FOOT, WPS, estimateSec, fmtDur, mergeParts };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyStory = api;
})(typeof window !== "undefined" ? window : globalThis);
