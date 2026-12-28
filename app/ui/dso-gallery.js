/* SKY-131: the photographs outside the sky itself - the photo block of the detail sheet, the "Nebula gallery", the
   full-size view and the list of picture sources on the Me tab.

   The host gives init(): lang(), catalog() (all objects), name(obj), open(obj) (the detail sheet), ready() (a promise
   that settles when the deep-sky catalogue is loaded), remoteBase (for the -l files). back() closes the topmost layer
   for the Back button. Everything written to the page goes through textContent. */
(function (global) {
  "use strict";

  const LIC = {
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
    CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
    "PD-NASA": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
  };
  const LIC_NAME = { "PD-NASA": { vi: "Phạm vi công cộng (NASA)", en: "Public domain (NASA)" } };
  const BAND = {
    ir: { vi: "Ảnh hồng ngoại, màu quy ước", en: "Infrared image, representative colours" },
    nir: { vi: "Ảnh hồng ngoại gần, màu quy ước", en: "Near-infrared image, representative colours" },
    uv: { vi: "Ảnh tử ngoại, màu quy ước", en: "Ultraviolet image, representative colours" },
  };
  // [id, label, the catalogue classes it holds]
  const FILTERS = [
    ["all", { vi: "Tất cả", en: "All" }, null],
    ["en", { vi: "Phát xạ", en: "Emission" }, ["en", "cn"]],
    ["pn", { vi: "Hành tinh", en: "Planetary" }, ["pn"]],
    ["snr", { vi: "Tàn dư", en: "Remnants" }, ["snr"]],
    ["rn", { vi: "Phản xạ", en: "Reflection" }, ["rn"]],
    ["dn", { vi: "Tối", en: "Dark" }, ["dn"]],
    ["gx", { vi: "Thiên hà", en: "Galaxies" }, ["gx"]],
    ["cl", { vi: "Cụm sao", en: "Clusters" }, ["oc", "gc", "ast", "sc"]],
  ];
  const TXT = {
    title: { vi: "Thư viện Tinh vân", en: "Nebula gallery" },
    close: { vi: "Đóng", en: "Close" },
    full: { vi: "🔍 Xem lớn", en: "🔍 View large" },
    fly: { vi: "🚀 Bay vào trong", en: "🚀 Fly inside" },
    by: { vi: "Ảnh", en: "Image" },
    lic: { vi: "Giấy phép", en: "Licence" },
    src: { vi: "Trang nguồn", en: "Source page" },
    fail: { vi: "Chưa tải được ảnh (kiểm tra mạng).", en: "The picture could not be loaded (check the connection)." },
    none: { vi: "Chưa có ảnh trong nhóm này.", en: "No pictures in this group." },
    sources: { vi: "Ảnh thiên hà, tinh vân và cụm sao (đã cắt, thu nhỏ)", en: "Galaxy, nebula and cluster pictures (cropped and resized)" },
    depth: {
      vi: "Khi xoay quanh trong 3D, chiều sâu và các góc nhìn khác là dựng minh hoạ từ ảnh.",
      en: "When you turn around an object in 3D, the depth and the other angles are an illustration built from the picture.",
    },
  };

  let cfg = {
    lang: () => "vi", catalog: () => [], name: (o) => o.id, open: () => {}, ready: () => Promise.resolve(),
    base: "./assets/dso/", remoteBase: "./assets/dso/",
  };
  let grid = null, view = null, filter = "all";

  const doc = () => global.document;
  const t = (x) => (x ? x[cfg.lang() === "en" ? "en" : "vi"] : "");
  const photos = () => global.SkyDsoPhotos;
  const file = (item, size) => (size === "l" ? cfg.remoteBase : cfg.base) + item.id + "-" + size + ".webp";

  function el(tag, cls, text) {
    const n = doc().createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, text, onClick) {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function link(href, text) {
    const a = el("a", "", text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // Credit, licence (linked), source page and band note of one picture.
  function credits(item) {
    const box = el("div", "dso-credits");
    box.append(el("p", "dso-note dso-credit-text", t(TXT.by) + ": " + item.credit));
    const links = el("div", "dso-links");
    const name = LIC_NAME[item.lic] ? t(LIC_NAME[item.lic]) : item.lic;
    if (LIC[item.lic]) links.append(link(LIC[item.lic], t(TXT.lic) + ": " + name));
    if (/^https:\/\//.test(item.page || "")) links.append(link(item.page, t(TXT.src)));
    box.append(links);
    if (BAND[item.band]) box.append(el("p", "dso-note dso-band", t(BAND[item.band])));
    return box;
  }

  function applyHeroRot(img, item) {
    if (!img || !item || !item.heroRot || Math.abs(item.heroRot) < 0.5) return;
    const rad = Math.abs(item.heroRot) * Math.PI / 180;
    const w = item.w || 1, h = item.h || 1;
    const rw = w * Math.abs(Math.cos(rad)) + h * Math.abs(Math.sin(rad));
    const rh = w * Math.abs(Math.sin(rad)) + h * Math.abs(Math.cos(rad));
    const fit = Math.min(w / rw, h / rh);
    img.style.transform = `rotate(${item.heroRot}deg) scale(${fit.toFixed(3)})`;
  }

  /* ---------- the photo block of the detail sheet ---------- */
  function detail(obj) {
    const body = doc().getElementById("detail-body");
    if (!body) return;
    let box = doc().getElementById("det-photo");
    const item = photos() && obj && global.SkyDsoApp && global.SkyDsoApp.has(obj) ? global.SkyDsoApp.photoOf(obj) : null;
    if (!item) { if (box) box.remove(); return; }
    if (!box) { box = el("div"); box.id = "det-photo"; body.prepend(box); }
    const key = item.id + "|" + cfg.lang();
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.textContent = "";
    const name = cfg.name(obj);
    const frame = button("dso-frame", null, () => openView(item, name));
    frame.setAttribute("aria-label", t(TXT.full) + ": " + name);
    const img = el("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = name;
    img.onerror = () => { frame.hidden = true; more.hidden = true; fail.hidden = false; };
    applyHeroRot(img, item);
    img.src = file(item, "m");
    frame.append(img);
    const fail = el("p", "dso-note dso-fail", t(TXT.fail));
    fail.hidden = true;
    const more = button("dso-btn dso-more", t(TXT.full), () => openView(item, name));
    box.append(frame, fail, credits(item), more);
    if (global.NebulaList && global.NebulaList.find(item.id)) { const fly = button("dso-btn dso-more", t(TXT.fly), () => { global.location.href = "./nebula.html?id=" + item.id; }); fly.id = "dso-fly"; fly.style.marginLeft = "8px"; box.append(fly); }   // SKY-177
  }

  /* ---------- full-size view and gallery ---------- */
  function modal(id, title, onClose) {
    const m = el("div", "dso-modal");
    m.id = id;
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", title);
    const bar = el("div", "dso-bar");
    const x = button("dso-btn dso-close", "✕", onClose);
    x.setAttribute("aria-label", t(TXT.close));
    x.title = t(TXT.close);
    bar.append(el("h2", "", title), x);
    m.append(bar);
    m.returnTo = doc().activeElement;
    doc().body.appendChild(m);
    x.focus();
    return m;
  }

  function drop(m) {
    if (!m) return null;
    m.remove();
    if (m.returnTo && m.returnTo.isConnected && m.returnTo.focus) m.returnTo.focus();
    return null;
  }

  const closeView = () => { view = drop(view); };
  const closeGallery = () => { grid = drop(grid); };

  function openView(item, name) {
    closeView();
    view = modal("dso-view", name, closeView);
    const area = el("div", "dso-view");
    const img = el("img");
    img.alt = name;
    img.onerror = () => {
      if (img.dataset.step !== "m") { img.dataset.step = "m"; img.src = file(item, "m"); }   // offline: the smaller one
      else area.textContent = t(TXT.fail);
    };
    applyHeroRot(img, item);
    img.src = file(item, "l");
    area.append(img);
    let from = null;
    area.addEventListener("pointerdown", (e) => { from = e.clientY; });
    area.addEventListener("pointercancel", () => { from = null; });
    area.addEventListener("pointerup", (e) => { if (from != null && e.clientY - from > 80) closeView(); from = null; });
    const cap = el("div", "dso-caption");
    cap.append(credits(item));
    view.append(area, cap);
  }

  // Every picture with its catalogue object (the first that claims it: the app's own entries come first).
  function entries() {
    const A = global.SkyDsoApp, P = photos();
    if (!A || !P) return [];
    const found = new Map();
    for (const o of cfg.catalog()) {
      if (!A.has(o)) continue;
      const item = A.photoOf(o);
      if (item && !found.has(item.id)) found.set(item.id, o);
    }
    return P.items.filter((i) => found.has(i.id)).map((item) => {
      const obj = found.get(item.id);
      return { item, obj, sub: A.describe(obj).sub };
    });
  }

  function fill(list) {
    const g = grid.querySelector(".dso-grid");
    g.textContent = "";
    const classes = FILTERS.find((f) => f[0] === filter)[2];
    const shown = list.filter((e) => !classes || classes.indexOf(e.sub) >= 0);
    for (const e of shown) {
      const name = cfg.name(e.obj);
      const tile = button("dso-tile", null, () => { closeGallery(); cfg.open(e.obj); });
      tile.dataset.id = e.item.id;
      const thumb = el("span", "dso-thumb");
      const img = el("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "";
      img.onerror = () => { img.hidden = true; };
      applyHeroRot(img, e.item);
      img.src = file(e.item, "s");
      thumb.append(img);
      tile.append(thumb, el("span", "dso-name", name));
      g.append(tile);
    }
    if (!shown.length) g.append(el("p", "dso-note", t(TXT.none)));
    for (const b of grid.querySelectorAll(".dso-filters [data-filter]")) b.setAttribute("aria-pressed", b.dataset.filter === filter ? "true" : "false");
  }

  function openGallery() {
    closeGallery();
    const m = grid = modal("dso-gallery", t(TXT.title), closeGallery);
    const bar = el("div", "dso-filters");
    const scroll = el("div", "dso-scroll");
    scroll.append(el("div", "dso-grid"));
    let list = [];
    if (global.NebulaList) { const fly = button("dso-btn", t(TXT.fly), () => { global.location.href = "./nebula.html"; }); fly.id = "dso-fly-any"; fly.style.borderColor = "#DFBC72"; bar.append(fly); }   // SKY-177
    for (const f of FILTERS) {
      const b = button("dso-btn", t(f[1]), () => { filter = f[0]; fill(list); });
      b.dataset.filter = f[0];
      bar.append(b);
    }
    m.append(bar, scroll);
    return Promise.resolve(cfg.ready()).catch(() => {}).then(() => {
      if (grid !== m) return;
      list = entries();
      fill(list);
    });
  }

  /* ---------- Me tab: "Sources & licences" ---------- */
  function sources() {
    const host = doc().getElementById("dso-sources");
    const P = photos();
    if (!host || !P || host.dataset.lang === cfg.lang()) return;
    host.dataset.lang = cfg.lang();
    host.textContent = "";
    const d = el("details");
    d.append(el("summary", "dso-btn", t(TXT.sources) + " (" + P.items.length + ")"));
    d.append(el("p", "dso-note", t(TXT.depth)));
    const ul = el("ul", "dso-source-list");
    for (const item of P.items) {
      const li = el("li", "dso-note");
      const name = LIC_NAME[item.lic] ? t(LIC_NAME[item.lic]) : item.lic;
      li.append(el("span", "", item.id + " · " + item.credit + " · "), LIC[item.lic] ? link(LIC[item.lic], name) : el("span", "", name), " ");
      if (/^https:\/\//.test(item.page || "")) li.append(link(item.page, t(TXT.src)));
      ul.append(li);
    }
    d.append(ul);
    host.append(d);
  }

  // Back button and Escape: the topmost layer of this module. false = nothing of ours is open.
  function back() {
    if (view) { closeView(); return true; }
    if (grid) { closeGallery(); return true; }
    return false;
  }

  function init(options) {
    cfg = Object.assign(cfg, options || {});
    global.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && back()) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  global.SkyDsoGallery = { init, detail, open: openGallery, sources, back, isOpen: () => !!(view || grid) };
})(typeof window !== "undefined" ? window : globalThis);
