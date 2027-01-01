/* SKY-177: the page that flies through a nebula: a slow flight of its own, or by hand. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, N = window.NebulaCloud, $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const LIST = window.NebulaList.LIST, low = Q.has("low") || matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) < 4; let lang = Q.get("lang") || store.get("skyward_lang_v1") || "vi"; if (lang !== "en") lang = "vi";
  const TX = { vi: { h: "Bay vào tinh vân", home: "Về SkywardX", load: "Đang dựng khối khí…", fail: "Máy này không mở được cảnh 3D.", auto: "Tự bay", ahead: "Giữ để bay tới", back: "Giữ để lùi", sound: "Âm thanh", eye: "Ẩn hoặc hiện các nút", where: (d, w, l) => `Cách tâm ${d} năm ánh sáng · cảnh rộng ${w} năm ánh sáng · cách Trái Đất ${l} năm ánh sáng`, note: "Mô hình thể tích 3D dựng theo nghiên cứu thiên văn; màu nhìn từ Trái Đất đối chiếu theo ảnh thật ESO / ESA-Webb. Chiều sâu là dựng thêm, không phải ảnh chụp trực tiếp." },
    en: { h: "Fly into a nebula", home: "Back to SkywardX", load: "Building the gas…", fail: "This device cannot open the 3D scene.", auto: "Fly by itself", ahead: "Hold to fly ahead", back: "Hold to back away", sound: "Sound", eye: "Hide or show the buttons", where: (d, w, l) => `${d} light-years from the centre · the scene is ${w} light-years wide · ${l} light-years from Earth`, note: "3D volumetric model built from published astronomy research; Earth-view colours cross-checked against real ESO / ESA-Webb imagery. The depth is added as a research model, not photographed." } };
  const X = () => TX[lang], num = (v, d) => v.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d, minimumFractionDigits: d }), put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const S = { cur: null, t: 0, auto: true, yaw: 0, pitch: 0, lookY: 0, lookP: 0, go: 0, v: 0, pos: new T.Vector3(0, 0, 3), frames: 0, ready: "" }, sets = { back: new T.Scene(), front: new T.Scene(), gas: null, expo: 1, bloom: 0.1, fade: 0 }; let cam3 = null, cloud = null, svlObj = null, sky = null, pts = null, path = null, last = 0, slow = 0, count = 0, job = 0;
  const DUR = 95; let HOME = 3.05;

  /* a soft chord and moving air, made here; space itself carries no sound */
  const Snd = { on: store.get("skyward_film_sound") !== "0", c: null,
    wake() { if (!this.on) return; if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination); this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 320; this.lp.connect(this.out); for (const [f, g] of [[55, 0.30], [82.4, 0.20], [110.3, 0.14], [164.6, 0.09], [246.9, 0.05]]) { const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), m = c.createGain(); o.type = "triangle"; o.frequency.value = f; a.gain.value = g; l.frequency.value = 0.03 + f * 0.0003; m.gain.value = g * 0.6; l.connect(m); m.connect(a.gain); o.connect(a); a.connect(this.lp); o.start(); l.start(); } const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = q; } const s = c.createBufferSource(); s.buffer = n; s.loop = true; this.air = c.createGain(); this.air.gain.value = 0.05; s.connect(this.air); this.air.connect(this.out); s.start(); },
    frame(inside, v) { const c = this.c; if (!c) return; const t = c.currentTime; this.out.gain.setTargetAtTime(this.on ? 0.30 : 0, t, 0.5); this.lp.frequency.setTargetAtTime(260 + 900 * inside, t, 0.8); this.air.gain.setTargetAtTime(0.05 + 0.25 * Math.min(1, v * 2), t, 0.4); } };

  /* the flight: in from the Earth's side, past the hot star, out through the far wall and round again */
  function route(sun, b) {
    const c = sun, s = c.x > 0 ? -1 : 1, V = (x, y, z) => new T.Vector3(x, y, z);
    const pad = Math.max(b.x, b.y, b.z, 1.0);
    const h = HOME = (innerHeight > innerWidth ? 3.55 : 2.95) * (pad / 1.12);
    return new T.CatmullRomCurve3([V(0, 0.04, h), V(s * 0.22, 0.08, h * 0.80), V(c.x + s * 0.42, c.y + 0.14, h * 0.52), V(c.x + s * 0.30, c.y + 0.12, c.z + 0.42), V(c.x - s * 0.22, c.y + 0.16, c.z + 0.14), V(c.x - s * 0.36, c.y - 0.14, c.z - 0.32), V(c.x + s * 0.38, c.y - 0.30, -0.78), V(s * b.x * 0.85, -b.y * 0.28, -0.45), V(s * b.x * 1.18, 0.08, h * 0.32), V(s * b.x * 0.96, 0.26, h * 0.65), V(s * 0.55, 0.15, h * 0.90)], true, "centripetal");
  }
  const a1 = new T.Vector3(), a2 = new T.Vector3(), dir = new T.Vector3(), eu = new T.Euler(0, 0, 0, "YXZ"); let aim = null;
  function fly(dt) {
    const sunPos = svlObj ? new T.Vector3(0, 0.1, 0) : cloud.sun;
    const c = cam3.cam, inside = () => K.ease(1.7, 0.45, S.pos.distanceTo(sunPos)); let near = inside();
    if (S.auto) { const k = (S.t / DUR) % 1; path.getPointAt(k, a1); path.getPointAt((k + 0.035) % 1, a2); S.v = K.mix(S.v, 0.12, dt); S.pos.copy(a1); near = inside(); dir.copy(a2).sub(a1).normalize(); a2.copy(sunPos).multiplyScalar(0.55); a2.z -= 0.12; a2.sub(S.pos); const l = a2.length(); a2.normalize(); dir.multiplyScalar(0.25 + 0.55 * near).addScaledVector(a2, K.ease(0.12, 0.6, l) * 2.1).normalize(); if (!aim) aim = dir.clone(); aim.lerp(dir, Math.min(1, dt * 0.9)).normalize(); S.yaw = Math.atan2(-aim.x, -aim.z); S.pitch = Math.asin(K.clamp(aim.y, -1, 1)); }
    else { const top = 0.10 + 0.34 * (1 - near); S.v = K.mix(S.v, S.go * top, Math.min(1, dt * 2.2)); eu.set(S.pitch + S.lookP, S.yaw + S.lookY, 0); dir.set(0, 0, -1).applyEuler(eu); S.pos.addScaledVector(dir, S.v * dt); const r = S.pos.length(); if (r > 3.6) S.pos.multiplyScalar(3.6 / r); aim = null; }
    c.position.copy(S.pos); c.quaternion.setFromEuler(eu.set(K.clamp(S.pitch + S.lookP, -1.55, 1.55), S.yaw + S.lookY, 0)); c.fov = innerHeight > innerWidth ? 68 : 52; c.near = 0.01; c.far = 50; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return near;
  }
  function numbers() { if (!S.cur) return; const n = S.cur, sunPos = svlObj ? new T.Vector3(0, 0.1, 0) : cloud.sun, d = S.pos.distanceTo(sunPos) * n.unit; put($("where"), X().where(num(d, d < 10 ? 1 : 0), num(n.unit * 2, n.unit < 5 ? 1 : 0), num(n.ly, 0))); }
  function draw(dt) { if (S.auto) S.t += dt; const near = fly(dt); { const b = K.ease(-0.1, -0.7, S.pos.z); sets.expo = K.mix(1.15, 0.86, near) * (1 + 0.55 * b); } sets.fade = K.mix(sets.fade, 1, Math.min(1, dt * 1.6)); if (svlObj) svlObj.update(cam3.cam, S.t, cam3.H, 0); else if (pts) pts.material.uniforms.uPx.value = cam3.H; cam3.draw(sets, S.t); return near; }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.06, (now - last) / 1000 || 0); last = now; if (!S.ready || document.hidden) return; const near = draw(dt); Snd.frame(near, Math.abs(S.v)); if (S.frames++ % 8 === 0) numbers(); slow = K.mix(slow || dt, dt, 0.05); S.ms = slow * 1000; if (!Q.has("fixed") && ++count > 50) { if (slow > 0.031) { /* the gas costs most: first a coarser gas, then fewer steps, last a coarser picture */ if (cam3.gasK > 0.42) { cam3.gasK *= 0.88; cam3.W = 0; size(); } else if (cloud.steps > 32) cloud.steps -= 8; else if (cam3.q > 0.45) { cam3.q *= 0.88; size(); } count = 0; } } }
  function size() { if (cam3) cam3.size(innerWidth, innerHeight, devicePixelRatio || 1); }
  function names() { document.documentElement.lang = lang; document.title = X().h + " · SkywardX"; put($("lang"), lang === "en" ? "VI" : "EN"); $("lang").setAttribute("aria-label", lang === "en" ? "Tiếng Việt" : "English"); for (const k of ["home", "ahead", "back", "sound", "eye"]) { $(k).setAttribute("aria-label", X()[k]); $(k).title = X()[k]; } put($("auto"), X().auto); $("auto").setAttribute("aria-pressed", String(S.auto)); $("sound").setAttribute("aria-pressed", String(Snd.on)); $("view").setAttribute("aria-label", X().h); put($("note"), X().note);
    $("tabs").replaceChildren(...LIST.map((n) => { const b = document.createElement("button"); b.type = "button"; b.dataset.id = n.id; b.textContent = n.name[lang]; b.setAttribute("aria-current", String(S.cur === n)); b.onclick = () => { Snd.wake(); open(n.id); }; return b; })); const c = $("tabs").querySelector('[aria-current="true"]'); if (c) c.scrollIntoView({ block: "nearest", inline: "center" }); if (S.cur) { put($("info").querySelector("h1"), S.cur.full[lang]); put($("text"), S.cur.text[lang]); numbers(); } }
  function auto(on) { if (S.auto === on) return; S.auto = on; if (on) { /* join the route at its nearest point */ let best = 0, d = 1e9; for (let i = 0; i < 200; i++) { const q = path.getPointAt(i / 200).distanceTo(S.pos); if (q < d) { d = q; best = i / 200; } } S.t = best * DUR; S.lookY = S.lookP = 0; if (d > 0.3) sets.fade = 0; aim = null; } $("auto").setAttribute("aria-pressed", String(on)); }
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function open(id) {
    const n = window.NebulaList.find(id) || LIST[0], my = ++job; $("load").hidden = false; put($("load").firstElementChild, X().load); S.ready = "";
    try {
      if (!cam3) { cam3 = new K.Camera($("view"), low); cam3.gasK = low ? 0.5 : 0.62; size(); cam3.W = 0; size(); sky = K.stars(low ? 2500 : 4500, 12); sky.material.uniforms.uK.value = 0.55; sets.back.add(sky); }
      if (svlObj) { sets.front.remove(svlObj.group); svlObj.dispose(); svlObj = null; }
      if (pts) { sets.front.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; }
      const V = window.SkyNebulaVol;
      if (V && V.hasVolume(n.id)) {
        const svl = await V.loadVolume(n.id, { base: "./assets/nebula/", low });
        if (my !== job) return;
        svlObj = V.createVolumeObject(T, svl, { low, linearOut: true, pxHeight: cam3.H || 768 });
        sets.front.add(svlObj.group);
        sets.gas = null;
        cloud = { sun: new T.Vector3(0, 0.1, 0), steps: low ? 56 : 96 };
        path = route(new T.Vector3(0, 0.15, 0.08), new T.Vector3(svl.halfX, svl.halfY, svl.halfZ));
      } else {
        const pic = await img("./assets/dso/" + n.id + "-m.webp"); await new Promise((r) => setTimeout(r, 30)); if (my !== job) return;
        if (!cloud || !cloud.build) cloud = new N.Cloud(low);
        sets.gas = cloud;
        const B = cloud.build(cam3.r, pic, n);
        pts = N.stars(cloud, B, n); sets.front.add(pts); path = route(B.sun, B.box);
      }
      S.cur = n; S.auto = true; S.t = 0; S.lookY = S.lookP = 0; S.v = 0; aim = null; sets.fade = 0; count = -40; const q = new URLSearchParams(location.search); q.set("id", n.id); history.replaceState(null, "", "?" + q); names(); draw(0.001); $("load").hidden = true; S.ready = n.id;
    } catch (e) { console.error(e); if (my === job) put($("load").firstElementChild, X().fail); }
  }

  /* hands: drag to look, hold to move, pinch or wheel to move */
  const V = $("view"), hold = new Map(); let gap = 0, wheel = 0; V.addEventListener("pointerdown", (e) => { Snd.wake(); hold.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; try { V.setPointerCapture(e.pointerId); } catch (_) {} });
  V.addEventListener("pointermove", (e) => { const p = hold.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (hold.size === 1) { const k = 1.6 / innerHeight; S.lookY += dx * k; S.lookP = K.clamp(S.lookP + dy * k, -1.5 - S.pitch, 1.5 - S.pitch); } else { const [a, b] = [...hold.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && Math.abs(g - gap) > 0.5) nudge((g - gap) / innerHeight * 2.2); gap = g; } });
  for (const k of ["pointerup", "pointercancel"]) V.addEventListener(k, (e) => { hold.delete(e.pointerId); gap = 0; });
  function nudge(d) { auto(false); eu.set(S.pitch + S.lookP, S.yaw + S.lookY, 0); S.pos.addScaledVector(dir.set(0, 0, -1).applyEuler(eu), d); void wheel; }
  V.addEventListener("wheel", (e) => { e.preventDefault(); nudge(-K.clamp(e.deltaY, -120, 120) * 0.0007); }, { passive: false }); V.addEventListener("dblclick", () => { S.lookY = S.lookP = 0; });
  const down = new Set(), steer = () => { S.go = (down.has("f") ? 1 : 0) - (down.has("b") ? 1 : 0); $("ahead").classList.toggle("on", down.has("f")); $("back").classList.toggle("on", down.has("b")); if (S.go) auto(false); };
  for (const [id, k] of [["ahead", "f"], ["back", "b"]]) { const b = $(id); b.addEventListener("pointerdown", (e) => { Snd.wake(); try { b.setPointerCapture(e.pointerId); } catch (_) {} down.add(k); steer(); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => { down.delete(k); steer(); }); b.addEventListener("contextmenu", (e) => e.preventDefault()); }
  const KEYS = { KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b" }; addEventListener("keydown", (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS[e.code]) { e.preventDefault(); down.add(KEYS[e.code]); steer(); } else if (e.code === "KeyH" && !e.repeat) $("eye").click(); else if ((e.code === "Enter" || e.code === "Space") && !e.repeat && (document.activeElement === $("ahead") || document.activeElement === $("back"))) { down.add(document.activeElement.id === "ahead" ? "f" : "b"); steer(); } }); addEventListener("keyup", (e) => { if (KEYS[e.code]) down.delete(KEYS[e.code]); if (e.code === "Enter" || e.code === "Space") down.clear(); steer(); }); addEventListener("blur", () => { down.clear(); steer(); });
  $("auto").onclick = () => { Snd.wake(); auto(!S.auto); }; $("sound").onclick = () => { Snd.on = !Snd.on; store.set("skyward_film_sound", Snd.on ? "1" : "0"); Snd.wake(); names(); }; $("eye").onclick = () => document.body.classList.toggle("clean"); $("lang").onclick = () => { lang = lang === "en" ? "vi" : "en"; store.set("skyward_lang_v1", lang); names(); };
  const infoT = $("infoToggle"); if (infoT) infoT.onclick = () => { const on = $("info").classList.toggle("open"); infoT.setAttribute("aria-expanded", String(on)); infoT.textContent = on ? (lang === "en" ? "Hide" : "Thu gọn") : (lang === "en" ? "Info" : "Thông tin"); };
  const home = () => { if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back(); else location.href = "./index.html"; }; $("home").onclick = home; window.SkyBack = { back() { if (document.body.classList.contains("clean")) document.body.classList.remove("clean"); else home(); return true; } };
  addEventListener("resize", size); document.addEventListener("visibilitychange", () => { if (Snd.c) { if (document.hidden) Snd.c.suspend(); else if (Snd.on) Snd.c.resume(); } });
  const infoT2 = $("infoToggle"); if (infoT2) infoT2.textContent = $("info").classList.contains("open") ? (lang === "en" ? "Hide" : "Thu gọn") : (lang === "en" ? "Info" : "Thông tin");
  window.NEBULA = { S, open, sets, DUR, get cam() { return cam3; }, get cloud() { return cloud; } }; names(); requestAnimationFrame(loop); open(Q.get("id") || "M42");
})();
