/* SkyWhatIfSheet (SKY-136): the full-screen page "Try it with {name}" around SkyWhatIfView, the entry buttons that open
   it, and the one card action it has: "view3d", a constellation seen from the Earth and then from the side, with every
   star at its catalogue distance. Text goes in by textContent only. Browser only.
   init({ctx(obj) -> ctx for SkyWhatIf.cardsFor, lang() -> "vi"|"en"}); entry(button, obj); open(obj); close(). */
(function (global) {
  "use strict";
  const TXT = {
    vi: { close: "Đóng", back: "← Về các thẻ", side: "Góc nhìn: từ Trái Đất sang bên hông", fly: "▶ Bay sang bên hông", earth: "Trái Đất", ly: "năm ánh sáng",
      from: "Nhìn từ Trái Đất: đúng hình chòm sao trên trời.", turned: "Nhìn từ bên hông: các ngôi sao ở xa gần rất khác nhau.",
      note: "Vị trí theo khoảng cách trong danh mục; cỡ chấm không theo tỷ lệ. Sao càng xa, khoảng cách càng kém chính xác.", title: "Bay vào {n}" },
    en: { close: "Close", back: "← Back to the cards", side: "Viewpoint: from the Earth round to the side", fly: "▶ Fly round to the side", earth: "Earth", ly: "light-years",
      from: "Seen from the Earth: the constellation's shape in the sky.", turned: "Seen from the side: the stars are at very different distances.",
      note: "Positions use the catalogue distances; dot sizes are not to scale. The farther the star, the rougher its distance.", title: "Fly into {n}" },
  };
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const reduced = () => document.documentElement.classList.contains("reduce-motion") || !!(global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  let env = { ctx: () => ({}), lang: () => "vi" };
  let cur = null, back = null, raf = 0;
  const lang = () => (env.lang() === "en" ? "en" : "vi");
  const cards = (obj) => (global.SkyWhatIf && obj ? global.SkyWhatIf.cardsFor(obj, env.ctx(obj), lang()) : []);
  const title = (obj) => global.SkyWhatIf.labels(obj, lang()).title;
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  const isOpen = () => !!cur;

  /* an entry button: shown only when this object has at least one card */
  function entry(btn, obj) {
    if (!btn) return;
    const ok = cards(obj).length > 0, box = btn.parentElement;
    btn.textContent = ok ? "🧪 " + title(obj) : "";
    btn.hidden = !ok;
    if (box && box.dataset.wiBox != null) box.hidden = !ok;
    btn.onclick = ok ? () => open(obj) : null;
  }

  function show() {
    stop();
    const body = $("whatif-body"), t = TXT[lang()];
    $("whatif-title").textContent = title(cur);
    $("whatif-close").setAttribute("aria-label", t.close);
    global.SkyWhatIfView.render(body, { obj: cur, ctx: env.ctx(cur), lang: lang(), onAction: act });
    body.scrollTop = 0;
  }
  function open(obj) {
    const m = $("whatif-modal");
    if (!m || !cards(obj).length) return;
    if (!cur) back = document.activeElement;
    cur = obj;
    m.classList.remove("hidden");
    show();
    $("whatif-close").focus();
  }
  function close() {
    stop();
    cur = null;
    const m = $("whatif-modal");
    if (m) m.classList.add("hidden");
    $("whatif-body").textContent = "";
    if (back && back.isConnected && back.focus) back.focus();
    back = null;
  }
  function refresh() { if (cur) show(); }

  /* the only action id app/physics/what-if.js emits */
  function act(id, obj) { if (id === "view3d") fly(obj); }

  function fly(obj) {
    stop();
    const t = TXT[lang()], W = global.SkyWhatIf, ctx = env.ctx(obj), body = $("whatif-body");
    const list = W.members(obj, ctx.stars || []).sort((a, b) => a.ly - b.ly);
    if (list.length < 3) return;
    const name = (s) => String((lang() === "en" ? s.en : s.vi) || s.en || s.id).replace(/\s*\([^)]*\)\s*$/, "");
    const fmt = (v) => Number(v.toPrecision(2)).toLocaleString(lang() === "en" ? "en-US" : "vi-VN");
    const RAD = Math.PI / 180;
    const vec = (s, d) => [d * Math.cos(s.dec * RAD) * Math.cos(s.ra * RAD), d * Math.cos(s.dec * RAD) * Math.sin(s.ra * RAD), d * Math.sin(s.dec * RAD)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
    const f = unit(list.reduce((m, x) => { const v = vec(x.s, 1); return [m[0] + v[0], m[1] + v[1], m[2] + v[2]]; }, [0, 0, 0]));
    const r = unit([f[1], -f[0], 0]);                       // to the right on the sky (east is left)
    const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const pts = list.map((x) => { const v = vec(x.s, x.ly); return { s: x.s, ly: x.ly, x: dot(v, r), y: dot(v, up), z: dot(v, f) }; });
    const pivot = (list[0].ly + list[list.length - 1].ly) / 2;
    const byVertex = (ra, dec) => pts.find((p) => Math.abs(p.s.dec - dec) <= 0.4 && Math.abs(((p.s.ra - ra + 540) % 360) - 180) * Math.cos(dec * RAD) <= 0.4);

    const wrap = el("div", "wi-fly");
    const bk = el("button", "wi-btn", t.back); bk.type = "button";
    bk.addEventListener("click", () => { show(); const go = body.querySelector(".wi-go"); if (go) go.focus(); });
    const cv = el("canvas", "wi-3d"); cv.setAttribute("role", "img");
    const say = el("p", "wi-say", t.from); say.setAttribute("aria-live", "polite");
    const lab = el("label", "wi-ctl"), sl = el("input", "wi-range");
    sl.type = "range"; sl.min = 0; sl.max = 90; sl.step = 1; sl.value = 0; sl.setAttribute("aria-label", t.side);
    lab.append(el("span", "wi-ctl-top", t.side), sl);
    const go = el("button", "wi-btn wi-go", t.fly); go.type = "button";
    const ul = el("ul", "wi-list");
    list.forEach((x) => ul.appendChild(el("li", "", `${name(x.s)}: ${fmt(x.ly)} ${t.ly}`)));
    wrap.append(bk, el("h4", "wi-title", t.title.replace("{n}", title(obj).replace(/^(Thử với |Try it with )/, ""))), cv, say, lab, go, ul, el("p", "wi-note", t.note));
    body.replaceChildren(wrap);
    body.scrollTop = 0;

    function draw() {
      const th = Number(sl.value) * RAD, c = Math.cos(th), s = Math.sin(th);
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      /* camera turns about the pivot: at 0 degrees it stands on the Earth */
      const proj = (p) => {
        const dz = p.z - pivot, x = p.x * c - dz * s, z = p.x * s + dz * c + pivot;
        return z > pivot * 0.05 ? { x: x / z, y: p.y / z } : null;
      };
      const P = pts.map(proj), E = th > 0.3 ? proj({ x: 0, y: 0, z: 0 }) : null;
      const all = P.concat(E ? [E] : []).filter(Boolean);
      const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const k = Math.min((w - 110) / Math.max(x1 - x0, 1e-3), (h - 56) / Math.max(y1 - y0, 1e-3));
      const sx = (p) => w / 2 + (p.x - (x0 + x1) / 2) * k, sy = (p) => h / 2 - (p.y - (y0 + y1) / 2) * k;
      g.strokeStyle = "rgba(223,188,114,0.45)"; g.lineWidth = 1.2;
      for (const line of obj.lines || []) {
        g.beginPath();
        let pen = false;
        for (const [ra, dec] of line) {
          const m = byVertex(ra, dec), p = m && P[pts.indexOf(m)];
          if (!p) { pen = false; continue; }
          if (pen) g.lineTo(sx(p), sy(p)); else g.moveTo(sx(p), sy(p));
          pen = true;
        }
        g.stroke();
      }
      if (E) {
        g.strokeStyle = "rgba(74,194,154,0.28)"; g.setLineDash([3, 4]);
        for (const p of P) if (p) { g.beginPath(); g.moveTo(sx(E), sy(E)); g.lineTo(sx(p), sy(p)); g.stroke(); }
        g.setLineDash([]);
        g.fillStyle = "#4AC29A"; g.beginPath(); g.arc(sx(E), sy(E), 6, 0, 6.2832); g.fill();
      }
      g.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
      const boxes = [];
      const label = (x, y, text, color) => {
        const tw = g.measureText(text).width;
        for (const [dx, dy] of [[9, 4], [-9 - tw, 4], [-tw / 2, -10], [-tw / 2, 20]]) {
          const b = { l: x + dx, r: x + dx + tw, t: y + dy - 11, b: y + dy + 3 };
          if (b.l < 2 || b.r > w - 2 || b.t < 2 || b.b > h - 2 || boxes.some((o) => b.l < o.r && b.r > o.l && b.t < o.b && b.b > o.t)) continue;
          boxes.push(b);
          g.lineWidth = 3; g.strokeStyle = "#070910"; g.strokeText(text, b.l, y + dy); g.fillStyle = color; g.fillText(text, b.l, y + dy);
          return;
        }
      };
      pts.forEach((pt, i) => {
        const p = P[i];
        if (!p) return;
        const rad = Math.max(2.2, 5.5 - (pt.s.mag || 3)), x = sx(p), y = sy(p);
        g.fillStyle = "rgba(255,243,214,0.18)"; g.beginPath(); g.arc(x, y, rad * 2.4, 0, 6.2832); g.fill();
        g.fillStyle = "#FFF3D6"; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill();
      });
      /* no name covers a dot; the Earth is named first */
      for (const p of all) boxes.push({ l: sx(p) - 6, r: sx(p) + 6, t: sy(p) - 6, b: sy(p) + 6 });
      if (E) label(sx(E), sy(E), t.earth, "#4AC29A");
      pts.forEach((pt, i) => { if (P[i]) label(sx(P[i]), sy(P[i]), th > 0.3 ? `${name(pt.s)} · ${fmt(pt.ly)}` : name(pt.s), "#F4F0E8"); });
      say.textContent = th > 0.3 ? t.turned : t.from;
      cv.setAttribute("aria-label", say.textContent);
      sl.setAttribute("aria-valuetext", sl.value + "°");
      cv.dataset.angle = sl.value;
    }
    function run() {
      stop();
      if (reduced()) { sl.value = 90; draw(); return; }
      let t0 = 0;
      const step = (ts) => {
        if (!cv.isConnected) return;
        if (!t0) t0 = ts;
        const f2 = Math.min(1, (ts - t0) / 4000);
        sl.value = Math.round(90 * f2 * f2 * (3 - 2 * f2));
        draw();
        raf = f2 < 1 ? requestAnimationFrame(step) : 0;
      };
      sl.value = 0; draw();
      raf = requestAnimationFrame(step);
    }
    sl.addEventListener("input", () => { stop(); draw(); });
    go.addEventListener("click", run);
    let drag = null;
    cv.addEventListener("pointerdown", (e) => { stop(); drag = { x: e.clientX, v: Number(sl.value) }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (drag) { sl.value = Math.round(Math.max(0, Math.min(90, drag.v + (e.clientX - drag.x) * 0.4))); draw(); } });
    cv.addEventListener("pointerup", () => { drag = null; });
    cv.addEventListener("pointercancel", () => { drag = null; });
    draw();
    bk.focus();
    run();
  }

  function init(o) {
    env = Object.assign(env, o || {});
    const x = $("whatif-close");
    if (x) x.addEventListener("click", close);
    /* capture: Escape closes this page only, not what lies under it; Tab stays inside */
    global.addEventListener("keydown", (e) => {
      if (!cur) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if (e.key !== "Tab") return;
      const f = [...$("whatif-modal").querySelectorAll("button, input, [href]")].filter((n) => n.offsetParent && !n.disabled);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); f[e.shiftKey && i !== 0 ? f.length - 1 : e.shiftKey ? f.length - 1 : 0].focus(); }
    }, true);
    global.addEventListener("resize", () => { const sl = cur && $("whatif-body").querySelector(".wi-fly .wi-range"); if (sl) sl.dispatchEvent(new Event("input")); });
  }

  global.SkyWhatIfSheet = { init, entry, open, close, refresh, isOpen };
})(typeof window !== "undefined" ? window : globalThis);
