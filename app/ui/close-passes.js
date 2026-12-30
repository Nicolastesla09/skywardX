/* SKY-235: asteroids that pass near the Earth in the coming weeks, a quiet list in the 🔔 tab, from the daily file
   (assets/live/daily.json). Nothing is drawn when there is no file. Text goes on the page with textContent only.
   module.exports under node, window.SkyClosePasses in the browser. */
(function (global) {
  "use strict";
  const AU_KM = 149597870.7, LUNAR_KM = 384400, SHOWN = 3;
  let open = false, turn = 0;

  // metres: the measured size, or the range an absolute magnitude H allows for albedos of 0.25 down to 0.05
  function sizeM(p) {
    if (p.km > 0) return [p.km * 1000];
    if (!Number.isFinite(p.h)) return null;
    return [0.25, 0.05].map((albedo) => 1329e3 / Math.sqrt(albedo) * Math.pow(10, -p.h / 5));
  }
  const upcoming = (data, now) => ((data && Array.isArray(data.close) && data.close) || [])
    .filter((p) => p && p.au > 0 && Date.parse(p.t) >= now - 12 * 3600e3).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));

  function words(p, lang, tz) {
    const en = lang === "en", loc = en ? "en-GB" : "vi-VN";
    const num = (v, o) => v.toLocaleString(loc, o);
    const two = (v) => num(v, { maximumSignificantDigits: 2 });
    const km = p.au * AU_KM, ld = km / LUNAR_KM, digits = ld < 1 ? 2 : 1;
    const opts = { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" };
    let day;
    try { day = new Intl.DateTimeFormat(loc, Object.assign({ timeZone: tz || undefined }, opts)).format(new Date(p.t)); }
    catch (e) { day = new Intl.DateTimeFormat(loc, opts).format(new Date(p.t)); }
    const s = sizeM(p);
    return {
      name: String(p.name || p.id),
      day,
      dist: num(ld, { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (en ? " × Moon distance" : " lần khoảng cách Mặt Trăng") +
        " · " + num(Math.round(km / 1000) * 1000) + " km",
      size: !s ? "" : s.length === 1 ? (en ? "Size " : "Cỡ ") + two(s[0]) + (en ? " m (measured)" : " m (đã đo)")
        : (en ? "Size about " : "Cỡ khoảng ") + two(s[0]) + "–" + two(s[1]) + (en ? " m (from brightness)" : " m (ước tính từ độ sáng)"),
      speed: num(p.v, { maximumFractionDigits: 1 }) + " km/s",
    };
  }
  function dayText(iso, lang) {
    const d = String(iso).slice(0, 10);
    return lang === "en" ? d : d.slice(8) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4);
  }

  const el = (tag, cls, text) => { const e = global.document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function styles() {
    if (global.document.getElementById("close-pass-css")) return;
    const s = el("style", "", ".cp-row{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}.cp-row .news-h{margin:0;flex:1 1 auto}" +
      ".cp-day{font:500 12px 'JetBrains Mono',monospace;color:#9AA3B5}.cp-note{font-size:12px;color:#9AA3B5;line-height:1.45}" +
      ".cp-btn{min-height:44px;padding:0 14px;border-radius:10px;font-size:13px;color:#DFBC72;border:1px solid rgba(223,188,114,.4)}" +
      "#news-close:empty{display:none}");
    s.id = "close-pass-css";
    global.document.head.appendChild(s);
  }

  function draw(box, data, lang, opts) {
    const en = lang === "en", now = opts.now || Date.now(), list = upcoming(data, now);
    if (!list.length) { box.replaceChildren(); return; }
    styles();
    const head = el("h3", "text-[12px] font-mono uppercase tracking-wider text-jade", en ? "Asteroids passing near" : "Tiểu hành tinh sắp bay sát");
    const intro = el("p", "cp-note", en ? "Passes within 20 Moon distances in the next 60 days. Visits like these happen all the time."
      : "Những lần bay qua trong vòng 20 lần khoảng cách Mặt Trăng, 60 ngày tới. Đây là chuyện vẫn xảy ra thường xuyên.");
    const rows = (open ? list : list.slice(0, SHOWN)).map((p) => {
      const w = words(p, lang, opts.tz), card = el("article", "news-card"), top = el("div", "cp-row");
      card.dataset.pass = p.id;
      top.append(el("p", "news-h", w.name), el("span", "cp-day", w.day));
      card.append(top, el("p", "news-b", w.dist), el("p", "cp-note", [w.size, w.speed].filter(Boolean).join(" · ")));
      // the solar map's small worlds (SKY-237), when they are there and know this one
      const sw = global.SkySmallWorlds, map = global.SkySmallWorldsUI;
      if (sw && sw.find && map && map.show && sw.find(p.id)) {
        const b = el("button", "cp-btn", en ? "Show on the map" : "Xem trên bản đồ");
        b.type = "button"; b.addEventListener("click", () => { if (opts.leave) opts.leave(); map.show(p.id); });
        card.appendChild(b);
      }
      return card;
    });
    const more = list.length > SHOWN ? el("button", "cp-btn", open ? (en ? "Show fewer" : "Thu gọn") : (en ? "Show all " : "Xem cả ") + list.length + (en ? "" : " lần")) : null;
    if (more) {
      more.type = "button"; more.id = "close-pass-more"; more.setAttribute("aria-expanded", String(open));
      more.addEventListener("click", () => { open = !open; draw(box, data, lang, opts); });
    }
    const made = (data.stale && data.stale.close) || data.made;
    const foot = el("p", "cp-note", (en ? "Data of " : "Số liệu ngày ") + dayText(made, lang) + " · NASA/JPL");
    box.replaceChildren(...[head, intro, ...rows, more, foot].filter(Boolean));
  }

  async function render(box, lang, opts) {
    if (!box || !global.SkyLive) return;
    const mine = ++turn;
    const data = await global.SkyLive.load("daily");
    if (mine !== turn) return;   // a later call (another language) wins
    draw(box, data, lang, opts || {});
    const sw = global.SkySmallWorlds;
    if (data && sw && sw.load && (await sw.load()) && mine === turn) draw(box, data, lang, opts || {});   // now with its buttons
  }

  const api = { render, upcoming, words, sizeM };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyClosePasses = api;
})(typeof window !== "undefined" ? window : globalThis);
