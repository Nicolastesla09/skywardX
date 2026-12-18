/* SKY-042: the first-run card ("where you are, what to look at tonight") and the preview-then-lock playback plan.
   Pure (no DOM). UMD-style: module.exports under node, window.SkyFirstRun in the browser.
   The "seen" flag only decides whether a welcome card is shown again; it grants nothing. Previews are fixed shares of
   features drawn on the device, and every Pro decision still goes through SkyLicense.can(). */
(function (global) {
  "use strict";

  const KEY = "skw_firstrun_v1";
  const DIR = {
    vi: { N: "Bắc", NE: "Đông Bắc", E: "Đông", SE: "Đông Nam", S: "Nam", SW: "Tây Nam", W: "Tây", NW: "Tây Bắc" },
    en: { N: "north", NE: "north-east", E: "east", SE: "south-east", S: "south", SW: "south-west", W: "west", NW: "north-west" },
  };

  function shouldShow(store) {
    try { return !!store && !store.getItem(KEY); } catch (e) { return false; }
  }
  function markSeen(store) {
    try { if (store) store.setItem(KEY, "1"); } catch (e) { /* private mode: the card may show again, nothing else */ }
  }

  /* the brightest planet of tonight's list from SkyTonight.tonight(); upNow when nowMs is inside its window */
  function pickTarget(sky, nowMs) {
    const list = sky && Array.isArray(sky.planets) ? sky.planets : [];
    if (!list.length) return null;
    const p = list.reduce((a, b) => (b.mag < a.mag ? b : a));
    return { id: p.id, dir8: p.dir8, bestAlt: p.bestAlt, bestAz: p.bestAz, from: p.from, to: p.to, mag: p.mag, upNow: nowMs >= p.from && nowMs <= p.to };
  }

  function dirName(d, lang) {
    const t = DIR[lang === "en" ? "en" : "vi"];
    return t[d] || String(d);
  }

  /* {title, line}. ctx: {lang, place, fmt(ms) -> "hh:mm", planetName(id)} */
  function message(pick, ctx) {
    const en = ctx.lang === "en";
    const place = String(ctx.place || "").trim();
    /* SKY-068: the default place was never chosen by the user, and "GPS" is not a place: greet without one */
    const named = place && !ctx.preset && place !== "GPS";
    const at = place.replace(/^(Gần|Near) /, (m) => m.toLowerCase());   // "Gần Hồ Tây" → "ở gần Hồ Tây"
    const title = en ? (named ? "Hi from " + at + " 👋" : "Hi there 👋") : (named ? "Chào bạn ở " + at + " 👋" : "Chào bạn 👋");
    const pre = ctx.preset && place ? (en ? "For now this is for " + place + ". " : "Tạm tính cho " + place + ". ") : "";
    const out = (line) => ({ title, line: pre + line });
    if (!pick) {
      return out(en ? "No bright planet is up tonight, but the stars are: see how one of them will die." : "Đêm nay không có hành tinh sáng nào, nhưng sao thì có: xem một ngôi sao sẽ chết thế nào.");
    }
    const nm = ctx.planetName(pick.id), dir = dirName(pick.dir8, ctx.lang), win = ctx.fmt(pick.from) + "–" + ctx.fmt(pick.to);
    if (pick.upNow) {
      return out(en
        ? "Right now " + nm + " is up: look " + dir + ", up to " + pick.bestAlt + "° high tonight, visible until " + ctx.fmt(pick.to) + "."
        : "Ngay lúc này " + nm + " đang ở trên trời: nhìn về hướng " + dir + ", lên cao tới " + pick.bestAlt + "° đêm nay, thấy được tới " + ctx.fmt(pick.to) + ".");
    }
    return out(en
      ? "Tonight " + nm + " is the brightest planet: up to " + pick.bestAlt + "° high in the " + dir + ", visible " + win + "."
      : "Tối nay " + nm + " là hành tinh sáng nhất: lên cao " + pick.bestAlt + "° về hướng " + dir + ", thấy được " + win + ".");
  }

  /* playback plan for a feature with a free preview: Pro plays to the end with the closing scene; Explorer plays at the
     same speed up to cutU (the start of the locked part) and stops there */
  function previewPlan(o) {
    const durMs = o.durMs || 12000;
    if (o.pro) return { stopU: 1, scene: true, durMs, locked: false };
    const cut = Number.isFinite(o.cutU) && o.cutU > 0 && o.cutU < 1 ? o.cutU : 0.6;
    return { stopU: cut, scene: false, durMs: Math.round(durMs * cut), locked: true };
  }

  const api = { KEY, shouldShow, markSeen, pickTarget, dirName, message, previewPlan };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyFirstRun = api;
})(typeof window !== "undefined" ? window : globalThis);
