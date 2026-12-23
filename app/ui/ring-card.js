/* SkyRingCard (SKY-123): "ice or dust?" — the card of a tap on Saturn's rings, in the shared #sky-hit-card.
   Zone names, optical depth and texts come from SkyRings (assets/sky-rings.js). window.SkyRingCard in the browser. */
(function (global) {
  "use strict";
  /* km from Saturn's centre; false when there is no ring zone there */
  function show(km, lang) {
    const R = global.SkyRings, C = global.SkyCard, zone = R && R.zoneAt(km);
    if (!zone || !C) return false;
    const en = lang === "en", L = en ? "en" : "vi", T = R.CARD[L], Z = zone[L];
    const num = (v, o) => v.toLocaleString(en ? "en-US" : "vi-VN", o);
    C.show({
      key: "ring:" + zone.id,
      title: Z.name,
      lines: [
        T.distance + ": " + num(Math.round(km / 10) * 10) + " km",
        T.tau + ": " + num(zone.tau, { maximumFractionDigits: 3 }),
        Z.text,
        T.title + " " + T.intro,
        T.note,
      ],
      link: { href: R.CARD.sourceUrl, label: T.source },
      closeLabel: en ? "Close" : "Đóng",
    });
    return true;
  }
  global.SkyRingCard = { show };
})(window);
