/* SKY-112: one short sentence per level of the universe map saying what is on screen, and which of them the user has
   closed (remembered per level). Pure, so it is testable in Node; the DOM wiring is in index.html. */
(function (global) {
  "use strict";
  const KEY = "skyward_levelguide_v1";
  const TEXT = {
    earth: ["Trái Đất và Mặt Trăng đúng tỉ lệ thật. Vòng lớn là đường đi của Mặt Trăng.", "Earth and the Moon at true scale. The large ring is the Moon's path."],
    solar: ["Các hành tinh quay quanh Mặt Trời. Khoảng cách đã thu gọn để nhìn được cả hệ.", "The planets around the Sun. Distances are compressed so the whole system fits."],
    neigh: ["Mỗi chấm là một ngôi sao gần Mặt Trời. Vòng tròn cho biết khoảng cách. Bấm một sao để xem.", "Each dot is a star near the Sun. The rings show distance. Tap a star to see it."],
    galaxy: ["Dải Ngân Hà nhìn từ bên ngoài. Ghim vàng là chỗ của chúng ta.", "The Milky Way seen from outside. The gold pin is where we are."],
    local: ["Các thiên hà hàng xóm của Dải Ngân Hà. Lớn nhất là Tiên Nữ (M31).", "The galaxies next to the Milky Way. The largest is Andromeda (M31)."],
    lani: ["Laniakea: siêu đám chứa Dải Ngân Hà. Mỗi chấm là một thiên hà.", "Laniakea, the supercluster the Milky Way belongs to. Each dot is a galaxy."],
    universe: ["Toàn bộ vũ trụ quan sát được. Vỏ ngoài là ánh sáng cổ nhất còn thấy được.", "The whole observable universe. The outer shell is the oldest light we can see."],
  };
  // the other two distance scales of the Solar System are linear, so nothing is compressed there
  const SOLAR_TRUE = ["Các hành tinh quay quanh Mặt Trời. Khoảng cách đúng tỉ lệ thật.", "The planets around the Sun. Distances are to scale."];

  function text(level, lang, opts) {
    const scale = opts && opts.scale;
    const row = level === "solar" && scale && scale !== "log" ? SOLAR_TRUE : (Object.prototype.hasOwnProperty.call(TEXT, level) ? TEXT[level] : null);
    return row ? row[lang === "en" ? 1 : 0] : "";
  }
  /* the closed levels, from the stored string; anything unreadable counts as none closed */
  function parseHidden(raw) {
    try { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch (e) { return []; }
  }
  function isHidden(raw, level) { return parseHidden(raw).indexOf(level) >= 0; }
  function hide(raw, level) {
    const a = parseHidden(raw);
    if (a.indexOf(level) < 0) a.push(level);
    return JSON.stringify(a);
  }

  const api = { KEY, LEVELS: Object.keys(TEXT), text, parseHidden, isHidden, hide };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyLevelGuide = api;
})(typeof window !== "undefined" ? window : globalThis);
