/* SkyExoView (SKY-238): what is seen of the exoplanets. The part of a card about a planet or its star, the lists
   (nearest, newest, most Earth-like), the small marks on host stars, the points of the universe map, and the system
   picture: the star with its planets, distances to scale, sizes enlarged, real periods, an artist's idea of each look.
   Data and words come from app/astronomy/exoplanets.js; names go on the page with textContent only.
   The app gives it: init({ lang(), open(obj), reduced(), back() }). */
(function (global) {
  "use strict";
  const doc = global.document;
  const X = () => global.SkyExo;
  let app = { lang: () => "vi", open() {}, reduced: () => false };
  const en = () => app.lang() === "en";
  const tr = (vi, e) => (en() ? e : vi);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; };
  const count = (n) => X().fmt(n, en(), 0);
  const letter = (p, host) => (p.name.startsWith(host.name + " ") ? p.name.slice(host.name.length + 1) : (/ ([a-z])$/.exec(p.name) || [0, p.name])[1]);
  const freshness = (s) => {
    const days = global.SkyLive ? global.SkyLive.age({ made: s.made }) : 0;
    return tr("Nguồn: NASA Exoplanet Archive · " + (days ? "cập nhật " + days + " ngày trước" : "cập nhật hôm nay"),
      "Source: NASA Exoplanet Archive · " + (days ? "updated " + days + " days ago" : "updated today"));
  };
  const openPlanet = (i) => { const s = X().store(); closeSystem(); closeLists(); app.open(X().planetObject(s, s.planets[i])); };

  /* ---------------- the detail card ---------------- */
  /* which host and planet a card object is about: {h, p} or null */
  function about(s, obj) {
    if (obj.exoGen != null) { const p = s.planets[obj.exoGen]; return p ? { h: s.hosts[p.h], p, made: true } : null; }
    if (obj.exoHost != null) return s.hosts[obj.exoHost] ? { h: s.hosts[obj.exoHost], p: null } : null;
    if (obj.type === "exoplanet") { const p = X().findPlanet(s, String(obj.id)); return p ? { h: s.hosts[p.h], p } : null; }
    if (obj.type !== "star" || obj.id === "Sun") return null;
    const h = X().hostOf(s, obj);
    return h ? { h, p: null } : null;
  }
  const HIDE = ["det-phys-card", "det-planet-card", "det-sat-card", "det-weather-card", "det-cat-card"];
  let shown = null;   // the object the sheet shows now
  function detail(obj) {
    const old = doc.getElementById("det-exo-card");
    if (old) old.remove();
    shown = obj;
    // the app's orbit view knows only the hand-written worlds; a planet from the file has its own system picture
    // nor is there anything to say about watching it tonight
    const orbit = doc.getElementById("det-btn-orbit"), best = doc.getElementById("det-lbl-best");
    [orbit, best && best.parentElement].forEach((n) => { if (n) n.classList.toggle("hidden", !!obj && obj.exoGen != null); });
    if (!obj || !X() || !(obj.type === "star" || obj.type === "exoplanet")) return;
    const s = X().store();
    if (!s) { X().load().then((x) => { if (x && shown === obj) detail(obj); }); return; }
    const a = about(s, obj), anchor = doc.getElementById("det-phys-card");
    if (!a || !anchor) return;
    const { h, p } = a;
    const card = el("div", "exo-card");
    card.id = "det-exo-card";
    if (a.made) {
      HIDE.forEach((id) => { const n = doc.getElementById(id); if (n) n.classList.add("hidden"); });
      const set = (id, v) => { const n = doc.getElementById(id); if (n) n.textContent = v; };
      set("det-badge", tr("NGOẠI HÀNH TINH", "EXOPLANET"));
      set("det-sub", tr("Quay quanh ", "Orbits ") + h.name);
      set("det-type-pill", X().kindText(p, en()));
      set("det-discovery", p.year + " · " + X().methodText(p.method, en()));
      set("det-mag", "—");
      card.appendChild(el("p", "exo-h", tr("Hành tinh này", "This planet")));
      const list = el("dl", "exo-rows");
      X().rows(s, p, en()).forEach(([k, v]) => { list.appendChild(el("dt", "", k)); list.appendChild(el("dd", "", v)); });
      card.appendChild(list);
      card.appendChild(el("p", "exo-note", X().eyeText(h, en())));
      const temp = X().temperateText(p, en());
      if (temp) card.appendChild(el("p", "exo-temperate", temp));
      if (p.flags & X().F.CONTROVERSIAL) card.appendChild(el("p", "exo-note", tr("Sự tồn tại của hành tinh này còn đang được tranh luận.", "Whether this planet exists is still debated.")));
      if (p.teq) card.appendChild(el("p", "exo-note", tr("Nhiệt độ cân bằng tính từ ánh sáng nhận được; chưa phải nhiệt độ bề mặt đo được.", "Equilibrium temperature follows from the light received; it is not a measured surface temperature.")));
    }
    card.appendChild(el("p", "exo-h", tr("Sao chủ", "Host star")));
    card.appendChild(el("p", "exo-star", X().starText(h, en())));
    const others = h.planets.filter((i) => !p || i !== p.i);
    card.appendChild(el("p", "exo-h", p ? (others.length ? tr("Các hành tinh cùng sao", "Its sisters") : tr("Chưa biết hành tinh nào khác ở sao này", "No other planet is known here"))
      : tr(count(others.length) + " hành tinh đã xác nhận", count(others.length) + " confirmed planets")));
    const chips = el("div", "exo-chips");
    others.forEach((i) => chips.appendChild(btn("exo-chip", s.planets[i].name, () => openPlanet(i))));
    card.appendChild(chips);
    card.appendChild(btn("exo-go", tr("🪐 Xem hệ hành tinh", "🪐 See the planetary system"), () => openSystem(h.i, p ? p.i : -1)));
    card.appendChild(el("p", "exo-src", freshness(s)));
    anchor.parentNode.insertBefore(card, anchor);
  }

  /* ---------------- search ---------------- */
  /* registry entries for the planets a query names. `known(id)` finds an entry the app already has: a hand-written
     card wins over a generated one */
  function hits(q, known, synth, hand) {
    const s = X() && X().store();
    if (!s) return [];
    const byKey = new Map((hand || []).map((c) => [X().key(c.id), c.id]));
    const out = [];
    for (const { i, tier } of X().search(s, q, 40)) {
      const p = s.planets[i], own = byKey.get(X().key(p.name));
      let e = own ? known(own) : synth.get(X().idOf(p.name));
      if (!e) {
        const o = X().planetObject(s, p), h = s.hosts[p.h];
        e = { id: o.id, kind: "exoplanet", type: "exoplanet", vi: p.name, en: p.name, ra: o.ra, dec: o.dec, distLy: o.distLy, mag: null, ref: o, aliases: [], desig: [],
          src: ["exo"], fame: 30, modes: { sky: true }, route: "sky", resolved: true, hip: h.hip || undefined };
        synth.set(e.id, e);
      }
      out.push({ e, tier, score: 0 });
    }
    return out;
  }
  /* above the results: the way to the lists, for the exoplanet category and for the words that mean it */
  function banner(q, cat) {
    if (!(cat === "exoplanet" || /exoplanet|ngoai hanh tinh|sao co hanh tinh|planet host/.test(q || "")) || !X()) return "";
    const s = X().store();
    if (!s) { X().load().then((x) => { if (x && app.rerender) app.rerender(); }); return ""; }   // without the file there are no lists to open
    const line = tr(count(s.planets.length) + " hành tinh đã xác nhận, quanh " + count(s.hosts.length) + " ngôi sao", count(s.planets.length) + " confirmed planets around " + count(s.hosts.length) + " stars");
    return `<button type="button" data-exo-lists="1" class="exo-banner"><span>🪐 ${line}</span><span>${tr("Danh sách ›", "Lists ›")}</span></button>`;
  }
  function bind(list) { const b = list.querySelector("[data-exo-lists]"); if (b) b.addEventListener("click", () => openLists()); }

  /* ---------------- the lists ---------------- */
  const MARKS_KEY = "sky_exo_marks";
  let marks = false;
  try { marks = global.localStorage.getItem(MARKS_KEY) === "1"; } catch (e) { /* private mode */ }
  function setMarks(on) { marks = !!on; try { global.localStorage.setItem(MARKS_KEY, marks ? "1" : "0"); } catch (e) { /* kept for this visit */ } }
  let listsEl = null;
  function closeLists() { if (listsEl) { listsEl.remove(); listsEl = null; return true; } return false; }
  function openLists(tab) {
    X().load().then((s) => {
      if (!s) return;
      closeLists();
      listsEl = el("div", "exo-over exo-lists");
      listsEl.id = "exo-lists";
      listsEl.setAttribute("role", "dialog");
      listsEl.setAttribute("aria-label", tr("Danh sách ngoại hành tinh", "Exoplanet lists"));
      const head = el("div", "exo-head"), title = el("div");
      title.appendChild(el("h2", "exo-title", tr("Ngoại hành tinh", "Exoplanets")));
      title.appendChild(el("p", "exo-sub", tr(count(s.planets.length) + " hành tinh đã xác nhận · " + count(s.hosts.length) + " ngôi sao", count(s.planets.length) + " confirmed planets · " + count(s.hosts.length) + " stars")));
      head.appendChild(title);
      const x = btn("exo-x", "✕", closeLists);
      x.setAttribute("aria-label", tr("Đóng", "Close"));
      head.appendChild(x);
      const tabs = el("div", "exo-tabs"), body = el("div", "exo-body");
      const L = X().lists(s, 40);
      const TABS = [["nearest", "Gần nhất", "Nearest"], ["newest", "Mới nhất", "Newest"], ["earthlike", "Giống Trái Đất", "Earth-like"]];
      const show = (id) => {
        tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === id)));
        body.textContent = "";
        if (id === "earthlike") body.appendChild(el("p", "exo-note", tr("Giống Trái Đất chỉ về kích thước và lượng ánh sáng nhận được (bán kính đã đo). Không ai biết bề mặt chúng ra sao.",
          "Earth-like only in size and in light received (measured radii). Nobody knows what their surfaces are like.")));
        L[id].forEach((p) => {
          const h = s.hosts[p.h], row = btn("exo-row", null, () => openPlanet(p.i));
          row.appendChild(el("b", "", p.name));
          row.appendChild(el("span", "", [X().distText(h, en()), id === "newest" ? String(p.year) : null, X().kindText(p, en())].filter(Boolean).join(" · ")));
          body.appendChild(row);
        });
        body.scrollTop = 0;
      };
      TABS.forEach(([id, vi, e]) => { const b = btn("exo-tab", tr(vi, e), () => show(id)); b.dataset.tab = id; tabs.appendChild(b); });
      const sw = btn("exo-tab exo-marks", null, () => { setMarks(!marks); paint(); });
      const paint = () => { sw.setAttribute("aria-pressed", String(marks)); sw.textContent = (marks ? "◉ " : "○ ") + tr("Đánh dấu sao chủ trên bầu trời", "Mark host stars in the sky"); };
      paint();
      listsEl.append(head, tabs, sw, body, el("p", "exo-src", freshness(s)));
      doc.body.appendChild(listsEl);
      show(tab || "nearest");
    });
  }

  /* ---------------- marks in the sky: only while switched on ---------------- */
  function skyMarks(ctx, project, fov, out) {
    if (!marks || !X()) return;
    const s = X().store();
    if (!s) { X().load(); return; }
    const limit = fov > 60 ? 6.5 : fov > 25 ? 9 : fov > 8 ? 12 : 99;
    ctx.save();
    ctx.strokeStyle = "rgba(122,214,205,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    let n = 0;
    for (const h of s.hosts) {
      if (h.vmag == null || h.vmag > limit) continue;
      const p = project(h.ra, h.dec);
      if (!p) continue;
      ctx.moveTo(p.x + 5.5, p.y);
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      if (out) out.push({ obj: h.card || (h.card = X().hostObject(s, h)), x: p.x, y: p.y, r: 16 });
      if (++n >= 600) break;
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------- the universe map ---------------- */
  const uniHosts = {};   // level -> host index of each point
  /* the points of one level, in that level's own frame (light years): the systems at their true places */
  function uniPoints(level) {
    if (level !== "neigh" && level !== "galaxy") return null;
    const CM = global.SkyCosmicMap, s = X() && X().store(), E = global.SkyWebGLEngine;
    if (!CM) return null;
    if (!s) { if (X()) X().load().then((x) => { if (x && E.uniInvalidate) E.uniInvalidate(["neigh", "galaxy"]); }); return null; }
    const max = level === "neigh" ? 22 : Infinity;
    const list = s.hosts.filter((h) => h.pc > 0 && X().distLy(h) <= max);
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), v = [0, 0, 0];
    list.forEach((h, k) => {
      CM.raDecToGalVec(h.ra, h.dec, v);
      const ly = X().distLy(h);
      let at = [v[0] * ly, v[1] * ly, v[2] * ly];
      if (level === "galaxy") at = CM.helioToGalacto(at);
      pos.set(at, k * 3);
      col.set([0.36, 0.86, 0.8], k * 3);
      size[k] = level === "neigh" ? 11 : 2.6;
    });
    uniHosts[level] = list.map((h) => h.i);
    return { n, pos, col, size };
  }
  /* a tap on such a point, as an item of the map's own card */
  function uniTap(x, y, level) {
    const E = global.SkyWebGLEngine, s = X() && X().store();
    if (!s || !E || !E.uniExtraPick || !uniHosts[level]) return null;
    const k = E.uniExtraPick(x, y, level === "neigh" ? 18 : 10);
    return uniHost(k >= 0 ? s.hosts[uniHosts[level][k]] : null);
  }
  function uniHost(h) {
    if (!h) return null;
    const line = (e) => (e ? h.planets.length + " confirmed planets. " : h.planets.length + " hành tinh đã xác nhận. ") + X().starText(h, e);
    return { id: "XH:" + X().idOf(h.name), kind: "star", vi: h.name, en: h.name, ra: h.ra, dec: h.dec, dist: X().distLy(h), exoHost: h.i, info: { vi: line(false), en: line(true) } };
  }
  /* the map's card gets the way into the system, when its star has planets */
  function uniCard(it) {
    let b = doc.getElementById("sys-card-exo");
    const card = doc.getElementById("sys-card");
    const s = X() && X().store();
    const h = s && it && it.kind === "star" ? (it.exoHost != null ? s.hosts[it.exoHost] : it.id === "Sun" ? null : X().hostOf(s, it)) : null;
    if (!h) { if (b) b.remove(); return; }
    const fly = doc.getElementById("sys-card-fly");
    if (!b && card && fly) {
      b = btn("px-2 py-1 rounded-lg bg-jade/15 border border-jade/60 text-jade font-bold text-[12px]", "");
      b.id = "sys-card-exo";
      fly.parentNode.insertBefore(b, fly.nextSibling);
    }
    if (!b) return;
    b.textContent = tr("🪐 Xem hệ hành tinh (" + h.planets.length + ")", "🪐 Planetary system (" + h.planets.length + ")");
    b.onclick = () => openSystem(h.i, -1);
  }

  /* ---------------- the system picture ---------------- */
  const LOOKS = ["lava", "rock", "water", "ice", "veiled", "neptune", "giant", "hotjupiter"];
  const AIR = { water: [0.36, 0.6, 1.0], veiled: [0.55, 0.8, 0.9], neptune: [0.36, 0.62, 1.0], giant: [0.85, 0.7, 0.55], hotjupiter: [1.0, 0.45, 0.22], lava: [1.0, 0.35, 0.12] };
  const VERT = "varying vec3 vObj; varying vec3 vN; varying vec3 vW; void main(){ vObj = normalize(position); vN = normalize(mat3(modelMatrix) * normal);" +
    " vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  /* noise with as many octaves as the size on screen needs (uOct): a small dot does not pay for fine detail */
  const FBM = `
    uniform int uOct;
    float xFbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 7; i++) {
        if (i >= uOct) break;
        v += a * oNoise(p);
        p = p * 2.03 + vec3(0.71, -0.43, 0.53);
        a *= 0.5;
      }
      return v + a * 0.5;
    }`;
  /* a world's surface is painted once into two pictures, then only lit each frame: rich detail at little cost.
     uPass 0: colour, and the height of solid ground. uPass 1: its own glow (halved), and cloud */
  const paintShader = (OS) => ({
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform float uSeed, uType, uPass; varying vec2 vUv;
      ${OS.NOISE}
      ${FBM}
      vec3 warp(vec3 q, float k) { return q + k * (vec3(xFbm(q + 3.1), xFbm(q + 7.7), xFbm(q + 13.4)) - 0.5); }
      float cloudAt(vec3 p) {
        vec3 q = vec3(p.x, p.y * 1.9, p.z) * 2.1 + uSeed * 1.3;
        vec3 w = warp(q + vec3(0.0), 1.9);
        float big = smoothstep(0.47, 0.74, xFbm(w * 1.15));              // weather systems
        float fine = xFbm(warp(w * 4.3, 0.9));                           // their torn, thin edges
        return clamp(big * smoothstep(0.30, 0.68, fine) * 1.35 + smoothstep(0.60, 0.80, fine) * 0.22, 0.0, 1.0);
      }
      float relief(vec3 q) { return xFbm(q * 1.6) + 0.35 * xFbm(q * 6.0); }
      void main() {
        float phi = vUv.x * 6.2831853, th = (1.0 - vUv.y) * 3.14159265;       // as three.js wraps a picture round a ball
        vec3 p = vec3(-cos(phi) * sin(th), cos(th), sin(phi) * sin(th));
        vec3 q = p * 2.3 + vec3(uSeed, uSeed * 1.7, uSeed * 0.6);
        vec3 alb = vec3(0.5), emit = vec3(0.0);
        float gloss = 0.0, cloud = 0.0, rough = 0.5;
        if (uType < 1.5 || (uType > 2.5 && uType < 3.5)) rough = relief(q) / 1.4;   // solid ground: its height
        float n = xFbm(q * 1.4), m = xFbm(q * 6.0);
        if (uType < 0.5) {          // lava: dark basalt crust, a net of glowing cracks, seas of melt
          vec3 w = warp(q * 1.3, 0.8);
          alb = mix(vec3(0.045, 0.032, 0.03), vec3(0.17, 0.11, 0.085), m);
          float net = pow(1.0 - abs(xFbm(w * 2.1) * 2.0 - 1.0), 9.0) + 0.6 * pow(1.0 - abs(xFbm(w * 6.5) * 2.0 - 1.0), 12.0);
          float sea = smoothstep(0.54, 0.66, xFbm(w * 0.9 + 4.0));
          float skin = smoothstep(0.3, 0.75, xFbm(warp(q * 5.0, 1.5)));
          emit = mix(vec3(0.85, 0.13, 0.01), vec3(1.0, 0.56, 0.12), skin) * sea * (0.35 + 0.75 * skin);
          emit += vec3(1.0, 0.34, 0.04) * net * (1.0 - sea) * 0.95;
        } else if (uType < 1.5) {   // bare rock: old lava plains and craters
          alb = mix(vec3(0.17, 0.135, 0.115), vec3(0.50, 0.42, 0.34), smoothstep(0.36, 0.66, n)) * (0.7 + 0.6 * m);
          alb *= 1.0 + 1.2 * (craterLayer(p, 4.0) + 0.8 * craterLayer(p, 9.0) + 0.5 * craterLayer(p, 21.0));
        } else if (uType < 2.5) {   // temperate, imagined: deep water, muted land, ice caps, layered cloud with its shadow
          vec3 w = warp(q * 1.05, 1.2);
          float height = xFbm(w * 1.25) + 0.18 * (xFbm(w * 5.0) - 0.5);
          float land = smoothstep(0.515, 0.53, height);
          vec3 sea = mix(vec3(0.018, 0.085, 0.20), vec3(0.06, 0.29, 0.38), smoothstep(0.42, 0.525, height));
          vec3 ground = mix(vec3(0.115, 0.135, 0.095), vec3(0.30, 0.26, 0.19), smoothstep(0.35, 0.68, xFbm(w * 2.6 + 9.0)));
          ground = mix(ground, vec3(0.20, 0.195, 0.19), smoothstep(0.56, 0.66, height));
          ground = mix(ground, vec3(0.42, 0.38, 0.31), smoothstep(0.62, 0.72, xFbm(w * 4.0 + 2.0))) * (0.75 + 0.5 * m);
          alb = mix(sea, ground, land);
          alb = mix(alb, vec3(0.62, 0.68, 0.74), smoothstep(0.87, 0.95, abs(p.y) + 0.22 * (m - 0.5)));
          gloss = (1.0 - land);
          cloud = cloudAt(p);
        } else if (uType < 3.5) {   // ice: pale crust, long dark fractures
          alb = mix(vec3(0.42, 0.52, 0.62), vec3(0.85, 0.89, 0.93), smoothstep(0.34, 0.68, n));
          float crack = pow(1.0 - abs(xFbm(warp(q * 1.7, 0.7)) * 2.0 - 1.0), 14.0);
          alb = mix(alb, vec3(0.34, 0.24, 0.19), crack * 0.75);
          alb *= 0.85 + 0.3 * m;
        } else {
          vec3 w = warp(vec3(q.x, q.y * 3.2, q.z), 1.3);
          float lat = p.y + (xFbm(w * 1.2) - 0.5) * (uType > 5.5 ? 0.20 : 0.10);
          float fine = xFbm(vec3(w.x * 1.5, w.y * 4.0, w.z * 1.5));
          if (uType < 4.5) {          // a deep hazy envelope
            float band = 0.5 + 0.5 * sin(lat * 9.0 + uSeed);
            alb = mix(vec3(0.20, 0.36, 0.42), vec3(0.64, 0.68, 0.62), clamp(band * 0.55 + (fine - 0.5) * 1.3 + 0.2, 0.0, 1.0));
          } else if (uType < 5.5) {   // Neptune-like
            float band = 0.5 + 0.5 * sin(lat * 11.0 + uSeed);
            alb = mix(vec3(0.025, 0.09, 0.30), vec3(0.13, 0.34, 0.66), clamp(band * 0.55 + (fine - 0.5) * 0.9 + 0.2, 0.0, 1.0));
            alb = mix(alb, vec3(0.78, 0.86, 0.95), smoothstep(0.62, 0.78, xFbm(vec3(w.x, w.y * 3.0, w.z) * 2.2)) * smoothstep(0.2, 0.9, band));
          } else if (uType < 6.5) {   // banded giant with its storms
            float a = sin(lat * 15.0 + uSeed) * 0.55 + sin(lat * 31.0 + uSeed * 3.0 + fine * 5.0) * 0.3 + (fine - 0.5) * 1.1;
            alb = mix(vec3(0.27, 0.13, 0.075), vec3(0.66, 0.47, 0.30), smoothstep(-0.75, 0.05, a));
            alb = mix(alb, vec3(0.90, 0.84, 0.72), smoothstep(0.0, 0.75, a));
            alb = mix(alb, vec3(0.50, 0.56, 0.62), smoothstep(0.62, 0.95, abs(p.y)));
            vec3 eye = normalize(vec3(cos(uSeed), -0.33, sin(uSeed)));
            vec3 d = p - eye;
            float r = length(vec3(d.x, d.y * 2.3, d.z)) + (fine - 0.5) * 0.08;
            float spot = 1.0 - smoothstep(0.16, 0.26, r);
            alb = mix(alb, mix(vec3(0.55, 0.19, 0.09), vec3(0.86, 0.58, 0.40), 0.5 + 0.5 * sin(r * 70.0 + fine * 9.0)), spot);
          } else {                    // hot Jupiter: dark, wind-torn, the day side glowing, hottest east of noon
            float band = sin(lat * 8.0 + uSeed + fine * 6.0) * 0.6 + (xFbm(w * 3.0) - 0.5) * 1.6;
            alb = mix(vec3(0.025, 0.018, 0.05), vec3(0.22, 0.09, 0.09), smoothstep(-0.8, 0.9, band));
            emit = vec3(0.25 + 1.2 * smoothstep(-0.5, 0.9, band), 0.4 + 1.4 * fine, 0.0);   // how strongly it can glow, for the day side
          }
        }
        gl_FragColor = uPass < 0.5 ? vec4(alb, uType > 1.5 && uType < 2.5 ? gloss : rough) : vec4(emit * 0.5, cloud);
      }`,
  });
  const planetShader = (OS) => ({
    vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);" +
      " vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `
      uniform sampler2D uAlb, uGlow; uniform vec2 uTexel; uniform float uTime, uType, uFill, uSide; uniform vec3 uStar, uLeft;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      ${OS.LIGHT}
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        // seen whole, the light is brought round to the side so that every world shows its day and its night
        vec3 L = normalize(normalize(-vW) + uSide * (V * 0.55 + uLeft));
        vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4)), north = cross(N, east);
        vec4 a = texture2D(uAlb, vUv), g = texture2D(uGlow, vUv);
        vec3 alb = a.rgb, emit = g.rgb * 2.0, Nb = N;
        float gloss = 0.0;
        if (uType < 1.5 || (uType > 2.5 && uType < 3.5)) {   // solid ground stands out near the terminator
          float dx = texture2D(uAlb, vUv + vec2(uTexel.x, 0.0)).a - a.a, dy = texture2D(uAlb, vUv + vec2(0.0, uTexel.y)).a - a.a;
          Nb = normalize(N - (east * dx + north * dy) * 9.0);
        }
        if (uType < 0.5) emit *= 0.55 + 0.45 * smoothstep(-0.2, 0.9, dot(N, L));
        else if (uType > 6.5) {   // the day side glows, hottest east of noon
          float hot = max(dot(N, normalize(L + 0.45 * cross(vec3(0.0, 1.0, 0.0), L))), 0.0);
          emit = mix(vec3(0.55, 0.07, 0.015), vec3(1.0, 0.55, 0.16), pow(hot, 3.0)) * pow(hot, 1.5) * g.r * 2.0 + vec3(0.07, 0.008, 0.012) * g.g * 2.0;
        }
        if (uType > 1.5 && uType < 2.5) {   // clouds drift over the ground and throw their shadows on it
          vec2 cu = vUv + vec2(uTime * 0.0012, 0.0);
          float c = texture2D(uGlow, cu).a, shade = texture2D(uGlow, cu + vec2(dot(L, east), dot(L, north) * 2.0) * 0.005).a;
          alb *= 1.0 - 0.55 * shade * (1.0 - c);
          alb = mix(alb, vec3(0.86, 0.87, 0.89), c * 0.92);
          gloss = a.a * (1.0 - c);
          emit = vec3(0.0);
        }
        float ndl = dot(Nb, L), soft = smoothstep(-0.12, 0.22, dot(N, L));
        float day = soft * max(ndl * 0.9 + 0.1, 0.0);
        vec3 star = toLin(mix(uStar, vec3(1.0), 0.66));   // the eye adapts: tinted, not dyed
        vec3 col = toLin(alb) * star * (day * (2.5 + 1.6 * uSide) + uFill);
        col += star * gloss * pow(max(dot(N, normalize(L + V)), 0.0), 90.0) * 0.55 * soft;
        // a low star reddens the light along the terminator
        col *= mix(vec3(1.0), vec3(1.25, 0.82, 0.62), (1.0 - smoothstep(0.0, 0.4, ndl)) * step(1.5, uType));
        col += toLin(emit);
        gl_FragColor = vec4(toSrgb(filmic(col)), 1.0);
      }`,
  });

  /* the thin shell of air: bright at the limb, on the lit side only */
  const airShader = {
    vertexShader: VERT,
    fragmentShader: `uniform vec3 uAir, uStar, uLeft; uniform float uSide, uGain; varying vec3 vN; varying vec3 vW; varying vec3 vObj; uniform vec3 uCentre; uniform float uR;
      void main() {
        vec3 V = normalize(cameraPosition - vW), L = normalize(normalize(-uCentre) + uSide * (V * 0.55 + uLeft));
        // how close the line of sight passes to the planet's centre: 1 at the ground, uR at the top of the air
        float near = length(cross(uCentre - cameraPosition, -V)) / uR;
        float a = near < 1.0 ? pow(near, 14.0) * 0.8 : pow(clamp(1.0 - (near - 1.0) / 0.045, 0.0, 1.0), 2.0) * 0.8;
        vec3 n = normalize(vW - uCentre);
        float lit = smoothstep(-0.2, 0.55, dot(n, L));
        gl_FragColor = vec4(mix(uAir, uAir * uStar, 0.25) * a * lit * uGain, 1.0);
      }`,
  };
  const starShader = (OS) => ({
    vertexShader: VERT,
    fragmentShader: `uniform float uTime, uCool; uniform vec3 uStar; varying vec3 vObj; varying vec3 vN; varying vec3 vW;
      ${OS.NOISE}
      ${FBM}
      void main() {
        float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0);
        vec3 p = normalize(vObj);
        vec3 w = p * 7.0 + (vec3(xFbm(p * 5.0 + uTime * 0.05), xFbm(p * 5.0 + 3.0 - uTime * 0.04), xFbm(p * 5.0 + 9.0)) - 0.5) * 2.4;
        float cells = xFbm(w * 2.6 + vec3(0.0, uTime * 0.07, 0.0));
        float grain = oNoise(p * 70.0 + vec3(uTime * 0.25)) - 0.5;
        float spot = smoothstep(0.64, 0.74, xFbm(p * 2.4 + 17.0)) * uCool;
        // limb darkening, and the limb redder than the middle
        float dark = 0.34 + 0.66 * pow(mu, 0.55);
        vec3 tone = mix(uStar * mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.72, 0.55), uCool), uStar, pow(mu, 0.5)) * (1.14 - 0.14 * uCool);
        vec3 col = tone * dark * (1.05 + (cells - 0.5) * (0.45 + 0.55 * uCool) + 0.08 * grain) * (1.0 - 0.55 * spot);
        col += vec3(1.0, 0.93, 0.82) * pow(mu, 2.5) * smoothstep(0.42, 0.75, cells) * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  /* corona and glow: a flat sheet turned to the eye, its size in star radii */
  const coronaShader = (OS) => ({
    vertexShader: "uniform float uSize; varying vec2 vUv; void main(){ vUv = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);" +
      " c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }",
    fragmentShader: `uniform float uTime, uReach, uSize, uR; uniform vec3 uStar; varying vec2 vUv;
      ${OS.NOISE}
      void main() {
        float d = length(vUv) * uSize / uR;                 // in star radii
        if (d < 0.96) discard;
        float ang = atan(vUv.y, vUv.x);
        vec3 ray = vec3(cos(ang), sin(ang), 0.0);
        float streak = oFbm(ray * 3.5 + vec3(0.0, 0.0, uTime * 0.04 - d * 0.35)) + 0.5 * oFbm(ray * 11.0 + vec3(uTime * 0.03));
        float x = max(d - 1.0, 0.0);
        float inner = exp(-x * 5.5) * 0.85;
        float crown = exp(-x * 1.5 / uReach) * 0.34 * (0.25 + 1.3 * streak * streak);
        float wide = 0.11 / (1.0 + x * x * 0.55 / uReach);
        float edge = 1.0 - smoothstep(0.55, 1.0, length(vUv));
        vec3 col = mix(uStar, vec3(1.0, 0.96, 0.9), inner * 0.7) * (inner + crown + wide) * edge;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  /* an orbit: thin, brighter just behind its planet, and never drawn across a world seen close */
  const orbitShader = {
    vertexShader: "attribute float aAng; varying float vAng; void main(){ vAng = aAng; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uHead, uBase, uTrail, uHoleR; uniform vec2 uHole; uniform vec3 uColor; varying float vAng;
      void main() {
        float back = mod(uHead - vAng, 6.2831853);
        float a = uBase + uTrail * exp(-back * 1.7);
        if (uHoleR > 0.0) a *= smoothstep(uHoleR * 1.25, uHoleR * 2.1, length(gl_FragCoord.xy - uHole));
        gl_FragColor = vec4(uColor, a);
      }`,
  };
  function orbitLine(THREE, pl) {
    const N = 512, pts = new Float32Array(N * 3), ang = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const M = (i / N) * Math.PI * 2, at = X().orbitPoint(pl.a, pl.e, pl.turn, M);
      pts[i * 3] = at[0]; pts[i * 3 + 2] = -at[1]; ang[i] = M;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    g.setAttribute("aAng", new THREE.BufferAttribute(ang, 1));
    const m = new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false,
      uniforms: { uHead: { value: 0 }, uBase: { value: 0.2 }, uTrail: { value: 0.5 }, uHoleR: { value: 0 }, uHole: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(0.66, 0.74, 0.9) } } }, orbitShader));
    const line = new THREE.LineLoop(g, m);
    line.frustumCulled = false;
    return line;
  }

  /* the sky behind: the app's Milky Way picture, dimmed, turned so that one looks past the star as from the Earth */
  const milkyShader = {
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D uMap; uniform float uOn; uniform mat3 uTurn; varying vec3 vDir;
      void main() {
        vec3 d = normalize(uTurn * normalize(vDir));        // equatorial: x to RA 0, y to the pole, z to RA 6h
        float u = fract(0.5 - atan(d.z, d.x) / 6.2831853), v = 0.5 + asin(clamp(d.y, -0.999, 0.999)) / 3.14159265;
        vec3 t = pow(texture2D(uMap, vec2(u, v)).rgb, vec3(1.45)) * 0.5;
        gl_FragColor = vec4(vec3(0.010, 0.014, 0.028) + t * uOn, 1.0);
      }`,
  };
  const starsShader = {
    vertexShader: "attribute float aSize; attribute vec3 aCol; varying vec3 vCol; uniform float uDpr; void main(){ vCol = aCol; gl_PointSize = aSize * uDpr;" +
      " gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vCol; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vCol * (1.0 - smoothstep(0.3, 1.0, d)), 1.0); }",
  };
  function backdrop(THREE, scene, host, look, dpr) {
    // where the star is in the sky: the default view looks that way
    const ra = host.ra * Math.PI / 180, dec = host.dec * Math.PI / 180;
    const f = new THREE.Vector3(Math.cos(dec) * Math.cos(ra), Math.sin(dec), Math.cos(dec) * Math.sin(ra));
    const north = new THREE.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize();
    const from = new THREE.Matrix4().lookAt(new THREE.Vector3(), look, new THREE.Vector3(0, 1, 0));
    const to = new THREE.Matrix4().lookAt(new THREE.Vector3(), f, north);
    const turn = new THREE.Matrix3().setFromMatrix4(to.multiply(from.transpose()));
    const mat = new THREE.ShaderMaterial(Object.assign({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uMap: { value: null }, uOn: { value: 0 }, uTurn: { value: turn } } }, milkyShader));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
    dome.renderOrder = -2;
    new THREE.TextureLoader().load("./assets/nasa_milkyway_2k.webp", (tex) => {
      tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;   // smaller copies would draw a dotted seam where the sphere closes
      mat.uniforms.uMap.value = tex; mat.uniforms.uOn.value = 1; }, undefined, () => {});
    const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), bright = Math.pow(rnd(), 5), warm = rnd();
      pos.set([r * Math.cos(a), z, r * Math.sin(a)], i * 3);
      const k = 0.22 + 0.75 * bright;
      col.set([k * (0.82 + 0.18 * warm), k * 0.9, k * (1.05 - 0.25 * warm)], i * 3);
      size[i] = 1 + 2.4 * bright;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    const stars = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uDpr: { value: dpr } } }, starsShader)));
    stars.renderOrder = -1;
    dome.frustumCulled = stars.frustumCulled = false;
    scene.add(dome, stars);
    return [dome, stars];
  }

  let sys = null;
  function closeSystem() {
    if (!sys) return false;
    const v = sys;
    sys = null;
    global.cancelAnimationFrame(v.raf);
    global.removeEventListener("resize", v.resize);
    doc.removeEventListener("keydown", v.key, true);
    if (v.renderer) {
      v.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { const m = o.material.uniforms && o.material.uniforms.uMap; if (m && m.value) m.value.dispose(); o.material.dispose(); }
      });
      (v.targets || []).forEach((t) => t.dispose());
      v.renderer.dispose();
      v.renderer.forceContextLoss();   // phones allow few WebGL contexts
    }
    v.root.remove();
    if (app.closed) app.closed();   // the sky behind rested meanwhile
    return true;
  }

  /* a number for the small table: "1,12×", "≈1,02×" (computed), "< 2×" (a limit) */
  function short(p, key, value, unit, calc) {
    const l = p.lim[key], f = (x) => X().fmt(x, en(), x >= 100 ? 0 : x >= 10 ? 1 : 2);
    if (l) return (l.up ? "< " : "> ") + f(l.v) + unit;
    return value ? (calc ? "≈" : "") + f(value) + unit : "—";
  }

  function openSystem(hostIndex, planetIndex) {
    const s = X().store();
    if (!s || !s.hosts[hostIndex]) return;
    closeSystem();
    const M = X().system(s, hostIndex), h = M.host;
    const root = el("div", "exo-over exo-sys");
    root.id = "exo-sys";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", tr("Hệ hành tinh của ", "Planetary system of ") + h.name);
    const stage = el("div", "exo-stage"), tags = el("div", "exo-tags");
    const head = el("div", "exo-head"), title = el("div");
    const other = X().otherName(s, h);
    title.appendChild(el("h2", "exo-title", h.name + (other ? " · " + other : "")));
    title.appendChild(el("p", "exo-sub", tr(h.planets.length + " hành tinh đã xác nhận · ", h.planets.length + " confirmed planets · ") + X().distText(h, en())));
    const x = btn("exo-x", "✕", closeSystem);
    x.setAttribute("aria-label", tr("Đóng", "Close"));
    head.append(title, x);
    const panel = el("div", "exo-panel"), chips = el("div", "exo-chips"), info = el("div", "exo-info"), time = el("div", "exo-time");
    const fold = btn("exo-tbtn", "", () => { panel.classList.toggle("folded"); sayFold(); if (v.resize) v.resize(); });
    const sayFold = () => {
      const shut = panel.classList.contains("folded");
      fold.textContent = shut ? "▴" : "▾";
      fold.setAttribute("aria-label", shut ? tr("Mở bảng", "Show the panel") : tr("Thu gọn bảng", "Fold the panel"));
      fold.setAttribute("aria-expanded", String(!shut));
    };
    panel.append(chips, info, time,
      el("p", "exo-honest", tr("Khoảng cách đúng tỉ lệ; sao và hành tinh được phóng to, đúng thứ tự lớn nhỏ. Hình dáng và ánh sáng là tưởng tượng của họa sĩ. Vị trí trên quỹ đạo và hướng quỹ đạo chưa biết.",
        "Distances are to scale; star and planets are enlarged, in their true order of size. Looks and lighting are an artist's idea. Where each planet is on its orbit, and which way the orbit points, are unknown.")));
    root.append(stage, tags, head, panel);
    doc.body.appendChild(root);

    const inner = M.planets[0];
    const v = sys = { root, M, sel: -1, yaw: 0.35, tilt: 0.46, zoom: 1, days: 0, speed: inner ? inner.days / 9 : 1, paused: app.reduced(), last: 0, raf: 0, t: 0,
      intro: app.reduced() || planetIndex >= 0 ? 1 : 0 };
    sayFold();

    const speedText = el("span", "exo-speed");
    const sayTime = () => {
      speedText.textContent = X().periodText(v.speed, en()) + tr("/giây", "/s");
      play.textContent = v.paused ? "▶" : "⏸";
      play.setAttribute("aria-label", v.paused ? tr("Chạy", "Play") : tr("Dừng", "Pause"));
    };
    const play = btn("exo-tbtn", "", () => { v.paused = !v.paused; sayTime(); });
    const slower = btn("exo-tbtn", "−", () => { v.speed /= 3; sayTime(); }), faster = btn("exo-tbtn", "+", () => { v.speed *= 3; sayTime(); });
    slower.setAttribute("aria-label", tr("Chậm lại", "Slower"));
    faster.setAttribute("aria-label", tr("Nhanh hơn", "Faster"));
    time.append(play, slower, speedText, faster, fold);
    sayTime();

    const far = M.planets.reduce((m, pl) => Math.max(m, pl.a * (1 + pl.e)), 0);
    function table() {
      const box = el("div", "exo-table"), head = el("div", "exo-thead");
      ["", tr("Chu kỳ", "Period"), tr("Cỡ (Trái Đất)", "Size (Earths)"), tr("Nhiệt độ", "Temp.")].forEach((t) => head.appendChild(el("span", "", t)));
      box.appendChild(head);
      const row = (p, days, fn) => {
        const r = btn("exo-trow", null, fn);
        r.setAttribute("aria-label", p.name);
        r.append(el("b", "", letter(p, h)), el("span", "", days ? X().periodText(days, en()) : short(p, "period", 0, "", false)),
          el("span", "", short(p, "rade", p.rade, "×", p.flags & X().F.RADIUS_CALC)), el("span", "", short(p, "teq", p.teq, " K", false)));
        box.appendChild(r);
      };
      M.planets.forEach((pl, k) => row(pl.p, pl.days, () => select(k)));
      M.unplaced.forEach((p) => row(p, p.period, () => openPlanet(p.i)));
      return box;
    }
    function select(k) {
      v.sel = k;
      v.zoom = 1;
      v.intro = k >= 0 ? 1 : v.intro;
      panel.classList.toggle("whole", k < 0);
      chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.k === k)));
      info.textContent = "";
      if (k < 0) {
        info.appendChild(table());
        if (M.zone && M.zone[0] < far * 1.6) info.appendChild(el("p", "exo-note", tr("Vành xanh mờ: nơi nhận lượng sáng mà ở đó có thể có nước lỏng nếu có khí quyển phù hợp.",
          "Faint green band: where the light received could allow liquid water under a suitable atmosphere.")));
        if (M.unplaced.length) info.appendChild(el("p", "exo-note", tr("Chưa biết quỹ đạo nên không vẽ: ", "Orbit unknown, so not drawn: ") + M.unplaced.map((p) => p.name).join(", ")));
      } else {
        const pl = M.planets[k], p = pl.p;
        info.appendChild(el("p", "exo-name", p.name));
        info.appendChild(el("p", "", X().kindText(p, en()) + " · " + X().periodText(pl.days, en()) + " · " + X().fmt(pl.a, en(), pl.a < 0.1 ? 4 : 2) + " AU"));
        info.appendChild(el("p", "exo-note", tr("Kích thước: ", "Size: ") + X().sizeText(p, en())));
        if (p.teq || p.lim.teq) info.appendChild(el("p", "exo-note", tr("Nhiệt độ: ", "Temperature: ") + X().tempText(p, en())));
        const temp = X().temperateText(p, en());
        if (temp) info.appendChild(el("p", "exo-temperate", temp));
        info.appendChild(btn("exo-go", tr("Mở thẻ hành tinh", "Open the planet's card"), () => openPlanet(p.i)));
      }
      info.scrollTop = 0;
      if (v.resize) v.resize();
    }
    const all = btn("exo-chip", tr("Cả hệ", "All"), () => select(-1));
    all.dataset.k = -1;
    chips.appendChild(all);
    M.planets.forEach((pl, k) => {
      const b = btn("exo-chip", letter(pl.p, h), () => select(k));
      b.dataset.k = k;
      b.setAttribute("aria-label", pl.p.name);
      chips.appendChild(b);
    });

    v.key = (e) => { v.intro = 1; if (e.key === "Escape") { e.stopPropagation(); closeSystem(); } };
    doc.addEventListener("keydown", v.key, true);
    root.addEventListener("pointerdown", () => { v.intro = 1; }, true);
    x.focus({ preventScroll: true });
    try { build3d(v, stage, tags, panel, head, select); } catch (e) {
      stage.textContent = tr("Thiết bị này không vẽ được cảnh 3D.", "This device cannot draw the 3D scene.");
      v.resize = () => {};
    }
    select(Math.max(-1, M.planets.findIndex((pl) => pl.p.i === planetIndex)));
  }

  function build3d(v, stage, tags, panel, head, select) {
    const THREE = global.THREE, OS = global.SkyOrbitShaders, M = v.M;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
    v.renderer = renderer;
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x03050b, 1);
    stage.appendChild(renderer.domElement);
    const scene = v.scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 1e-5, 1e7);
    const far = M.planets.reduce((m, pl) => Math.max(m, pl.a * (1 + pl.e)), 0);
    const R = far || Math.max(0.05, M.starAU * 8);
    const rgb = M.color, starCol = new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    const viewDir = (yaw, tilt, out) => out.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
    const sky = backdrop(THREE, scene, M.host, viewDir(v.yaw, v.tilt, new THREE.Vector3()).negate(), dpr);

    const T = M.host.teff || 5500;
    const starMat = new THREE.ShaderMaterial(Object.assign({ uniforms: { uTime: { value: 0 }, uOct: { value: 3 }, uStar: { value: starCol }, uCool: { value: T < 4500 ? 1 : 0.25 } } }, starShader(OS)));
    const big = new THREE.SphereGeometry(1, 96, 64), small = new THREE.SphereGeometry(1, 40, 28);
    const star = new THREE.Mesh(big, starMat);
    const coronaMat = new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uSize: { value: 1 }, uR: { value: 1 }, uReach: { value: T < 3500 ? 0.85 : T < 6000 ? 1.1 : 1.45 }, uStar: { value: starCol } } }, coronaShader(OS)));
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), coronaMat);
    corona.frustumCulled = false;
    scene.add(star, corona);

    let zone = null;
    if (M.zone && M.zone[0] < R * 1.6) {
      zone = new THREE.Mesh(new THREE.RingGeometry(M.zone[0], Math.min(M.zone[1], R * 1.8), 160), new THREE.MeshBasicMaterial({ color: 0x4ac29a, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
      zone.rotation.x = -Math.PI / 2;
      scene.add(zone);
    }
    // paint a world's two pictures at the size it will be looked at; kept until the view closes
    const paintCam = new THREE.Camera(), paintScene = new THREE.Scene(), paint = paintShader(OS);
    const paintMat = new THREE.ShaderMaterial({ vertexShader: paint.vertexShader, fragmentShader: paint.fragmentShader, depthTest: false, depthWrite: false,
      uniforms: { uSeed: { value: 0 }, uType: { value: 0 }, uPass: { value: 0 }, uOct: { value: 4 } } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paintMat);
    quad.frustumCulled = false;
    paintScene.add(quad);
    v.targets = [];
    function painted(b, width) {
      if (b.maps[width]) return b.maps[width];
      const u = paintMat.uniforms;
      u.uSeed.value = (b.pl.phase * 7) % 9;
      u.uType.value = LOOKS.indexOf(b.pl.look);
      u.uOct.value = width > 600 ? 6 : 4;
      const maps = [0, 1].map((pass) => {
        const rt = new THREE.WebGLRenderTarget(width, width / 2, { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
        u.uPass.value = pass;
        renderer.setRenderTarget(rt);
        renderer.render(paintScene, paintCam);
        v.targets.push(rt);
        return rt.texture;
      });
      renderer.setRenderTarget(null);
      return (b.maps[width] = maps);
    }
    function dress(b, width) {
      const maps = painted(b, width), u = b.mesh.material.uniforms;
      u.uAlb.value = maps[0];
      u.uGlow.value = maps[1];
      u.uTexel.value.set(1 / width, 2 / width);
    }
    const left = new THREE.Vector3();   // up and to the left of the eye: where the studio lamp stands in the whole view
    const bodies = M.planets.map((pl, k) => {
      const mat = new THREE.ShaderMaterial(Object.assign({ uniforms: { uAlb: { value: null }, uGlow: { value: null }, uTexel: { value: new THREE.Vector2() }, uTime: { value: 0 }, uType: { value: LOOKS.indexOf(pl.look) },
        uFill: { value: 0.012 }, uSide: { value: 1 }, uLeft: { value: left }, uStar: { value: starCol } } }, planetShader(OS)));
      const mesh = new THREE.Mesh(small, mat), line = orbitLine(THREE, pl);
      let air = null;
      const tint = AIR[pl.look];
      if (tint) {
        air = new THREE.Mesh(small, new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: { uAir: { value: new THREE.Vector3(tint[0], tint[1], tint[2]) }, uStar: { value: starCol }, uSide: { value: 1 }, uLeft: { value: left }, uGain: { value: pl.look === "lava" ? 0.45 : 0.8 },
            uCentre: { value: new THREE.Vector3() }, uR: { value: 1 } } }, airShader)));
        scene.add(air);
      }
      scene.add(mesh, line);
      const tag = btn("exo-tag", letter(pl.p, M.host), () => select(k));
      tag.setAttribute("aria-label", pl.p.name);
      tags.appendChild(tag);
      const b = { pl, mesh, line, air, tag, r: 0, px: 0, maps: {} };
      dress(b, 512);
      return b;
    });

    let W = 1, H = 1, free = { w: 1, h: 1, x: 0, y: 0 }, fit = R * 3, rs = 1, glowR = 1;
    const tanHalf = Math.tan((38 / 2) * Math.PI / 180);
    function resize() {
      W = stage.clientWidth || global.innerWidth;
      H = stage.clientHeight || global.innerHeight;
      renderer.setSize(W, H, false);
      cam.aspect = W / H;
      // the picture is centred on what the panel and the title leave free
      const beside = panel.offsetWidth < W * 0.6, top = head.offsetHeight;
      free = beside ? { w: W - panel.offsetWidth - 24, h: H - top * 0.5, x: 0, y: top * 0.5 } : { w: W, h: H - panel.offsetHeight - top, x: 0, y: top };
      cam.setViewOffset(W, H, W / 2 - (free.x + free.w / 2), H / 2 - (free.y + free.h / 2), W, H);
      const unit = Math.max(0.85, Math.min(1.3, Math.min(free.w, free.h) / 560));
      // the outer orbit fills the free part, seen at a slant; a tall screen is looked down on more steeply
      if (!v.turned) v.tilt = free.h > free.w * 0.68 && W < H ? 0.8 : 0.46;
      const edge = bodies.reduce((m, b) => Math.max(m, 19 * unit * Math.pow(b.pl.p.rade || 2, 0.42)), 0);
      const pxPer = Math.max(20, Math.min(free.w * 0.455 - edge * 0.6, (free.h * 0.4) / Math.sin(v.tilt + 0.09))) / R;
      fit = H / 2 / tanHalf / pxPer;
      // sizes follow the planets' own radii, all shrunk by one factor where orbits lie close, so the order of size stays true.
      // A very wide system (the inner orbits only a few points across) is shrunk further: zooming in opens it
      const floor = bodies.length && bodies[0].pl.a * pxPer < 14 ? 0.4 : 0.62;
      const want = bodies.map((b) => 19 * unit * Math.pow(b.pl.p.rade || 2, 0.42));
      let k = 1;
      bodies.forEach((b, i) => {
        const gap = Math.min(i ? b.pl.a - bodies[i - 1].pl.a : b.pl.a * 0.7, i < bodies.length - 1 ? bodies[i + 1].pl.a - b.pl.a : Infinity);
        k = Math.min(k, Math.max(floor, (gap * pxPer * 0.85) / want[i]));
      });
      bodies.forEach((b, i) => { b.px = Math.max(6, want[i] * k); b.r = b.px / pxPer; });
      const first = bodies.length ? bodies[0].pl.a * (1 - bodies[0].pl.e) : R;
      rs = Math.max(M.starAU, Math.min(46 * unit, first * pxPer * 0.52) / pxPer, 9 / pxPer);
      glowR = (190 * unit) / pxPer;
    }
    v.resize = resize;
    global.addEventListener("resize", resize);
    resize();

    // drag to turn, wheel or two fingers to zoom (real spacing makes some systems very wide)
    const pointers = new Map();
    let pinch = 0;
    const zoomBy = (f) => { v.zoom = Math.max(0.02, Math.min(4, v.zoom * f)); };
    const cv = renderer.domElement;
    cv.addEventListener("pointerdown", (e) => { pointers.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); pinch = 0; });
    cv.addEventListener("pointermove", (e) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 1) {
        v.turned = true;
        v.yaw -= (e.clientX - last[0]) * 0.006;
        v.tilt = Math.max(0.08, Math.min(1.5, v.tilt + (e.clientY - last[1]) * 0.005));
      } else {
        const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && d) zoomBy(pinch / d);
        pinch = d;
      }
    });
    const up = (e) => { pointers.delete(e.pointerId); pinch = 0; };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); v.intro = 1; zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });

    const target = new THREE.Vector3(), dir = new THREE.Vector3(), toStar = new THREE.Vector3(), side = new THREE.Vector3(), up3 = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
    let frames = 0, drift = 0;
    function frame(ts) {
      if (sys !== v) return;
      v.raf = global.requestAnimationFrame(frame);
      const dt = v.last ? Math.min(0.1, (ts - v.last) / 1000) : 0;
      v.last = ts;
      v.t += dt;
      if (!v.paused) v.days += dt * v.speed;
      if (!app.reduced() && !pointers.size) drift += dt;
      if (v.intro < 1) v.intro = Math.min(1, v.intro + dt / 3.4);
      const sel = bodies[v.sel];
      starMat.uniforms.uTime.value = v.t;
      coronaMat.uniforms.uTime.value = v.t;
      // seen whole, zooming in pulls the orbits apart while star and planets keep their size on screen.
      // Up close only the chosen world is drawn: the others, enlarged, would stand in its sky
      const grow = sel ? 1 : Math.min(1, v.zoom);
      const starR = sel ? Math.max(v.M.starAU, Math.min(rs, sel.pl.a * 0.2)) : Math.max(v.M.starAU, rs * grow);
      star.scale.setScalar(starR);
      coronaMat.uniforms.uR.value = starR;
      coronaMat.uniforms.uSize.value = sel ? starR * 9 : Math.max(starR * 9, glowR * grow);
      bodies.forEach((b) => {
        const rNow = b.r * grow;
        b.mesh.visible = !sel || b === sel;
        const m = b.pl.phase + (v.days / b.pl.days) * Math.PI * 2, at = X().orbitPoint(b.pl.a, b.pl.e, b.pl.turn, m);
        b.mesh.position.set(at[0], 0, -at[1]);
        b.mesh.rotation.y = v.t * 0.02 + m * 0.15;
        b.mesh.geometry = b === sel ? big : small;
        b.mesh.scale.setScalar(rNow);
        const u = b.mesh.material.uniforms;
        u.uTime.value = v.t;
        if (b === sel) dress(b, W * dpr > 900 ? 2048 : 1024);
        u.uSide.value = sel ? 0 : 1.3;
        u.uFill.value = sel ? 0.006 : 0.06;
        if (b.air) {
          b.air.position.copy(b.mesh.position);
          b.air.scale.setScalar(rNow * 1.05);
          b.air.geometry = b.mesh.geometry;
          b.air.material.uniforms.uCentre.value.copy(b.mesh.position);
          b.air.material.uniforms.uR.value = rNow;
          b.air.material.uniforms.uSide.value = u.uSide.value;
          b.air.visible = b.mesh.visible;
        }
        const o = b.line.material.uniforms;
        o.uHead.value = m % (Math.PI * 2);
        o.uBase.value = sel ? (b === sel ? 0.28 : 0.07) : 0.17;
        o.uTrail.value = sel ? (b === sel ? 0.4 : 0) : 0.85;
      });
      if (zone) zone.visible = !sel;   // a flat band through a globe would only cut it in two
      let dist;
      if (sel) {   // follow it with its day side and night side both in view
        target.copy(sel.mesh.position);
        toStar.copy(target).negate().normalize();
        side.crossVectors(up3, toStar).normalize();
        const phase = 1.2 + (v.yaw - 0.35) + 0.1 * Math.sin(drift * 0.11);
        dir.copy(toStar).multiplyScalar(Math.cos(phase)).addScaledVector(side, Math.sin(phase)).addScaledVector(up3, v.turned ? v.tilt - 0.24 : 0.22).normalize();
        const px = Math.min(free.w * 0.34, free.h * 0.36);
        dist = sel.r * (H / 2 / tanHalf / Math.max(30, px)) * v.zoom;
        cam.near = sel.r * 0.05;
      } else {
        const g = v.intro, ease = g * g * g * (g * (g * 6 - 15) + 10);   // from the star out to the whole system
        target.set(0, 0, 0);
        viewDir(v.yaw + 0.16 * Math.sin(drift * 0.05) - (1 - ease) * 0.7, v.tilt - (1 - ease) * 0.3, dir);
        dist = Math.exp(Math.log(rs * 9) * (1 - ease) + Math.log(fit) * ease) * v.zoom;
        cam.near = dist * 0.002;
      }
      cam.far = R * 900 + dist * 4;
      cam.position.copy(target).addScaledVector(dir, dist);
      cam.lookAt(target);
      sky.forEach((o) => { o.position.copy(cam.position); o.scale.setScalar(cam.far * 0.5); });
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      left.set(-0.95, 0.3, 0.0).applyQuaternion(cam.quaternion);
      // the chosen world's face is kept clear of every orbit line
      bodies.forEach((b) => { b.line.material.uniforms.uHoleR.value = 0; });
      if (sel) {
        tmp.copy(sel.mesh.position).project(cam);
        const rpx = sel.r * (H / 2 / tanHalf) / cam.position.distanceTo(sel.mesh.position) * dpr;
        bodies.forEach((b) => {
          b.line.material.uniforms.uHole.value.set((tmp.x * 0.5 + 0.5) * W * dpr, (tmp.y * 0.5 + 0.5) * H * dpr);
          b.line.material.uniforms.uHoleR.value = rpx;
        });
      }
      renderer.render(scene, cam);
      // the small letters that name the planets (the chosen one is named in the panel)
      bodies.forEach((b) => {
        tmp.copy(b.mesh.position).project(cam);
        const x = (tmp.x * 0.5 + 0.5) * W, y = (0.5 - tmp.y * 0.5) * H;
        const on = !sel && v.intro > 0.9 && tmp.z < 1 && x > 0 && x < W && y > free.y && y < free.y + free.h;
        b.tag.style.display = on ? "" : "none";
        if (on) b.tag.style.transform = "translate(" + (x - 22).toFixed(1) + "px," + (y - 36 - b.px).toFixed(1) + "px)";
        b.screen = [x, y];
      });
      v.frames = ++frames;
    }
    v.debug = () => ({ frames, sel: v.sel, days: v.days, speed: v.speed, paused: v.paused, intro: v.intro,
      planets: bodies.map((b) => ({ name: b.pl.p.name, a: b.pl.a, e: b.pl.e, days: b.pl.days, look: b.pl.look, px: b.px, x: b.mesh.position.x, z: b.mesh.position.z, screen: b.screen })) });
    v.raf = global.requestAnimationFrame(frame);
  }

  function init(hooks) {
    app = Object.assign(app, hooks);
    const E = global.SkyWebGLEngine;
    if (E) E.uniExtra = uniPoints;
    if (marks && X()) X().load();
  }
  /* for the Back button: closes what is on top; false when nothing of ours is open */
  const back = () => closeSystem() || closeLists();

  global.SkyExoView = { init, detail, hits, banner, bind, openLists, openSystem, closeSystem, back, skyMarks, setMarks, uniTap, uniHost, uniCard, debug: () => (sys && sys.debug ? sys.debug() : null) };
})(window);
