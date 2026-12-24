/* Deep-sky objects in the app (SKY-127, SKY-128): joins SkyDsoRender to the Du hành (cockpit) and Soi 3D scenes and
   owns the small overlay on the sky stage: the honesty label, the credit line and the "see it from Earth" button.

   The WebGL engine calls begin() once per frame and frame(slot, ...) while a deep-sky object is its target; a slot
   that is not asked for again is hidden. Everything written to the page goes through textContent. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const TYPES = { galaxy: 1, nebula: 1, cluster: 1 };
  const SUB = { galaxy: "gx", nebula: "en", cluster: "oc" };
  // The app's own list (MASTER_DSOS in index.html) has no rows in the OpenNGC table: its classes are written here.
  const APP_SUB = {
    M31: "gx", M33: "gx", M51: "gx", M81: "gx", M82: "gx", M87: "gx", M101: "gx", M104: "gx", LMC: "gx",
    M42: "en", M8: "en", M16: "cn", M20: "en", NGC3372: "en", NGC7000: "en", IC434: "dn", M1: "snr", M27: "pn", M57: "pn",
    M45: "oc", M44: "oc", M7: "oc", NGC869: "oc", M13: "gc", NGC5139: "gc",
  };
  const RADIUS = { ck: 2.0, orb: 1.1 }; // half of the longer picture side, in the units of the slot's parent
  const BAND = {
    ir: { vi: "ảnh hồng ngoại, màu quy ước", en: "infrared image, representative colours" },
    nir: { vi: "ảnh hồng ngoại, màu quy ước", en: "infrared image, representative colours" },
    uv: { vi: "ảnh tử ngoại, màu quy ước", en: "ultraviolet image, representative colours" },
  };
  const TXT = {
    earth: { vi: "🌍 Nhìn từ Trái Đất", en: "🌍 View from Earth" },
    illus: { vi: "Dựng theo loại {t}, minh hoạ", en: "Built from type {t}, illustrative" },
  };

  let cfg = { lang: () => "vi", earthView: () => {}, reducedMotion: () => false, base: "./assets/dso/", remoteBase: "./assets/dso/" };
  const slots = {};
  let box = null, labelEl = null, earthBtn = null, rows = null, rowsFrom = null, placedAt = 0;

  const key = (s) => String(s == null ? "" : s).replace(/\s+/g, "").toUpperCase();
  const has = (obj) => !!obj && !!TYPES[obj.type] && !obj.ourGalaxy;

  // Raw OpenNGC rows (and the extra ones), by every designation.
  function row(obj) {
    const data = global.SkyDsoData;
    if (!data) return null;
    const extra = global.SkyDsoExtra;
    if (rowsFrom !== data) {
      rowsFrom = data;
      rows = new Map();
      for (const src of [extra, data]) {
        if (!src) continue;
        for (const r of src.rows) {
          const o = {};
          src.fields.forEach((f, i) => { o[f] = r[i]; });
          for (const k of [o.id, o.m ? "M" + o.m : "", o.c ? "C" + o.c : "", o.ngc ? "NGC" + o.ngc : "", o.ic ? "IC" + o.ic : ""]) if (k) rows.set(key(k), o);
        }
      }
    }
    return rows.get(key(obj.id)) || (obj.catId && rows.get(key(obj.catId))) || null;
  }

  const photoOf = (obj) => {
    const p = global.SkyDsoPhotos;
    return p && obj ? p.get(obj.id) || (obj.catId ? p.get(obj.catId) : null) : null;
  };

  // What SkyDsoRender needs: the id of the picture (or of the object) and the shape from the catalogue.
  function describe(obj) {
    const r = row(obj) || {}, item = photoOf(obj), m = (item && item.morph) || {};
    const sub = obj.sub || r.sub || APP_SUB[key(obj.id)] || SUB[obj.type];
    return {
      id: item ? item.id : obj.id, sub, hubble: obj.hubble || r.hubble || (sub === "gx" ? m.type : "") || "",
      majAx: obj.majAx || r.majAx || m.maj || null, minAx: obj.minAx || r.minAx || m.min || null,
      pa: obj.pa != null ? obj.pa : r.pa != null ? r.pa : m.pa != null ? m.pa : null,
    };
  }

  const pick = (t) => (t ? t[cfg.lang() === "en" ? "en" : "vi"] : "");

  function overlay() {
    const doc = global.document, stage = doc && doc.getElementById("sky-stage");
    if (!stage) return null;
    if (box && box.parentNode === stage) return box;
    box = doc.createElement("div");
    box.id = "dso-info";
    box.className = "hidden";
    earthBtn = doc.createElement("button");
    earthBtn.type = "button";
    earthBtn.id = "dso-earthview";
    earthBtn.hidden = true;
    earthBtn.addEventListener("click", () => { for (const k of Object.keys(slots)) if (slots[k].used) cfg.earthView(k); });
    labelEl = doc.createElement("p");
    labelEl.id = "dso-label";
    box.append(earthBtn, labelEl);
    stage.appendChild(box);
    return box;
  }

  function holder(slot) {
    const b = overlay();
    if (!b) return null;
    let h = b.querySelector("#dso-credit-" + slot);
    if (!h) {
      h = global.document.createElement("div");
      h.id = "dso-credit-" + slot;
      h.className = "dso-credit-slot";
      b.appendChild(h);
    }
    return h;
  }

  // The overlay sits just above whatever sheet covers the lower part of the stage (or beside a side panel on PC).
  function place() {
    const doc = global.document, stage = box && box.parentNode;
    if (!stage) return;
    const now = global.performance.now();
    if (now - placedAt < 200) return;
    placedAt = now;
    const s = stage.getBoundingClientRect();
    let bottom = 4, left = 8, right = 8;
    for (const el of doc.querySelectorAll("#cockpit-controls, #orbit-controls, #guide-offer, #guide-bar")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.classList.contains("hidden") || r.top >= s.bottom) continue;
      if (r.left < s.left + s.width / 2 && r.right > s.left + s.width / 2) bottom = Math.max(bottom, s.bottom - r.top + 4);
      else if (r.left + r.width / 2 > s.left + s.width / 2) right = Math.max(right, s.right - r.left + 6);
      else left = Math.max(left, r.right - s.left + 6);
    }
    box.style.bottom = Math.min(bottom, s.height * 0.72) + "px";
    box.style.left = left + "px";
    box.style.right = right + "px";
  }

  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

  function paint(s) {
    if (!box) return;
    const st = s.state, info = s.info;
    let text = "";
    if (st) {
      if (!st.level) text = pick(TXT.illus).replace("{t}", info.hubble || pick({ vi: "thiên thể", en: "of object" }));
      else text = pick(st.label);
      if (st.level && BAND[info.band]) text += " · " + pick(BAND[info.band]);
    }
    setText(labelEl, text);
    setText(earthBtn, pick(TXT.earth));
    earthBtn.hidden = !st || Math.hypot(s.lon, s.lat) < 3;
  }

  // Once per rendered frame, before any frame(): slots not asked for in the last frame lose their overlay.
  function begin() {
    let any = false;
    for (const k of Object.keys(slots)) {
      const s = slots[k];
      if (s.wanted) { any = true; s.used = true; } else s.used = false;
      s.wanted = false;
      s.group.visible = false;
    }
    if (box) {
      box.classList.toggle("hidden", !any);
      for (const h of box.querySelectorAll(".dso-credit-slot")) {
        const s = slots[h.id.slice("dso-credit-".length)];
        h.hidden = !(s && s.used);
      }
    }
  }

  // o: { THREE, parent, camera, obj, ts (seconds), lowTier }
  function frame(slot, o) {
    const R = global.SkyDsoRender;
    if (!R) return false;
    let s = slots[slot];
    if (!s || s.parent !== o.parent) {
      if (s) { s.view.dispose(); s.parent.remove(s.group); }
      const group = new o.THREE.Group();
      o.parent.add(group);
      const view = R.create(o.THREE, group, {
        creditContainer: holder(slot), radius: RADIUS[slot], base: cfg.base, remoteBase: cfg.remoteBase,
        lowTier: o.lowTier, reducedMotion: cfg.reducedMotion(), trueDistance: true, // SKY-155: the volume needs the real distance
        nearGrow: slot === "ck" ? 0.3 : 0, // SKY-155: about 30% larger at cockpit arrival, eased in with the volume
      });
      s = slots[slot] = { parent: o.parent, group, view, id: null, info: null, state: null, lon: 0, lat: 0, used: false, wanted: false };
    }
    if (s.id !== o.obj.id) {
      s.id = o.obj.id;
      const d = describe(o.obj);
      const info = s.view.show(d);
      s.info = { id: info.id, hubble: d.sub === "gx" ? d.hubble : "", band: info.band, maxAngle: info.maxAngle, src: info.src, level: null, failed: false };
      const mine = s.info;
      info.ready.then((ok) => { if (!ok && info.src === "photo") mine.failed = true; });
      s.group.rotation.set(0, 0, -(info.heroRot || 0) * DEG);
    }
    s.wanted = true;
    s.group.visible = true;
    s.group.updateWorldMatrix(true, false);
    const dir = s.group.worldToLocal(o.camera.position.clone());
    // SKY-155: the projection tells how much of the screen the object fills (field of view and orientation).
    s.state = s.view.update(o.ts, dir, o.camera.projectionMatrix && o.camera.projectionMatrix.elements);
    if (s.state && s.state.level) s.info.level = s.state.level;
    const len = dir.length() || 1;
    s.lon = Math.atan2(dir.x, dir.z) / DEG;
    s.lat = Math.asin(Math.max(-1, Math.min(1, dir.y / len))) / DEG;
    overlay();
    box.classList.remove("hidden");
    const h = holder(slot);
    if (h) h.hidden = false;
    place();
    paint(s);
    return true;
  }

  /* With no finger down the camera eases back inside the turn limit of the object. lon/lat: the host's orbit angles
     (degrees, 0/0 = Earth's side). Returns the new pair, or null when nothing has to move. */
  function settle(slot, lonDeg, latDeg, dt) {
    const s = slots[slot];
    if (!s || !s.used || !global.THREE) return null;
    const lo = lonDeg * DEG, la = latDeg * DEG;
    const world = new global.THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
    const local = world.applyQuaternion(s.group.quaternion.clone().invert());
    const next = s.view.settle(local, dt);
    if (next === local) return null;
    next.applyQuaternion(s.group.quaternion).normalize();
    return { lon: Math.atan2(next.x, next.z) / DEG, lat: Math.asin(Math.max(-1, Math.min(1, next.y))) / DEG };
  }

  // For tests: what is on screen in a slot.
  function debug() {
    const k = Object.keys(slots).find((n) => slots[n].used);
    if (!k) return null;
    const s = slots[k], h = global.document.getElementById("dso-credit-" + k), a = h && h.querySelector("a.dso-credit");
    const r = a && a.getBoundingClientRect();
    return {
      slot: k, id: s.info.id, level: s.info.level, src: s.info.level ? "photo" : "morph", failed: s.info.failed,
      maxAngle: s.state && s.state.maxAngle != null ? s.state.maxAngle : s.info.maxAngle,
      volumeMix: s.state && s.state.volumeMix || 0, distance: s.state && s.state.D || 0, fill: s.state && s.state.fill || 0, // SKY-155: 0 = photograph, 1 = 3D volume
      theta: s.state ? s.state.angle : 0, label: labelEl ? labelEl.textContent : "",
      creditVisible: !!(r && r.width > 0 && r.height > 0), credit: a ? a.textContent : "",
    };
  }

  /* ---------- 2D dome and globe (SKY-129) ---------- */
  let sky = null;
  let drawn = new Map(); // picture id -> { id, x, y, r, w, alpha }

  // view: see SkyDsoSky. Call once per 2D frame before the symbols; view = null when no picture is to be drawn.
  function skyDraw(ctx, view, lowTier) {
    drawn = new Map();
    mayBuild = true;
    if (!view || !global.SkyDsoSky || !global.SkyDsoPhotos) return [];
    if (!sky) sky = global.SkyDsoSky.create({ base: null, lowTier, remoteBase: cfg.remoteBase === cfg.base ? null : cfg.remoteBase });
    const hits = sky.draw(ctx, view);
    for (const h of hits) drawn.set(h.id, h);
    return hits;
  }

  // The picture drawn this frame for a catalogue object, when it is big enough to stand in for its symbol.
  function pictured(obj) {
    if (!drawn.size) return null;
    const item = photoOf(obj), h = item && drawn.get(item.id);
    return h && h.w >= 24 ? h : null;
  }

  const skyStats = () => (sky ? sky.stats() : null);

  /* An object with no photograph for the flat sky (none, or sky:false) gets the shape of its class (DsoMorph.sprite):
     north up, east left, the real axis ratio and position angle. majorPx = its true major axis on screen. Widths go in
     steps so that zooming does not build a new picture every frame, and at most one new one is built per frame. */
  const built = new Set();
  let mayBuild = true;
  function sprite(obj, majorPx, moving) {
    const M = global.DsoMorph, item = photoOf(obj);
    if (!M || !has(obj) || (item && item.sky) || !(majorPx >= 14)) return null;
    const want = majorPx / (2 * M.FILL);
    const width = Math.min(192, Math.round(24 * Math.pow(1.3, Math.round(Math.log(want / 24) / Math.log(1.3)))));
    const d = describe(obj), k = d.id + "|" + width;
    if (!built.has(k)) {
      if (moving || !mayBuild) return null;
      mayBuild = false;
    }
    if (d.pa == null) d.minAx = null; // no angle in the catalogue: round, none is invented
    const canvas = M.sprite(M.classify(d), width);
    if (!canvas) return null;
    built.add(k);
    return { canvas, size: want };
  }

  const CLASS = {
    gx: ["Thiên hà", "Galaxy"], en: ["Tinh vân phát xạ", "Emission nebula"], cn: ["Cụm sao kèm tinh vân", "Cluster with nebula"],
    pn: ["Tinh vân hành tinh", "Planetary nebula"], snr: ["Tàn tích siêu tân tinh", "Supernova remnant"], rn: ["Tinh vân phản xạ", "Reflection nebula"],
    dn: ["Tinh vân tối", "Dark nebula"], oc: ["Cụm sao mở", "Open cluster"], gc: ["Cụm sao cầu", "Globular cluster"],
    ast: ["Nhóm sao", "Asterism"], sc: ["Đám mây sao", "Star cloud"],
  };
  const className = (obj) => { const c = CLASS[describe(obj).sub]; return c ? c[cfg.lang() === "en" ? 1 : 0] : ""; };

  function init(options) { cfg = Object.assign(cfg, options || {}); }

  global.SkyDsoApp = { init, sprite, className, skyDraw, pictured, skyStats, has, describe, photoOf, begin, frame, settle, debug };
})(typeof window !== "undefined" ? window : globalThis);
