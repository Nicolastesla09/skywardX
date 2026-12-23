/* SkyCosmosMedia (SKY-137): joins the sound (assets/cosmos-audio.js) and the narration (app/astronomy/cosmic-narration.js)
   to the history-of-the-universe screen: two remembered switches, audio only after a tap, narration that follows the epoch,
   and silence on pause, close, hidden page or another voice. The epoch's description on screen stays the subtitle.
   create(o): o = {soundButton, voiceButton, lang(), get(key), set(key, value), createPlayer(), silenceOthers(), Context}
   Call unlock() inside the tap, then frame({t, id, playing}) on every frame and after every button. */
(function (global) {
  "use strict";
  const KEY = "skw_cosmos_media_v1";
  const SCRUB_MS = 2500;   // how long the sound follows a slider that moves while the history is paused
  const TXT = {
    vi: { sound: "Âm thanh (mô phỏng)", voice: "Giọng kể", on: "Đang bật", off: "Đang tắt" },
    en: { sound: "Sound (simulated)", voice: "Narration", on: "On", off: "Off" },
  };

  function create(o) {
    const A = global.SkyCosmosAudio, N = global.SkyCosmicNarration;
    const now = o.now || (() => Date.now());
    const prefs = A ? A.parsePrefs(o.get(KEY)) : { sound: false, voice: false };
    let ctx = null, sound = null, player = null, narrator = null, scrubUntil = 0, last = null, said = "", live = false;
    const lang = () => (o.lang() === "en" ? "en" : "vi");

    function narr() {
      if (!narrator && N) { player = o.createPlayer(); if (player) narrator = N.createNarrator({ player }); }
      return narrator;
    }
    /* inside a tap: browsers only let sound start from one */
    function unlock() {
      if (!prefs.sound || !A) return;
      if (!sound) {
        const C = o.Context || global.AudioContext || global.webkitAudioContext;
        if (!C) return;
        try { ctx = new C(); sound = A.create(ctx); } catch (e) { ctx = null; sound = null; return; }
      }
      if (ctx.state === "suspended" && ctx.resume) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    }
    function labels() {
      const T = TXT[lang()];
      for (const [btn, key, icon] of [[o.soundButton, "sound", "🔊"], [o.voiceButton, "voice", "🗣️"]]) {
        if (!btn) continue;
        const on = !!prefs[key];
        const text = (on ? icon : key === "sound" ? "🔇" : "🤐") + " " + T[key];
        if (btn.textContent !== text) btn.textContent = text;
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.title = T[key] + ": " + (on ? T.on : T.off);
      }
    }
    const speaking = () => !!player && (player.state === "playing" || player.state === "captions" || player.state === "loading");
    /* narrator.busy() also covers the short wait after a jump */
    const busy = () => !!(prefs.voice && narrator && narrator.busy());

    /* jump: the person moved there (slider, previous, next, today), so it is read even while paused */
    function frame(f) {
      last = f;
      const active = f.playing || !!f.jump;
      if (active && !live) { live = true; o.silenceOthers(); }
      if (f.jump) scrubUntil = now() + SCRUB_MS;
      const key = f.id + ":" + lang();
      if (prefs.voice && active) {
        const n = narr();
        if (n) {
          if (player.state === "paused") {
            if (key === said) player.resume();
            else n.stop();
          }
          said = key;
          n.show(f.id, lang(), { jump: !!f.jump });
        }
      }
      if (sound) {
        if (prefs.sound && (f.playing || now() < scrubUntil)) {
          sound.start();
          sound.duck(busy() && player.state !== "captions");
          sound.update(f.t);
        } else sound.stop();
      }
    }
    /* the history was paused: keep the sentence, to finish it on play */
    function pause() {
      scrubUntil = 0;
      if (sound) sound.stop();
      if (!narrator) return;
      if (speaking()) player.pause();
      else if (narrator.busy()) { narrator.stop(); said = ""; }
    }
    /* close, hidden page, another voice */
    function stop() {
      scrubUntil = 0; live = false; said = "";
      if (sound) sound.stop();
      if (narrator) narrator.stop();
    }
    function close() {
      stop();
      if (narrator) narrator.reset();
      last = null;
      if (ctx && ctx.suspend && ctx.state === "running") { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); }
    }
    /* the app's language changed: go on in the new one if something was being read */
    function languageChanged(f) {
      labels();
      if (!narrator || !f) return;
      const was = speaking() || narrator.busy();
      narrator.stop(); said = "";
      if (was || f.playing) frame(Object.assign({}, f, { jump: !f.playing }));
    }
    function toggle(key) {
      prefs[key] = !prefs[key];
      if (A) o.set(KEY, A.serializePrefs(prefs));
      labels();
      if (key === "sound") {
        unlock();
        if (!prefs.sound) { if (sound) sound.stop(); }
        else { scrubUntil = now() + SCRUB_MS; o.silenceOthers(); }
      } else if (!prefs.voice) { if (narrator) narrator.stop(); said = ""; }
      else if (last) { o.silenceOthers(); frame(Object.assign({}, last, { jump: !last.playing })); }
    }

    if (o.soundButton) o.soundButton.addEventListener("click", () => toggle("sound"));
    if (o.voiceButton) o.voiceButton.addEventListener("click", () => toggle("voice"));
    labels();
    return {
      unlock, frame, pause, stop, close, busy, labels, languageChanged,
      state: () => ({ prefs: Object.assign({}, prefs), voice: player ? player.state : "idle", key: player ? player.key : "", lang: player ? player.lang : "", sentences: player ? player.sentences.slice() : [], sound: !!(sound && sound.running), context: ctx ? ctx.state : "" }),
    };
  }

  global.SkyCosmosMedia = { create, KEY };
})(typeof window !== "undefined" ? window : globalThis);
