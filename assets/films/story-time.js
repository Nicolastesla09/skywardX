/* SKY-226: with the story on, film time follows the words. Pure (no page, no sound), so it is testable in node.
   A chapter's film seconds are shared among its sentences by their length (halved again for "both" languages).
   The film glides through a share at the estimated speaking time, slows near its end while a slow voice finishes,
   and catches up, never faster than a few film seconds a second, when the voice has moved on. It never goes back,
   and never leaves a chapter before the voice does. */
(function (root) {
  "use strict";
  const PAD = 0.8, KNEE = 0.7, ROOM = 0.295;

  // seconds a sentence takes on the engine's reading timer, the pause after it included (also the first guess for a voice)
  const estimate = (text) => Math.max(2.2, text.length / 14) + 0.25;

  /* starts: the first film second of each chapter; list: one {vi, en} of sentences for each chapter.
     The fades at both ends of a chapter are left out of the shares: the film crosses them as it catches up. */
  function plan(starts, dur, list, mode) {
    const out = [], langs = mode === "both" ? ["vi", "en"] : [mode === "en" ? "en" : "vi"];
    starts.forEach((t0, ch) => {
      const t1 = ch + 1 < starts.length ? starts[ch + 1] : dur, pad = Math.min(PAD, (t1 - t0) * 0.12), a0 = t0 + pad, b0 = t1 - pad;
      const sizes = list[ch].vi.map((_, k) => langs.reduce((n, l) => n + list[ch][l][k].length, 0)), total = sizes.reduce((a, b) => a + b, 0) || 1;
      let x = a0;
      sizes.forEach((size, line) => {
        const share = (b0 - a0) * size / total, end = x + share;
        langs.forEach((l, part) => out.push({ ch, line, part, a: x + share * part / langs.length, b: x + share * (part + 1) / langs.length, end, text: list[ch][l][line] }));
        x = end;
      });
    });
    return out;
  }

  // the sentence that belongs to film second t: always one of the chapter t is in
  function find(segs, starts, t) {
    let ch = 0;
    while (ch + 1 < starts.length && starts[ch + 1] <= t) ch++;
    let best = null;
    for (const s of segs) if (s.ch === ch && (!best || s.a <= t + 1e-6)) best = s;
    return best;
  }
  const at = (segs, ch, line, part) => segs.find((s) => s.ch === ch && s.line === line && s.part === part) || null;

  // 0..1 of the share against spoken time: straight, then easing towards (never reaching) the end
  const curve = (u) => (u < KNEE ? Math.max(0, u) : KNEE + ROOM * (u - KNEE) / (u - KNEE + ROOM));

  function follower() {
    let from = 0, to = 0, sec = 1, gone = 0;
    return {
      // a sentence starts (or starts again) with the film at t and about `seconds` of talking ahead
      aim(seg, t, seconds) {
        from = Math.max(seg.a, t);
        to = Math.max(from, from < seg.b - 0.05 ? seg.b : seg.end);
        sec = Math.max(0.2, seconds);
        gone = 0;
      },
      // the film second after dt more seconds of talking
      step(t, dt) {
        gone += dt;
        const goal = from + (to - from) * curve(gone / sec);
        if (goal <= t) return t;
        const rate = (to - from) / sec, speed = Math.min(Math.max(3, rate * 3), rate + (goal - t) * 4);
        return Math.min(goal, t + speed * dt);
      },
      get elapsed() { return gone; },
    };
  }

  // SKY-233: film second after dt real seconds at this speed: the story's follower sets the pace, or the clock alone
  const tick = (t, dt, rate, follow, dur) => (follow ? follow.step(t, dt * rate) : Math.min(dur, t + dt * rate));

  const api = { estimate, plan, find, at, curve, follower, tick };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FilmStoryTime = api;
})(typeof window !== "undefined" ? window : globalThis);
