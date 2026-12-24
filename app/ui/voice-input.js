/* SkyVoiceInput (SKY-134): one interface over the browser's speech recognition and the Capacitor plugin.
   create(env) → { engine, available, start({lang}), stop, setLang, listening, on(type, fn) → off }
   Events: partial {text, lang}, final {text, alternatives, lang}, error {code, message, lang}, end {lang}.
   Listens only after start(); one phrase per start. Records and stores nothing itself, but the recogniser of the
   browser or phone may send the audio to its maker's servers — say so before the first use.
   In the native app only the plugin is used (that the Android WebView can recognise speech is not confirmed).
   Plugin: @capacitor-community/speech-recognition 8. On Android, with partialResults it answers start() at once and
   never reports a failure, so the session also asks isListening() every WATCH_MS to learn that it ended.
   All browser objects come from env, so it runs under node. window.SkyVoiceInput in the browser. */
(function (global) {
  "use strict";

  const LOCALES = { vi: "vi-VN", en: "en-US" };
  const MESSAGES = {
    unsupported: ["Máy hoặc trình duyệt này chưa nhận được giọng nói. Hãy gõ vào ô tìm kiếm.", "This device or browser cannot recognise speech. Please type in the search box."],
    denied: ["Chưa được dùng micro. Hãy cho phép Micro trong cài đặt của trình duyệt hoặc điện thoại.", "Microphone not allowed. Allow it in your browser or phone settings."],
    network: ["Không kết nối được dịch vụ giọng nói. Kiểm tra mạng rồi thử lại.", "Could not reach the speech service. Check your connection and try again."],
    "no-speech": ["Chưa nghe thấy gì. Bấm 🎤 rồi nói gần máy hơn.", "I didn't hear anything. Tap 🎤 and speak closer to the device."],
    "no-mic": ["Không tìm thấy micro. Kiểm tra micro rồi thử lại.", "No microphone found. Check it and try again."],
    busy: ["Micro đang bận. Đợi một chút rồi bấm lại.", "The microphone is busy. Wait a moment and tap again."],
    language: ["Máy chưa hỗ trợ ngôn ngữ này. Hãy đổi VI | EN.", "This language is not supported here. Switch VI | EN."],
    unknown: ["Nhận giọng nói bị lỗi. Hãy thử lại.", "Speech recognition failed. Please try again."],
  };
  const message = (code, lang) => (MESSAGES[code] || MESSAGES.unknown)[lang === "en" ? 1 : 0];

  const WEB_ERRORS = { "not-allowed": "denied", "service-not-allowed": "unsupported", network: "network", "no-speech": "no-speech", "audio-capture": "no-mic", "language-not-supported": "language" };
  // the plugin only hands over Android's English error text
  function nativeError(e) {
    const s = String((e && (e.message || e)) || "").toLowerCase();
    if (/permission/.test(s)) return "denied";
    if (/network|server/.test(s)) return "network";
    if (/no match|no speech/.test(s)) return "no-speech";
    if (/busy/.test(s)) return "busy";
    if (/audio/.test(s)) return "no-mic";
    if (/language/.test(s)) return "language";
    if (/not available|unavailable|not implemented/.test(s)) return "unsupported";
    return "unknown";
  }

  function create(env) {
    const e = env || {};
    const win = e.window || global;
    const later = e.setTimeout || ((fn, ms) => setTimeout(fn, ms));
    const cancel = e.clearTimeout || ((id) => clearTimeout(id));
    const MAX_MS = e.maxMs || 15000, SILENCE_MS = e.silenceMs || 8000, SETTLE_MS = e.settleMs || 800, RESTART_MS = 250, WATCH_MS = e.watchMs || 700;
    const listeners = { partial: [], final: [], error: [], end: [] };
    let cur = null;

    const capacitor = () => e.capacitor || win.Capacitor;
    const isNative = () => { const c = capacitor(); return !!(c && c.isNativePlatform && c.isNativePlatform()); };
    const plugin = () => { const c = capacitor(); return (c && c.Plugins && c.Plugins.SpeechRecognition) || null; };
    const Web = () => win.SpeechRecognition || win.webkitSpeechRecognition || null;
    const engine = () => (isNative() ? (plugin() ? "native" : "none") : Web() ? "web" : "none");

    function emit(type, data) {
      for (const fn of listeners[type].slice()) { try { fn(data); } catch (err) { if (win.console) win.console.error(err); } }
    }
    function on(type, fn) {
      listeners[type].push(fn);
      return () => { const i = listeners[type].indexOf(fn); if (i >= 0) listeners[type].splice(i, 1); };
    }

    const timer = (s, name, fn, ms) => { cancel(s.timers[name]); s.timers[name] = later(fn, ms); };
    function release(s) {
      for (const k of Object.keys(s.timers)) cancel(s.timers[k]);
      if (s.rec) { s.rec.onresult = s.rec.onerror = s.rec.onend = null; }
      for (const h of s.handles) Promise.resolve(h).then((x) => x && x.remove && x.remove()).catch(() => {});
      s.handles = [];
    }
    function quietly(s) {   // stop the engine of a session nobody listens to any more
      try { if (s.rec) s.rec.abort(); } catch (err) { /* already stopped */ }
      if (s.plugin && s.micOn) { try { Promise.resolve(s.plugin.stop()).catch(() => {}); } catch (err) { /* ignore */ } }
    }
    /* the only way a session ends: final or error (or neither, after stop), then end — once */
    function finish(s, code) {
      if (s !== cur) return;
      cur = null;
      release(s);
      const lang = s.lang;
      if (s.text) emit("final", { text: s.text, alternatives: s.alternatives.length ? s.alternatives : [s.text], lang });
      else {
        const nav = win.navigator;
        const c = code || (s.stopped ? "" : nav && nav.onLine === false ? "network" : "no-speech");
        if (c) emit("error", { code: c, message: message(c, lang), lang });
      }
      emit("end", { lang });
    }
    function heard(s, text, alternatives) {
      if (!text) return;
      s.text = text;
      s.alternatives = alternatives || [];
      emit("partial", { text, lang: s.lang });
    }

    function runWeb(s) {
      const Rec = Web();
      try {
        const rec = (s.rec = new Rec());
        rec.lang = LOCALES[s.lang];
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 3;
        rec.onresult = (ev) => {
          if (s !== cur) return;
          const results = Array.from(ev.results || []);
          const text = results.map((r) => r[0].transcript).join("").trim();
          heard(s, text, results.length === 1 ? Array.from(results[0]).map((a) => a.transcript.trim()) : [text]);
        };
        rec.onerror = (ev) => { if (ev.error !== "aborted") s.error = WEB_ERRORS[ev.error] || "unknown"; };
        rec.onend = () => finish(s, s.error);
        rec.start();
        timer(s, "max", () => { quietly(s); finish(s); }, MAX_MS);
      } catch (err) {
        finish(s, err && err.name === "InvalidStateError" ? "busy" : err && err.name === "NotAllowedError" ? "denied" : "unknown");
      }
    }

    async function runNative(s) {
      const p = (s.plugin = plugin());
      try {
        const a = await p.available();
        if (s !== cur) return;
        if (!a || !a.available) return finish(s, "unsupported");
        let perm = await p.checkPermissions();
        if (s !== cur) return;
        if (!perm || perm.speechRecognition !== "granted") perm = await p.requestPermissions();
        if (s !== cur) return;
        if (!perm || perm.speechRecognition !== "granted") return finish(s, "denied");
        const close = () => { quietly(s); finish(s); };
        const settle = () => timer(s, "settle", close, SETTLE_MS);
        s.handles.push(await p.addListener("partialResults", (d) => {
          if (s !== cur) return;
          const m = (d && d.matches) || [];
          heard(s, String(m[0] || "").trim(), m.slice(0, 3));
          cancel(s.timers.silence);
          if (s.ending) settle();
        }));
        s.handles.push(await p.addListener("listeningState", (d) => {
          if (s !== cur || !d || d.status !== "stopped") return;
          s.ending = true;   // the last result can arrive after this
          settle();
        }));
        if (s !== cur) return release(s);
        s.micOn = true;
        timer(s, "max", close, MAX_MS);
        timer(s, "silence", close, SILENCE_MS);   // with partial results the plugin may swallow "no speech"
        const r = await p.start({ language: LOCALES[s.lang], maxResults: 3, partialResults: true, popup: false });
        if (s !== cur) return;
        if (r && r.matches && r.matches.length) { heard(s, r.matches[0], r.matches.slice(0, 3)); close(); return; }
        /* @capacitor-community/speech-recognition 8 (Android): with partialResults it answers start() at once and then
           rejects Android's errors (no match, network, busy…) on that already-answered call, so nothing reaches us — and
           no "stopped" event comes either. Its isListening() does turn false when the recogniser ended or failed, so ask
           it; the end is then handled like "stopped" (a last result may still arrive), not left to the 8 s silence timer. */
        if (typeof p.isListening === "function") {
          const watch = () => timer(s, "watch", async () => {
            let listening = true;
            try { const st = await p.isListening(); listening = !(st && st.listening === false); } catch (err) { /* cannot ask: the silence timer still ends it */ }
            if (s !== cur) return;
            if (listening) return watch();
            if (!s.ending) { s.ending = true; settle(); }
          }, WATCH_MS);
          watch();
        }
      } catch (err) {
        finish(s, nativeError(err));
      }
    }

    function session(lang) {
      return { lang, text: "", alternatives: [], timers: {}, handles: [], rec: null, plugin: null, micOn: false, running: false, stopped: false, ending: false, error: "" };
    }
    function run(s) {
      s.running = true;
      if (engine() === "native") runNative(s); else runWeb(s);
    }
    function start(opts) {
      const lang = String((opts && opts.lang) || "vi").slice(0, 2) === "en" ? "en" : "vi";
      let delay = 0;
      if (cur) {
        if (cur.lang === lang && !cur.stopped) return false;
        const old = cur;
        cur = null;
        release(old);
        quietly(old);
        delay = RESTART_MS;   // the old microphone needs a moment to close
      }
      if (e.stopSpeech) { try { e.stopSpeech(); } catch (err) { /* narration must not block the mic */ } }
      const s = (cur = session(lang));
      if (engine() === "none") { finish(s, "unsupported"); return false; }
      if (delay) timer(s, "restart", () => run(s), delay); else run(s);
      return true;
    }
    function stop() {
      const s = cur;
      if (!s || s.stopped) return;
      s.stopped = true;
      // not listening yet (waiting for permission or the restart): just leave
      if (!s.rec && !s.micOn) { finish(s); return; }
      try { if (s.rec) s.rec.stop(); else Promise.resolve(s.plugin.stop()).catch(() => {}); } catch (err) { /* ignore */ }
      timer(s, "settle", () => finish(s), s.rec ? 2000 : SETTLE_MS);
    }
    const setLang = (lang) => (cur ? start({ lang }) : false);
    /* drop the session: the microphone closes and nothing heard is reported */
    function abort() {
      const s = cur;
      if (!s) return;
      cur = null;
      release(s);
      quietly(s);
    }

    return { engine, available: () => engine() !== "none", start, stop, abort, setLang, listening: () => !!cur, on };
  }

  const api = { create, message, LOCALES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyVoiceInput = api;
})(typeof window !== "undefined" ? window : globalThis);
