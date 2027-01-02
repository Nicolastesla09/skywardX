/* SKY-177: the page that flies through a nebula: a slow flight of its own, or by hand. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, N = window.NebulaCloud, $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const LIST = window.NebulaList.LIST, low = Q.has("low") || matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) < 4; let lang = Q.get("lang") || store.get("skyward_lang_v1") || "vi"; if (lang !== "en") lang = "vi";
  const TX = { vi: { h: "Bay vào tinh vân", home: "Về SkywardX", load: "Đang dựng lớp khí & hạt sao…", fail: "Máy này không mở được cảnh 3D.", auto: "Tự bay", autoM16: "Bay xuyên qua", earthView: "Nhìn từ Trái Đất", ahead: "Giữ để bay tới", back: "Giữ để lùi", sound: "Âm thanh", eye: "Ẩn hoặc hiện các nút", where: (d, w, l) => `Cách tâm ${d} năm ánh sáng · cảnh rộng ${w} năm ánh sáng · cách Trái Đất ${l} năm ánh sáng`, note: "Màu và vân khí từ ảnh thật, chiều sâu minh hoạ. Chiều sâu là dựng thêm vì ta chỉ chụp được từ một phía.", noteM16: "Hình khối theo số liệu NASA, mặt sau là minh hoạ. Độ sáng đã tăng: ngoài đời khí loãng tới mức mắt thường gần như không thấy." },
    en: { h: "Fly into a nebula", home: "Back to SkywardX", load: "Building gas & star particles…", fail: "This device cannot open the 3D scene.", auto: "Fly by itself", autoM16: "Fly through", earthView: "Earth view", ahead: "Hold to fly ahead", back: "Hold to back away", sound: "Sound", eye: "Hide or show the buttons", where: (d, w, l) => `${d} light-years from the centre · the scene is ${w} light-years wide · ${l} light-years from Earth`, note: "Colours & filaments from real photo, illustrative depth. The depth is added because we can only photograph from one side.", noteM16: "Shape from NASA data; rear side is illustrative. Brightness is boosted: real gas is far too tenuous for the unaided eye." } };
  const X = () => TX[lang], num = (v, d) => v.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d, minimumFractionDigits: d }), put = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };
  const nightMode = Q.has("night"), reducedMode = Q.has("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (nightMode) document.body.classList.add("night-vision");
  const S = { cur: null, t: 0, auto: true, yaw: 0, pitch: 0, lookY: 0, lookP: 0, go: 0, v: 0, vel: new T.Vector3(), pos: new T.Vector3(0.02, 0.12, 2.08), frames: 0, ready: "", earthAnim: null }, sets = { back: new T.Scene(), front: new T.Scene(), gas: null, expo: 1, bloom: 0.1, fade: 0 }; let cam3 = null, m16Eng = null, cloud = null, soulObj = null, sky = null, pts = null, path = null, last = 0, slow = 0, count = 0, job = 0;
  const DUR_M16 = 90, DUR_STD = 95, HOME = 2.15;
  const curDur = () => (m16Eng ? DUR_M16 : DUR_STD);

  /* a soft chord and moving air, made here; space itself carries no sound */
  const Snd = { on: store.get("skyward_film_sound") !== "0", c: null,
    wake() { if (!this.on) return; if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination); this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 320; this.lp.connect(this.out); for (const [f, g] of [[55, 0.30], [82.4, 0.20], [110.3, 0.14], [164.6, 0.09], [246.9, 0.05]]) { const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), m = c.createGain(); o.type = "triangle"; o.frequency.value = f; a.gain.value = g; l.frequency.value = 0.03 + f * 0.0003; m.gain.value = g * 0.6; l.connect(m); m.connect(a.gain); o.connect(a); a.connect(this.lp); o.start(); l.start(); } const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = q; } const s = c.createBufferSource(); s.buffer = n; s.loop = true; this.air = c.createGain(); this.air.gain.value = 0.05; s.connect(this.air); this.air.connect(this.out); s.start(); },
    frame(inside, v) { const c = this.c; if (!c) return; const t = c.currentTime; this.out.gain.setTargetAtTime(this.on ? 0.30 : 0, t, 0.5); this.lp.frequency.setTargetAtTime(260 + 900 * inside, t, 0.8); this.air.gain.setTargetAtTime(0.05 + 0.25 * Math.min(1, v * 2), t, 0.4); } };

  /* the flight: in from the Earth's side, past the hot star, out through the far wall and round again */
  function route(sun, b) { const c = sun, s = c.x > 0 ? -1 : 1, V = (x, y, z) => new T.Vector3(x, y, z); return new T.CatmullRomCurve3([V(0, 0, HOME), V(s * 0.10, 0.04, 1.45), V(c.x + s * 0.36, c.y + 0.14, 0.85), V(c.x + s * 0.24, c.y + 0.10, c.z + 0.34), V(c.x - s * 0.18, c.y + 0.16, c.z + 0.08), V(c.x - s * 0.30, c.y - 0.12, c.z - 0.28), V(c.x + s * 0.30, c.y - 0.30, -0.62), V(s * b.x * 0.72, -b.y * 0.30, -0.30), V(s * b.x * 0.98, 0.04, 0.42), V(s * b.x * 0.85, 0.26, 1.15), V(s * 0.55, 0.15, 1.85)], true, "centripetal"); }
  const a1 = new T.Vector3(), a2 = new T.Vector3(), dir = new T.Vector3(), eu = new T.Euler(0, 0, 0, "YXZ"); let aim = null;
  function fly(dt) {
    const sunP = (soulObj || m16Eng) ? new T.Vector3(0, 0, 0) : cloud.sun, inside = () => K.ease(1.7, 0.45, S.pos.distanceTo(sunP)); let near = inside();
    if (m16Eng && S.earthAnim) {
      // Smooth glide back to exact Earth/Webb vantage (+Z)
      S.earthAnim.k = Math.min(1, S.earthAnim.k + (reducedMode ? 1 : dt * 1.15));
      const e = 1 - Math.pow(1 - S.earthAnim.k, 3);
      S.pos.lerpVectors(S.earthAnim.p0, new T.Vector3(0.02, 0.12, 2.08), e);
      S.yaw = K.mix(S.earthAnim.y0, 0, e);
      S.pitch = K.mix(S.earthAnim.pt0, 0, e);
      S.lookY = 0; S.lookP = 0; S.vel.set(0, 0, 0);
      if (S.earthAnim.k >= 1) S.earthAnim = null;
    } else if (S.auto) {
      const k = (S.t / curDur()) % 1; path.getPointAt(k, a1); path.getPointAt((k + 0.035) % 1, a2); S.v = K.mix(S.v, 0.12, dt); S.pos.copy(a1); near = inside(); dir.copy(a2).sub(a1).normalize();
      if (m16Eng) {
        // Keep the glowing 4 pillars heroically framed throughout ALL 90 s of the orbit & fly-through!
        const tgt = new T.Vector3(-0.04, 0.08 + 0.12 * Math.sin(k * Math.PI * 2), -0.05);
        a2.copy(tgt).sub(S.pos).normalize();
        dir.multiplyScalar(0.18).addScaledVector(a2, 0.82).normalize();
      } else {
        a2.copy(sunP).multiplyScalar(0.55); a2.z -= 0.12; a2.sub(S.pos); const l = a2.length(); a2.normalize(); dir.multiplyScalar(0.25 + 0.55 * near).addScaledVector(a2, K.ease(0.12, 0.6, l) * 2.1).normalize();
      }
      if (!aim) aim = dir.clone(); aim.lerp(dir, Math.min(1, dt * (m16Eng ? 1.15 : 0.9))).normalize(); S.yaw = Math.atan2(-aim.x, -aim.z); S.pitch = Math.asin(K.clamp(aim.y, -1, 1));
    } else if (m16Eng) {
      // SKY-269: Free 6-DOF flight inside M16 with soft inertia (NO lookAt(0,0,0), NO ORB_MIN_DIST = 1.03!)
      const top = 0.24 + 0.32 * (1 - near);
      eu.set(K.clamp(S.pitch + S.lookP, -1.52, 1.52), S.yaw + S.lookY, 0);
      dir.set(0, 0, -1).applyEuler(eu);
      const tgtVel = dir.clone().multiplyScalar(S.go * top);
      S.vel.lerp(tgtVel, Math.min(1, dt * 3.0));
      S.pos.addScaledVector(S.vel, dt);
      S.v = S.vel.length();
      // Only generous outer nebula boundary (no minimum radius clamp!)
      const r = S.pos.length(); if (r > 4.6) S.pos.multiplyScalar(4.6 / r);
      aim = null;
    } else {
      const top = 0.10 + 0.34 * (1 - near); S.v = K.mix(S.v, S.go * top, Math.min(1, dt * 2.2)); eu.set(S.pitch + S.lookP, S.yaw + S.lookY, 0); dir.set(0, 0, -1).applyEuler(eu); S.pos.addScaledVector(dir, S.v * dt); const r = S.pos.length(); if (r > 3.6) S.pos.multiplyScalar(3.6 / r); aim = null;
    }
    const c = m16Eng ? m16Eng.cam : cam3.cam;
    const earthRoll = m16Eng ? 0.42 * K.ease(1.05, 0.28, Math.abs(Math.atan2(S.pos.x, S.pos.z))) * K.ease(1.05, 1.60, Math.hypot(S.pos.x, S.pos.z)) : 0;
    c.position.copy(S.pos); c.quaternion.setFromEuler(eu.set(K.clamp(S.pitch + S.lookP, -1.55, 1.55), S.yaw + S.lookY, earthRoll));
    if (!m16Eng) { c.fov = innerHeight > innerWidth ? 68 : 52; c.near = 0.01; c.far = 50; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
    return near;
  }
  function numbers() { if (!S.cur) return; const n = S.cur, refP = (soulObj || m16Eng) ? new T.Vector3(0, 0, 0) : cloud.sun, d = S.pos.distanceTo(refP) * n.unit; put($("where"), X().where(num(d, d < 10 ? 1 : 0), num(n.unit * 2, n.unit < 5 ? 1 : 0), num(n.ly, 0))); }
  function draw(dt) {
    if (S.auto && !reducedMode) S.t += dt;
    const near = fly(dt);
    if (m16Eng) { m16Eng.render(m16Eng.cam.position, m16Eng.cam.quaternion, S.t); numbers(); return near; }
    { const b = K.ease(-0.1, -0.7, S.pos.z); sets.expo = soulObj ? K.mix(1.05, 0.92, near) : K.mix(1.15, 0.86, near) * (1 + 0.55 * b); } sets.fade = K.mix(sets.fade, 1, Math.min(1, dt * 1.6)); if (soulObj) soulObj.update(S.t, S.pos, cam3.H, false, dt); if (pts) pts.material.uniforms.uPx.value = cam3.H; cam3.draw(sets, S.t); return near;
  }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.06, (now - last) / 1000 || 0); last = now; if (!S.ready || document.hidden) return; const near = draw(dt); Snd.frame(near, Math.abs(S.v)); if (S.frames++ % 8 === 0) numbers(); slow = K.mix(slow || dt, dt, 0.05); S.ms = slow * 1000; if (!m16Eng && !Q.has("fixed") && ++count > 50) { if (slow > 0.031) { if (cam3.gasK > 0.42) { cam3.gasK *= 0.88; cam3.W = 0; size(); } else if (cloud.steps > 32) cloud.steps -= 8; else if (cam3.q > 0.45) { cam3.q *= 0.88; size(); } count = 0; } } }
  function size() { if (m16Eng) m16Eng.size(innerWidth, innerHeight); else if (cam3) cam3.size(innerWidth, innerHeight, devicePixelRatio || 1); }
  function names() { document.documentElement.lang = lang; document.title = X().h + " · SkywardX"; put($("lang"), lang === "en" ? "VI" : "EN"); $("lang").setAttribute("aria-label", lang === "en" ? "Tiếng Việt" : "English"); for (const k of ["home", "ahead", "back", "sound", "eye"]) { $(k).setAttribute("aria-label", X()[k]); $(k).title = X()[k]; } put($("auto"), m16Eng ? X().autoM16 : X().auto); $("auto").setAttribute("aria-pressed", String(S.auto)); const ev = $("earth-view"); if (ev) { ev.hidden = !m16Eng; put(ev, X().earthView); } $("sound").setAttribute("aria-pressed", String(Snd.on)); $("view").setAttribute("aria-label", X().h); put($("note"), m16Eng ? X().noteM16 : X().note);
    $("tabs").replaceChildren(...LIST.map((n) => { const b = document.createElement("button"); b.type = "button"; b.dataset.id = n.id; b.textContent = n.name[lang]; b.setAttribute("aria-current", String(S.cur === n)); b.onclick = () => { Snd.wake(); open(n.id); }; return b; })); const c = $("tabs").querySelector('[aria-current="true"]'); if (c) c.scrollIntoView({ block: "nearest", inline: "center" }); if (S.cur) { put($("info").querySelector("h1"), S.cur.full[lang]); put($("text"), S.cur.text[lang]); numbers(); } }
  function auto(on) { if (S.auto === on) return; S.auto = on; S.earthAnim = null; if (on) { let best = 0, d = 1e9; for (let i = 0; i < 200; i++) { const q = path.getPointAt(i / 200).distanceTo(S.pos); if (q < d) { d = q; best = i / 200; } } S.t = best * curDur(); S.lookY = S.lookP = 0; if (d > 0.3 && !m16Eng) sets.fade = 0; aim = null; } $("auto").setAttribute("aria-pressed", String(on)); }
  function goEarthView() {
    auto(false);
    if (!m16Eng) return;
    S.earthAnim = { p0: S.pos.clone(), y0: S.yaw + S.lookY, pt0: S.pitch + S.lookP, k: 0 };
  }
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function open(id) {
    const n = window.NebulaList.find(id) || LIST[0], my = ++job;
    // Separate WebGL2 context (M16 volume) vs WebGL1 FilmKit (other 5 untouched nebulae!)
    if ((n.id === "M16" && !m16Eng && cam3) || (n.id !== "M16" && m16Eng)) {
      const q = new URLSearchParams(location.search); q.set("id", n.id); location.replace("?" + q.toString()); return;
    }
    $("load").hidden = false; put($("load").firstElementChild, X().load); S.ready = "";
    try {
      // SKY-269: Dedicated NASA 2024 STL volumetric raymarcher strictly for M16!
      if (n.id === "M16" && window.SkyM16Vol && !Q.has("legacy")) {
        if (!m16Eng) {
          m16Eng = window.SkyM16Vol.createEngine(T, $("view"), { low, night: nightMode, reduced: reducedMode });
          await m16Eng.load("./assets/nebula/m16/");
        }
        if (my !== job) return;
        path = m16Eng.buildAutopilotRoute();
        S.cur = n;
        S.auto = !Q.has("earth") && !reducedMode;
        S.t = 0;
        S.pos.set(0.02, 0.12, 2.08);
        S.yaw = 0; S.pitch = 0; S.lookY = 0; S.lookP = 0; S.v = 0; S.vel.set(0, 0, 0);
        S.earthAnim = null;
        aim = new T.Vector3(0, 0, -1);
        const q = new URLSearchParams(location.search); q.set("id", n.id); history.replaceState(null, "", "?" + q);
        names();
        m16Eng.resetAccum();
        draw(0.001);
        $("load").hidden = true;
        S.ready = n.id;
        return;
      }
      if (!cam3) { cam3 = new K.Camera($("view"), low); cam3.gasK = low ? 0.5 : 0.62; size(); cam3.W = 0; size(); cloud = new N.Cloud(low); sky = K.stars(low ? 2500 : 4500, 12); sky.material.uniforms.uK.value = 0.55; sets.back.add(sky); }
      if (soulObj) { sets.front.remove(soulObj.group); soulObj.dispose(); soulObj = null; }
      if (pts) { sets.front.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; }
      const SA = window.SkyNebulaSoul;
      if (SA && SA.hasSoul(n.id)) {
        try {
          const sd = await SA.loadSoulData(n.id, { base: "./assets/nebula/soul/" });
          if (my !== job) return;
          soulObj = SA.createSoulObject(T, sd, { low });
          sets.gas = null;
          sets.front.add(soulObj.group);
          path = route(new T.Vector3(0, 0, 0), new T.Vector3(0.75, 0.75, 0.9));
          S.cur = n; S.auto = true; S.t = 0; S.pos.set(0, 0, 2.35); S.yaw = 0; S.pitch = 0; S.lookY = S.lookP = 0; S.v = 0; aim = new T.Vector3(0, 0, -1); sets.fade = 1; count = -40;
          const q = new URLSearchParams(location.search); q.set("id", n.id); history.replaceState(null, "", "?" + q); names(); draw(0.001); $("load").hidden = true; S.ready = n.id;
          return;
        } catch (err) { console.warn("Soul nebula fallback to cloud.js:", err); }
      }
      const pic = await img("./assets/dso/" + n.id + "-m.webp"); await new Promise((r) => setTimeout(r, 30)); if (my !== job) return;
      sets.gas = cloud;
      const B = cloud.build(cam3.r, pic, n); pts = N.stars(cloud, B, n); sets.front.add(pts); path = route(B.sun, B.box); S.cur = n; S.auto = true; S.t = 0; S.lookY = S.lookP = 0; S.v = 0; aim = null; sets.fade = 0; count = -40; const q = new URLSearchParams(location.search); q.set("id", n.id); history.replaceState(null, "", "?" + q); names(); draw(0.001); $("load").hidden = true; S.ready = n.id;
    } catch (e) { console.error(e); if (my === job) put($("load").firstElementChild, X().fail); }
  }

  /* hands: drag to look, hold to move, pinch or wheel to move */
  const V = $("view"), hold = new Map(); let gap = 0, wheel = 0; V.addEventListener("pointerdown", (e) => { Snd.wake(); hold.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; try { V.setPointerCapture(e.pointerId); } catch (_) {} });
  V.addEventListener("pointermove", (e) => { const p = hold.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (m16Eng && Math.hypot(dx, dy) > 1.5 && S.auto) auto(false); if (hold.size === 1) { const k = 1.6 / innerHeight; S.lookY += dx * k; S.lookP = K.clamp(S.lookP + dy * k, -1.5 - S.pitch, 1.5 - S.pitch); } else { const [a, b] = [...hold.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && Math.abs(g - gap) > 0.5) nudge((g - gap) / innerHeight * 2.2); gap = g; } });
  for (const k of ["pointerup", "pointercancel"]) V.addEventListener(k, (e) => { hold.delete(e.pointerId); gap = 0; });
  function nudge(d) { auto(false); eu.set(S.pitch + S.lookP, S.yaw + S.lookY, 0); if (m16Eng) { S.vel.addScaledVector(dir.set(0, 0, -1).applyEuler(eu), d * 2.2); } S.pos.addScaledVector(dir.set(0, 0, -1).applyEuler(eu), d); void wheel; }
  V.addEventListener("wheel", (e) => { e.preventDefault(); nudge(-K.clamp(e.deltaY, -120, 120) * (m16Eng ? 0.0014 : 0.0007)); }, { passive: false }); V.addEventListener("dblclick", () => { S.lookY = S.lookP = 0; });
  const down = new Set(), steer = () => { S.go = (down.has("f") ? 1 : 0) - (down.has("b") ? 1 : 0); $("ahead").classList.toggle("on", down.has("f")); $("back").classList.toggle("on", down.has("b")); if (S.go) auto(false); };
  for (const [id, k] of [["ahead", "f"], ["back", "b"]]) { const b = $(id); b.addEventListener("pointerdown", (e) => { Snd.wake(); try { b.setPointerCapture(e.pointerId); } catch (_) {} down.add(k); steer(); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => { down.delete(k); steer(); }); b.addEventListener("contextmenu", (e) => e.preventDefault()); }
  const KEYS = { KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b" }; addEventListener("keydown", (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS[e.code]) { e.preventDefault(); down.add(KEYS[e.code]); steer(); } else if (e.code === "KeyH" && !e.repeat) $("eye").click(); else if ((e.code === "Enter" || e.code === "Space") && !e.repeat && (document.activeElement === $("ahead") || document.activeElement === $("back"))) { down.add(document.activeElement.id === "ahead" ? "f" : "b"); steer(); } }); addEventListener("keyup", (e) => { if (KEYS[e.code]) down.delete(KEYS[e.code]); if (e.code === "Enter" || e.code === "Space") down.clear(); steer(); }); addEventListener("blur", () => { down.clear(); steer(); });
  $("auto").onclick = () => { Snd.wake(); auto(!S.auto); };
  if ($("earth-view")) $("earth-view").onclick = () => { Snd.wake(); goEarthView(); };
  $("sound").onclick = () => { Snd.on = !Snd.on; store.set("skyward_film_sound", Snd.on ? "1" : "0"); Snd.wake(); names(); }; $("eye").onclick = () => document.body.classList.toggle("clean"); $("lang").onclick = () => { lang = lang === "en" ? "vi" : "en"; store.set("skyward_lang_v1", lang); names(); };
  const home = () => { if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back(); else location.href = "./index.html"; }; $("home").onclick = home; window.SkyBack = { back() { if (document.body.classList.contains("clean")) document.body.classList.remove("clean"); else home(); return true; } };
  addEventListener("resize", size); document.addEventListener("visibilitychange", () => { if (Snd.c) { if (document.hidden) Snd.c.suspend(); else if (Snd.on) Snd.c.resume(); } });
  window.NEBULA = { S, open, sets, get DUR() { return curDur(); }, get path() { return path; }, get cam() { return cam3; }, get cloud() { return cloud; }, get soul() { return soulObj; }, get m16() { return m16Eng; }, auto, goEarthView, drawOne(dt) { return draw(dt || 0.016); }, setNight(on) { document.body.classList.toggle("night-vision", !!on); if (m16Eng) m16Eng.setNight(!!on); } }; names(); requestAnimationFrame(loop); open(Q.get("id") || "M16");
})();
