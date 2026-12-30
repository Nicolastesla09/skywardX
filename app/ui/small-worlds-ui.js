/* SKY-237: comets and near-Earth asteroids in the app: the card, the search rows, names on the map, and the one way
   in by designation (SkySmallWorldsUI.show). index.html hands over what it owns through init(). */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180, AU_KM = 149597870.7, LD_KM = 384400;
  const SW = () => global.SkySmallWorlds;
  let app = null, follow = null, shownId = "", nextCard = 0, comets = false;

  const en = () => app.lang() === "en";
  const nf = (v, d) => v.toLocaleString(en() ? "en-US" : "vi-VN", { maximumFractionDigits: d });
  const day = (jd) => new Date(SW().msOfJd(jd)).toLocaleDateString(en() ? "en-GB" : "vi-VN", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
  const jdNow = () => SW().jdOfMs(app.simMs());
  /* the Earth, heliocentric ecliptic J2000 */
  function earth(jd) {
    const A = global.Astronomy, v = A.HelioVector(A.Body.Earth, new Date(SW().msOfJd(jd))), e = 23.4392911 * DEG;
    return [v.x, v.y * Math.cos(e) + v.z * Math.sin(e), -v.y * Math.sin(e) + v.z * Math.cos(e)];
  }
  function where(o, jd) {
    const p = SW().position(o, jd), E = earth(jd);
    return { p, r: Math.hypot(p[0], p[1], p[2]), d: Math.hypot(p[0] - E[0], p[1] - E[1], p[2] - E[2]) };
  }
  function kindName(o, vi) {
    if (o.kind === "visitor") return vi ? "Khách liên sao" : "Interstellar visitor";
    if (o.kind === "neo") return o.pha ? (vi ? "Tiểu hành tinh gần Trái Đất · được theo dõi kỹ" : "Near-Earth asteroid · watched closely") : (vi ? "Tiểu hành tinh gần Trái Đất" : "Near-Earth asteroid");
    if (o.prefix === "D") return vi ? "Sao chổi đã tan hoặc mất dấu" : "Comet, destroyed or lost";
    if (SW().oneVisit(o)) return vi ? "Sao chổi chu kỳ rất dài" : "Long-period comet";
    return vi ? "Sao chổi quay lại đều" : "Returning comet";
  }
  // diameter range from H for the usual spread of how dark an asteroid is (albedo 0.25 to 0.05)
  const sizeFromH = (H) => [0.25, 0.05].map((a) => (1329 / Math.sqrt(a)) * Math.pow(10, -H / 5));
  const km = (v) => (v < 1 ? nf(Math.round(v * 100) * 10, 0) + " m" : nf(v, v < 10 ? 1 : 0) + " km");

  const sentence = (vi) => (v, e) => (vi ? v : e);
  const month = (c) => c.month + "/" + c.year;
  /* Apophis, 13 April 2029: JPL's own figures for the pass */
  const PASS = {
    "99942": {
      vi: "13/4/2029 nó bay cách tâm Trái Đất khoảng 38.000 km, tức khoảng 32.000 km trên mặt đất (số của JPL).",
      en: "On 13 April 2029 it passes about 38,000 km from the Earth's centre, some 32,000 km above the ground (JPL).",
    },
  };

  /* what the card says: at most three short sentences, and the rest for "Chi tiết" */
  function facts(o, vi) {
    const S = SW(), jd = jdNow(), t = sentence(vi), c = o.kind !== "neo", top = [], more = [];
    const at = where(o, jd), el = S.orbitAt(o, jd), tabled = S.covered(o, jd), drawn = S.drawable(o, jd, at.r);
    const next = S.nextPerihelion(o, jd), qAt = S.orbitAt(o, next).q, q = nf(qAt, qAt < 10 ? 2 : 1), rough = tabled ? "" : t(" (ước tính)", " (estimate)");
    if (S.lost(o)) top.push(t("Đã vỡ hoặc mất dấu từ lâu, nên không vẽ trên bản đồ.", "Broke up or long lost, so it is not drawn on the map."));
    else if (PASS[o.pdes]) top.push(vi ? PASS[o.pdes].vi : PASS[o.pdes].en);
    const peri = next >= jd ? t("Cận nhật tới: " + day(next) + ", cách Mặt Trời " + q + " AU" + rough + ".", "Next perihelion: " + day(next) + ", " + q + " au from the Sun" + rough + ".")
      : t("Cận nhật: " + day(next) + ", " + q + " AU; không quay lại trong đời ta.", "Perihelion: " + day(next) + ", " + q + " au; not back in our lifetime.");
    (PASS[o.pdes] ? more : top).push(peri);
    if (el.e >= 1) more.push(t("Quỹ đạo hở (e = " + nf(el.e, 2) + "): qua một lần rồi đi mãi.", "Open orbit (e = " + nf(el.e, 2) + "): it passes once and leaves."));
    else if (S.periodYears(el) < 1000) more.push(t("Một vòng " + nf(S.periodYears(el), 1) + " năm.", "One lap takes " + nf(S.periodYears(el), 1) + " years."));
    if (!c) {
      if (o.D != null) top.push(t("Đường kính đo được " + km(o.D) + ".", "Measured diameter " + km(o.D) + "."));
      else if (o.H != null) { const [a, b] = sizeFromH(o.H); top.push(t("Cỡ ước tính " + km(a) + " – " + km(b) + " (từ độ sáng).", "Estimated size " + km(a) + " to " + km(b) + " (from brightness).")); }
    } else {
      const peaks = S.recorded(o), curve = S.curveAt(o, jd);
      const m = o.M1 != null && at.r < 6 && !S.lost(o) ? S.magnitude(o, at.r, at.d, jd, S.scatter(at.p, earth(jd))) : null;
      if (peaks.length) {
        // whole magnitudes: the sources differ by half of one and more
        const list = peaks.map((p) => t("khoảng cấp ", "about magnitude ") + nf(Math.round(p.peak), 0) + " (" + month(p) + ")").join(", ");
        top.push(t("Đỉnh sáng đã ghi nhận: " + list + ".", "Recorded peak brightness: " + list + "."));
      }
      if (m != null) {
        const eye = m < 5 ? t("; có thể thấy bằng mắt thường nếu trời tối", "; may be seen by eye under a dark sky") : "";
        const line = curve ? t("Lúc này khoảng cấp " + nf(m, 1) + " theo đường cong sáng của lần ghé đó" + eye + ".", "Now about magnitude " + nf(m, 1) + " on that visit's light curve" + eye + ".")
          : t("Độ sáng ước tính thô: cấp " + nf(m, 1) + eye + ".", "Rough brightness estimate: magnitude " + nf(m, 1) + eye + ".");
        (peaks.length ? more : top).push(line);
      }
      if (o.pdes === "2017 U1") more.push(t("Không thấy đầu hay đuôi, nhưng có một lực đẩy nhẹ ngoài hấp dẫn.", "No coma or tail was seen, yet something beside gravity pushed it."));
    }
    if (!drawn && !S.lost(o)) top.push(t("Đã đi quá xa nên không vẽ trên bản đồ.", "Too far gone to be drawn on the map."));
    else if (c && S.activity(o, at.r, jd) > 0.02) top.push(tabled ? t("Đầu và đuôi là hình vẽ; vị trí thì tính từ quỹ đạo.", "Coma and tails are a drawing; the place is computed.") : t("Đuôi là hình vẽ; vị trí chỉ gần đúng.", "The tails are a drawing; the place is only approximate."));
    else if (!tabled) top.push(t("Vị trí chỉ gần đúng (bỏ lực hút hành tinh).", "The place is only approximate (planets' pull left out)."));
    else if (c && at.r >= 6) top.push(t("Đang xa Mặt Trời: khối băng nguội, không đầu không đuôi.", "Far from the Sun: a cold lump of ice, no coma or tail."));
    if (tabled) more.push(t("Quỹ đạo: JPL Horizons (NASA/JPL), nhiều kỳ từ " + yearOf(o.table[0].epoch) + " đến " + yearOf(o.table[o.table.length - 1].epoch) + ".", "Orbit: JPL Horizons (NASA/JPL), many epochs from " + yearOf(o.table[0].epoch) + " to " + yearOf(o.table[o.table.length - 1].epoch) + "."));
    else more.push(t("Quỹ đạo: NASA/JPL Small-Body Database, kỳ " + day(o.epoch) + "; tính hai vật, càng xa ngày đó càng kém chính xác.", "Orbit: NASA/JPL Small-Body Database, epoch " + day(o.epoch) + "; two-body, less certain the further from that day."));
    return { short: top.slice(0, 3).join(" "), more: more.concat(top.slice(3)).join(" ") };
  }
  const yearOf = (jd) => new Date(SW().msOfJd(jd + 30)).getUTCFullYear();

  /* "Chi tiết" under the card's text, only for these objects */
  function detail(text) {
    let el = app.$("sys-card-sw");
    const after = app.$("sys-card-events");
    if (!el && after && text != null) {
      el = document.createElement("details");
      el.id = "sys-card-sw";
      el.className = "text-[12px] leading-snug text-muted";
      el.innerHTML = '<summary class="cursor-pointer text-gold select-none" style="min-height:44px;line-height:44px"></summary><p class="overflow-y-auto" style="max-height:min(18vh,180px);touch-action:pan-y"></p>';
      after.after(el);
    }
    if (!el) return;
    el.hidden = text == null;
    if (text == null) return;
    el.firstChild.textContent = en() ? "ℹ Details" : "ℹ Chi tiết";
    el.lastChild.textContent = text;
  }

  /* the card's number rows: kept up to date while it is open */
  function rows(o) {
    const S = SW(), jd = jdNow(), at = where(o, jd);
    const set = (name, label, value) => {
      const l = app.$("sys-card-l-" + name), v = app.$("sys-card-" + name);
      if (!l || !v) return;
      l.textContent = label; v.textContent = value;
      l.classList.remove("hidden"); v.classList.remove("hidden");
    };
    set("helio", en() ? "From the Sun" : "Cách Mặt Trời", nf(at.r, at.r < 10 ? 3 : 1) + " AU");
    set("earth", en() ? "From the Earth" : "Cách Trái Đất", at.d < 0.05 ? nf(at.d * AU_KM / LD_KM, 1) + (en() ? " lunar distances" : " lần tới Mặt Trăng") : nf(at.d, at.d < 10 ? 3 : 1) + " AU");
    set("light", en() ? "Light takes" : "Ánh sáng đi mất", app.lightTime(at.d * 499.004784));
    const el = S.orbitAt(o, jd);
    set("speed", en() ? "Speed" : "Vận tốc", nf(S.speedKms(el, at.r), 1) + " km/s");
    set("incl", en() ? "Tilt" : "Nghiêng", nf(el.i, 1) + "°");
  }

  function card(o) {
    shownId = o.id;
    const vi = facts(o, true), e = facts(o, false);
    app.showCard({ id: o.id, kind: o.kind === "neo" ? "asteroid" : "comet", vi: o.label, en: o.label, dist: 0,
      typeText: { vi: kindName(o, true), en: kindName(o, false) }, info: { vi: vi.short, en: e.short } });
    detail(en() ? e.more : vi.more);
    const d = app.$("sys-card-sw");
    if (d) d.open = false;
    rows(o);
  }

  function ensure() { return SW().load(); }
  /* open an object on the map by name or designation; false when unknown or the data is not there */
  function show(designation) {
    if (!app) return Promise.resolve(false);
    return ensure().then(() => {
      const o = SW().find(designation);
      if (!o) return false;
      app.openMap();
      app.setLayer(true);
      card(o);
      const jd = jdNow(), at = where(o, jd);
      if (SW().drawable(o, jd, at.r)) {
        const S = global.SkySolarSystem, scale = app.scale();
        if (scale === "inner" && at.r > 3) app.setScale("log");
        const world = (k) => S.mapEclToWorld(app.scale(), at.p[0] * k, at.p[1] * k, at.p[2] * k, [0, 0, 0], 0);
        const a = world(1), b = world(1 + 1 / Math.max(0.4, at.r)), unit = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        // beside the Sun line, so the tails lie across the screen
        const lon = Math.atan2(a[0], a[2]) / DEG + 72;
        if (at.r < 6) {   // near the Sun: close enough to see the tail, far enough to see where it is among the planets
          follow = { o, t0: 0 };
          app.fly(Math.max(6, Math.min(60, unit * (o.kind === "neo" ? 3 : 2.4))), 42, lon);
        } else {   // far out, a close view shows only black sky: keep the Sun in the middle and the whole way to it in sight
          follow = null;
          app.fly(Math.hypot(a[0], a[1], a[2]) * 2.7, 58, lon);
        }
      } else follow = null;
      return true;
    });
  }

  /* before each frame of the map: keep the followed object in the middle and the open card current */
  function frame(f, s) {
    f.show.comets = s.prefs.comets !== false && !f.deep && !(f.motion && f.motion.on);
    f.worldSel = s.uniSel && String(s.uniSel.id).indexOf("sw:") === 0 ? s.uniSel.id.slice(3) : "";
    if (follow && (f.worldSel !== follow.o.pdes || s.level !== "solar" || s.focusId !== "Sun" || s.embody)) follow = null;
    if (follow) {
      const p = SW().position(follow.o, jdNow()), w = global.SkySolarSystem.mapEclToWorld(f.scale, p[0], p[1], p[2], [0, 0, 0], 0);
      if (!follow.t0) follow.t0 = performance.now();
      const k = Math.min(1, (performance.now() - follow.t0) / 900), e = k * k * (3 - 2 * k);
      f.focusAt = [w[0] * e, w[1] * e, w[2] * e];
      follow.on = true;
    } else if (frame.held && !s.embody) f.focusAt = null;
    frame.held = !!follow;
    if (!f.worldSel && frame.detailed) detail(null);
    frame.detailed = !!f.worldSel;
    if (f.worldSel && performance.now() > nextCard) {
      nextCard = performance.now() + 1000;
      const o = SW().find(f.worldSel), c = app.$("sys-card");
      if (o && c && !c.classList.contains("hidden")) rows(o);
    }
  }

  /* names: the chosen one, and a few famous ones while they are near */
  const spot = {};
  function draw(ctx, tools) {
    const G = global.SkySmallWorldsGL, W = G && G.current, db = SW().db;
    if (!W || !W.on || !db) return;
    if (!db.famous) db.famous = db.list.filter((o) => o.famous);
    const chosen = tools.selected ? SW().find(tools.selected) : null;
    const list = chosen ? [chosen].concat(db.famous.filter((o) => o !== chosen)) : db.famous;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(7,9,15,0.85)";
    let n = 0;
    for (const o of list) {
      const me = o === chosen;
      W.screen(o, spot);
      if (!spot.vis || n >= (me ? 1 : 4) && !me) continue;
      if (!me) {
        if (!tools.labels) continue;
        // near: a comet inside 2.5 au of the Sun, a visitor inside 8; an asteroid only when it is close to the Earth
        if (o.kind === "neo") { const at = where(o, jdNow()); if (at.d > 0.12) continue; }
        else if (spot.rAU > (o.kind === "visitor" ? 8 : 2.5)) continue;
      }
      if (me && tools.ring) { ctx.save(); ctx.strokeStyle = "rgba(223,188,114,0.95)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(spot.x, spot.y, 8, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
      const active = W.active.some((a) => a.o === o && a.tail);
      const note = me && active ? (en() ? "tail: a drawing" : "đuôi: hình vẽ") : "";
      const w = Math.max(ctx.measureText(o.label).width, note ? ctx.measureText(note).width : 0), h = note ? 24 : 12;
      const c = [[spot.x + 11, spot.y - 6], [spot.x - 11 - w, spot.y - 6], [spot.x - w / 2, spot.y - h - 10], [spot.x - w / 2, spot.y + 11]];
      const j = tools.placeAt(c, w, h, spot.depth);
      if (j < 0) continue;
      tools.reserve(c[j][0], c[j][1], w, h);
      ctx.fillStyle = me ? "rgba(244,214,150,0.98)" : o.kind === "neo" ? "rgba(238,190,140,0.9)" : "rgba(184,214,255,0.9)";
      ctx.strokeText(o.label, c[j][0], c[j][1] + 10); ctx.fillText(o.label, c[j][0], c[j][1] + 10);
      if (note) { ctx.fillStyle = "rgba(200,196,188,0.85)"; ctx.strokeText(note, c[j][0], c[j][1] + 22); ctx.fillText(note, c[j][0], c[j][1] + 22); }
      n++;
    }
  }

  /* a tap on the map at canvas point (x, y); true when it opened something */
  function tap(x, y, reach) {
    const W = global.SkySmallWorldsGL && global.SkySmallWorldsGL.current;
    const hit = W && W.pick(x, y, reach || 18);
    if (!hit) return false;
    follow = null;
    card(hit.o);
    return true;
  }

  /* ---------------- search ---------------- */
  function searchList(q) {
    const S = SW(), db = S.db;
    if (!db || !q) return { bright: false, list: [] };
    if (S.asksComets(q)) {
      const jd = jdNow();
      return { bright: true, list: S.brightest(db.comets, jd, earth(jd), 6) };
    }
    return { bright: false, list: S.search(q, 6).map((o) => ({ o })) };
  }
  /* rows for the search drawer; asks for the file the first time and calls again when it is there */
  function searchHtml(q, again) {
    if (!app || !q || q.trim().length < 2) return "";
    if (!SW().db) {
      if (!comets) { comets = true; ensure().then((d) => { comets = false; if (d) again(); }); }
      return "";
    }
    const { bright, list } = searchList(q);
    if (!list.length) return "";
    const head = bright ? (en() ? "☄ Brightest comets this month (estimated)" : "☄ Sao chổi sáng nhất tháng này (ước tính)") : (en() ? "☄ Comets and near-Earth asteroids" : "☄ Sao chổi và tiểu hành tinh gần Trái Đất");
    return `<p class="px-1 pt-0.5 text-[12px] font-mono font-semibold text-[#A9CBFF]">${head}</p>` + list.map((x) => {
      const o = x.o;
      const sub = bright ? (en() ? "magnitude " : "cấp sáng ") + nf(x.m, 1) + " · " + nf(x.delta, 2) + " AU " + (en() ? "from the Earth" : "từ Trái Đất") : kindName(o, !en());
      return `<button type="button" data-sw="${app.esc(o.pdes)}" class="w-full min-h-[44px] p-3 rounded-xl bg-surface border border-[rgba(150,190,255,0.35)] hover:border-gold text-left flex items-center justify-between gap-2"><span class="min-w-0"><span class="block text-xs font-bold text-ivory truncate">${app.esc(o.label)}</span><span class="block text-[12px] text-muted truncate">${app.esc(sub)}</span></span><span class="shrink-0 text-[12px] font-mono text-jade">${en() ? "On the map" : "Xem trên bản đồ"}</span></button>`;
    }).join("");
  }
  function bind(list) {
    list.querySelectorAll("[data-sw]").forEach((b) => b.addEventListener("click", () => {
      app.closeSearch();
      show(b.dataset.sw);
    }));
  }

  global.SkySmallWorldsUI = { init: (deps) => { app = deps; }, ensure, show, frame, draw, tap, searchHtml, bind, facts, get following() { return follow ? follow.o.pdes : ""; } };
})(typeof window !== "undefined" ? window : globalThis);
