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
    return { id: p.id, dir8: p.dir8, bestAlt: p.bestAlt, bestAz: p.bestAz, peakAt: p.peakAt, from: p.from, to: p.to, mag: p.mag, upNow: nowMs >= p.from && nowMs <= p.to };
  }

  function dirName(d, lang) {
    const t = DIR[lang === "en" ? "en" : "vi"];
    return t[d] || String(d);
  }

  /* SKY-141: "right now" needs the direction computed for this moment (SkyTonight.nowAt): above the horizon in a dark
     sky. Without it, or with the planet set, or in daylight, the card only forecasts. */
  function upRightNow(now) {
    return !!now && now.alt > 0 && now.sunAlt < -6;
  }

  /* SKY-144: whose sky is this. demo = nobody chose a place: say so, with country and UTC offset. Otherwise name the
     chosen place and the zone its times are given in. */
  function placeLine(o) {
    const en = o.lang === "en";
    if (o.demo) {
      return en ? "Demo sky · Ho Chi Minh City, Vietnam (UTC+7)" : "Bầu trời mẫu · TP. Hồ Chí Minh, Việt Nam (UTC+7)";
    }
    return (en ? "📍 " + o.name + " · times in " : "📍 " + o.name + " · giờ theo ") + o.offset + (o.tz ? " (" + o.tz + ")" : "");
  }

  /* {title, line}. ctx: {lang, place, fmt(ms) -> "hh:mm", planetName(id), now: {alt, az, dir8, sunAlt}, nowMs} */
  function message(pick, ctx) {
    const en = ctx.lang === "en";
    const place = String(ctx.place || "").trim();
    /* SKY-068: the default place was never chosen by the user, and "GPS" is not a place: greet without one */
    const named = place && !ctx.preset && place !== "GPS";
    const at = place.replace(/^(Gần|Near) /, (m) => m.toLowerCase());   // "Gần Hồ Tây" → "ở gần Hồ Tây"
    const title = en ? (named ? "Hi from " + at + " 👋" : "Hi there 👋") : (named ? "Chào bạn ở " + at + " 👋" : "Chào bạn 👋");
    const pre = ctx.preset && place && !ctx.labelled ?   // labelled: the card already says it is the demo sky (placeLine)
       (en ? "For now this is for " + place + ". " : "Tạm tính cho " + place + ". ") : "";
    const out = (line) => ({ title, line: pre + line });
    if (!pick) {
      return out(en ? "No bright planet is up tonight, but the stars are: see how one of them will die." : "Đêm nay không có hành tinh sáng nào, nhưng sao thì có: xem một ngôi sao sẽ chết thế nào.");
    }
    const nm = ctx.planetName(pick.id), dir = dirName(pick.dir8, ctx.lang), win = ctx.fmt(pick.from) + "–" + ctx.fmt(pick.to);
    const peak = Number.isFinite(pick.peakAt) ? ctx.fmt(pick.peakAt) : "";
    const now = ctx.now;
    if (upRightNow(now)) {
      const az = Math.round(now.az) % 360, alt = Math.max(1, Math.round(now.alt)), low = now.alt < 10;
      const later = peak && pick.peakAt > ctx.nowMs;   // once the peak has passed there is nothing higher to wait for
      return out(en
        ? "Right now " + nm + " is up: look " + dirName(now.dir8, "en") + " (azimuth " + az + "°), " + alt + "° above the horizon" +
          (low ? ", close to the horizon where buildings and trees can hide it" : "") + "." +
          (later ? " Tonight it peaks " + pick.bestAlt + "° high in the " + dir + " at " + peak + ", visible until " + ctx.fmt(pick.to) + "." : "")
        : "Ngay lúc này " + nm + " đang ở trên trời: nhìn về hướng " + dirName(now.dir8, "vi") + " (phương vị " + az + "°), cao " + alt + "°" +
          (low ? ", sát chân trời nên dễ bị nhà cửa, cây che" : "") + "." +
          (later ? " Đêm nay nó lên cao nhất " + pick.bestAlt + "° về hướng " + dir + " lúc " + peak + ", thấy được tới " + ctx.fmt(pick.to) + "." : ""));
    }
    if (now && now.alt <= 0 && ctx.nowMs > pick.to) {
      return out(en
        ? nm + " has set for now. It was visible " + win + "."
        : nm + " đã lặn rồi. Nó thấy được trong khoảng " + win + ".");
    }
    return out(en
      ? "Tonight " + nm + " is the brightest planet: up to " + pick.bestAlt + "° high in the " + dir + (peak ? " at " + peak : "") + ", visible " + win + "."
      : "Tối nay " + nm + " là hành tinh sáng nhất: lên cao " + pick.bestAlt + "° về hướng " + dir + (peak ? " lúc " + peak : "") + ", thấy được " + win + ".");
  }

  /* SKY-143: the one star story everybody sees to its end. A fixed id in the code: no setting, address or storage value
     can name another, and it grants no other Pro feature. */
  const SAMPLE_STAR = "Betelgeuse";
  const isSample = (id) => id === SAMPLE_STAR;

  /* playback plan for a feature with a free preview: Pro (and the sample story) plays to the end with the closing scene;
     Explorer plays at the same speed up to cutU (the start of the locked part) and stops there */
  function previewPlan(o) {
    const durMs = o.durMs || 12000;
    if (o.pro || o.sample) return { stopU: 1, scene: true, durMs, locked: false };
    const cut = Number.isFinite(o.cutU) && o.cutU > 0 && o.cutU < 1 ? o.cutU : 0.6;
    return { stopU: cut, scene: false, durMs: Math.round(durMs * cut), locked: true };
  }

  const api = { KEY, shouldShow, markSeen, pickTarget, dirName, upRightNow, placeLine, message, previewPlan, SAMPLE_STAR, isSample };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyFirstRun = api;
})(typeof window !== "undefined" ? window : globalThis);
