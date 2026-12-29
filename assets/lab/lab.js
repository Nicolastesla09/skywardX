/* SKY-200: The lab shell — 6 experiments, silky damped camera, hysteresis quality guard (floor 0.72),
   sRGB customDraw support for Point Nemo, keyboard forwarding, and bilingual VI/EN audio narration bar. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, FX = window.LabFX, $ = (id) => document.getElementById(id);
  const Q = new URLSearchParams(location.search);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} },
  };
  // Order: drop, orbit, hole, dyson, worm, fast
  const LIST = [
    window.LabGround[0],
    window.LabGround[1],
    window.LabBent[0],
    window.LabDyson,
    window.LabBent[1],
    window.LabCosmosFlight,
  ].filter(Boolean);

  const low = Q.has("low") || matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) < 4;
  let lang = Q.get("lang") || store.get("skyward_lang_v1") || "vi";
  if (lang !== "en") lang = "vi";

  const TX = {
    vi: { h: "Thí nghiệm", home: "Về SkywardX", load: "Đang dựng thí nghiệm…", fail: "Máy này không mở được cảnh 3D.", fold: "Thu gọn hoặc mở bảng", mod: "Tính theo công thức thật", hyp: "Giả thuyết", pause: "Tạm dừng", play: "Tiếp tục", mute: "Tắt tiếng", unmute: "Bật tiếng", close: "Đóng" },
    en: { h: "Experiments", home: "Back to SkywardX", load: "Setting up the experiment…", fail: "This device cannot open the 3D scene.", fold: "Fold or open the panel", mod: "Computed from the real formulas", hyp: "Hypothesis", pause: "Pause", play: "Resume", mute: "Mute", unmute: "Unmute", close: "Close" },
  };
  const X = () => TX[lang];
  const say = (o) => (o == null ? "" : typeof o === "string" ? o : o[lang]);
  const num = (v, d) => (Number.isFinite(v) ? v : 0).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });

  const S = { yaw: 0, pitch: 0, zoom: 1, yawCur: 0, pitchCur: 0, zoomCur: 1, cur: null, set: null, t: 0, frames: 0 };
  let cam3 = null, last = 0, slow = 0, badFrames = 0, goodFrames = 0, job = 0;

  const Snd = {
    c: null,
    wake() {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A || store.get("skyward_film_sound") === "0") return;
      if (this.c) { this.c.resume(); return; }
      this.c = new A();
    },
    tone(a, b, v, l, type) {
      const c = this.c; if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(a, t);
      o.frequency.exponentialRampToValueAtTime(b, t + l);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + l);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + l + 0.05);
    },
    thud(k) { this.tone(130, 34, 0.5 * k, 0.45); },
    whoosh() { this.tone(180, 620, 0.06, 0.5, "triangle"); },
  };

  function updateNarrationBar(ns) {
    const box = $("narration");
    if (!ns || !ns.active) { box.hidden = true; return; }
    box.hidden = false;
    $("nar-step").textContent = `${ns.speakingLang === "en" ? "EN" : "VI"} · ${ns.index + 1}/${ns.total}`;
    $("nar-text").textContent = ns.text || "";
    ["vi", "en", "both"].forEach((m) => {
      $("nar-" + m).setAttribute("aria-pressed", String(ns.mode === m));
    });
    $("nar-pause").textContent = ns.paused ? "▶" : "⏸";
    $("nar-pause").setAttribute("aria-label", ns.paused ? X().play : X().pause);
    $("nar-mute").textContent = ns.muted ? "🔇" : "🔊";
    $("nar-mute").setAttribute("aria-label", ns.muted ? X().unmute : X().mute);
  }

  const narration = window.LabNarration
    ? window.LabNarration.createEngine({
      sound: Snd,
      onState: (ns) => { updateNarrationBar(ns); if (S.set && ns.scriptId === (S.cur && S.cur.id)) panel(); },
      onChapter: (ch) => { if (S.set && typeof S.set.onChapter === "function") S.set.onChapter(ch); },
    })
    : null;

  $("nar-vi").onclick = () => narration && narration.setMode("vi");
  $("nar-en").onclick = () => narration && narration.setMode("en");
  $("nar-both").onclick = () => narration && narration.setMode("both");
  $("nar-mute").onclick = () => narration && narration.setMuted(!narration.state.muted);
  $("nar-pause").onclick = () => narration && narration.togglePause();
  $("nar-close").onclick = () => narration && narration.stop();

  const ctx = {
    inv: { value: new T.Matrix4() },
    low,
    sound: Snd,
    narration,
    say,
    lang: () => lang,
    refresh: (light) => { if (light) numbers(); else panel(); },
  };

  /* Smooth damped camera controller */
  const atCur = new T.Vector3(), atTgt = new T.Vector3();
  const eu = new T.Euler(), tmp = new T.Vector3(), rot = new T.Matrix4();
  const tall = () => innerHeight > innerWidth;
  let camDistCur = 12, camFovCur = 46, camSnap = true, lastDt = 0.016;

  function view(v) {
    const c = cam3.cam, w = innerWidth, h = innerHeight;
    const targetFov = Math.min(100, v.fov * (tall() ? 1.18 : 1) * (v.look ? Math.sqrt(S.zoomCur) : 1));
    camFovCur = camSnap ? targetFov : FX.damp(camFovCur, targetFov, 7, lastDt);
    c.fov = camFovCur;
    c.near = 0.05;
    c.far = 2000;
    const box = $("panel").getBoundingClientRect();
    if (tall()) c.setViewOffset(w, h, 0, Math.round(Math.min(box.height, h * 0.5) / 2 - 22), w, h);
    else c.setViewOffset(w, h, Math.round((w - box.left) / 2), v.look ? 0 : -14, w, h);

    if (v.look) {
      c.position.set(0, 0, 0);
      c.quaternion.setFromEuler(eu.set(K.clamp(v.pitch + S.pitchCur, -1.5, 1.5), v.yaw + S.yawCur, 0, "YXZ"));
    } else {
      const free = tall() ? w / Math.max(120, h - Math.min(box.height, h * 0.5)) : Math.max(180, box.left) / h;
      const targetDist = K.clamp(v.dist * S.zoomCur * Math.min(2.1, Math.max(1, 1.25 / free) * (tall() ? 1.25 : 1)), v.min, v.max);
      atTgt.set(v.at[0], v.at[1], v.at[2]);
      if (camSnap) {
        atCur.copy(atTgt);
        camDistCur = targetDist;
      } else {
        atCur.x = FX.damp(atCur.x, atTgt.x, 7.5, lastDt);
        atCur.y = FX.damp(atCur.y, atTgt.y, 7.5, lastDt);
        atCur.z = FX.damp(atCur.z, atTgt.z, 7.5, lastDt);
        camDistCur = FX.damp(camDistCur, targetDist, 7.5, lastDt);
      }
      const p = K.clamp(v.pitch + S.pitchCur, v.floor != null ? -0.2 : -1.5, 1.5);
      const y = v.yaw + S.yawCur;
      c.position.set(
        atCur.x + camDistCur * Math.sin(y) * Math.cos(p),
        atCur.y + camDistCur * Math.sin(p),
        atCur.z + camDistCur * Math.cos(y) * Math.cos(p)
      );
      if (v.floor != null) c.position.y = Math.max(v.floor, c.position.y);
      c.lookAt(atCur);
    }
    camSnap = false;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    rot.copy(c.matrixWorldInverse).setPosition(0, 0, 0);
    ctx.inv.value.multiplyMatrices(c.projectionMatrix, rot).invert();
  }

  const tags = [];
  function labels() {
    const list = (S.set && S.set.labels) || [];
    while (tags.length < list.length) {
      const e = document.createElement("span");
      e.className = "tag";
      $("tags").appendChild(e);
      tags.push(e);
    }
    const box = $("panel").getBoundingClientRect();
    const used = [];
    tags.forEach((e, i) => {
      const l = list[i];
      if (!l) { e.hidden = true; return; }
      tmp.copy(l[0]); tmp.y += l[1]; tmp.project(cam3.cam);
      const x = (tmp.x * 0.5 + 0.5) * innerWidth, y0 = (0.5 - tmp.y * 0.5) * innerHeight;
      let y = y0;
      const ok = tmp.z < 1 && x > 30 && x < innerWidth - 40 && y > 62 && !(x > box.left - 44 && x < box.right && y > box.top - 28 && y < box.bottom);
      e.hidden = !ok;
      if (ok) {
        while (used.some((u) => Math.abs(u[0] - x) < 160 && Math.abs(u[1] - y) < 26)) y -= 26;
        used.push([x, y]);
        const s = say(l[2]);
        if (e.textContent !== s) e.textContent = s;
        e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    });
  }

  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  function numbers() {
    if (!S.set) return;
    const r = S.set.read(num);
    put($("big"), say(r.big));
    put($("why"), say(r.why));
    const box = $("lines"), key = r.lines.length;
    if (box.childElementCount !== key * 2) {
      box.replaceChildren(...r.lines.flatMap(() => [document.createElement("dt"), document.createElement("dd")]));
    }
    r.lines.forEach(([a, b], i) => {
      const d = box.children[i * 2];
      put(d, say(a));
      d.className = b ? "" : "all";
      put(box.children[i * 2 + 1], b);
    });
    if (typeof S.set.updateHud === "function") S.set.updateHud(num, S.t);
  }

  let shape = "";
  function panel() {
    if (!S.set) return;
    const C = S.set.controls();
    const key = lang + S.cur.id + C.map((c) => c.type + (c.proOnly ? "P" : "") + (c.options ? c.options.map((o) => o[0]).join() : "")).join("|");
    const box = $("ctl");
    put($("kind"), X()[S.cur.kind]);
    $("kind").className = S.cur.kind;
    if (key !== shape) {
      shape = key;
      box.replaceChildren();
      let acts = null;
      for (const c of C) {
        if (c.type === "btn") {
          if (!acts) { acts = document.createElement("div"); acts.className = "acts"; box.append(acts); }
          const b = document.createElement("button"); b.type = "button";
          if (c.main) b.className = "main";
          if (c.proOnly) b.classList.add("ux-advanced-only");
          acts.append(b); c.el = b; continue;
        }
        acts = null;
        if (c.type === "specs") {
          const card = document.createElement("div");
          card.className = "spec-card" + (c.proOnly ? " ux-advanced-only" : "");
          const sum = document.createElement("p"); sum.className = "spec-summary";
          const grid = document.createElement("div"); grid.className = "spec-grid ux-advanced-only";
          card.append(sum, grid);
          box.append(card); c.el = card; continue;
        }
        const d = document.createElement(c.type === "check" ? "label" : "div");
        d.className = (c.type === "check" ? "chk" : "row") + (c.proOnly ? " ux-advanced-only" : "");
        if (c.type === "check") {
          const i = document.createElement("input"), s = document.createElement("span");
          i.type = "checkbox"; d.append(i, s);
        } else {
          const s = document.createElement("span"), a = document.createElement("i"), b = document.createElement("b");
          a.style.fontStyle = "normal"; s.append(a, b); d.append(s);
          if (c.type === "range") {
            const i = document.createElement("input"); i.type = "range"; i.min = c.min; i.max = c.max; i.step = c.step; d.append(i);
          } else {
            const o = document.createElement("div"); o.className = "opts"; o.setAttribute("role", "group");
            for (const [v] of c.options) {
              const b2 = document.createElement("button"); b2.type = "button"; b2.dataset.v = v; o.append(b2);
            }
            d.append(o);
          }
        }
        box.append(d); c.el = d;
      }
      box.__els = C.map((c) => c.el);
    }
    C.forEach((c, i) => {
      const e = box.__els[i], done = () => { panel(); };
      if (c.type === "btn") {
        put(e, say(c.label));
        e.onclick = () => { Snd.wake(); c.act(); done(); };
      } else if (c.type === "specs") {
        const data = c.get(num);
        put(e.firstChild, say(data.summary));
        const grid = e.lastChild;
        const cells = data.cells || [];
        if (grid.childElementCount !== cells.length) {
          grid.replaceChildren(...cells.map(() => {
            const cell = document.createElement("div");
            cell.className = "spec-cell";
            cell.append(document.createElement("small"), document.createElement("b"));
            return cell;
          }));
        }
        cells.forEach(([lbl, val], k) => {
          put(grid.children[k].firstChild, say(lbl));
          put(grid.children[k].lastChild, val);
        });
      } else if (c.type === "check") {
        const q = e.firstChild; q.checked = c.get(); q.disabled = !!c.off;
        put(e.lastChild, say(c.label));
        q.onchange = () => { c.set(q.checked); done(); };
      } else {
        put(e.firstChild.firstChild, say(c.label));
        if (c.type === "range") {
          const q = e.lastChild;
          if (document.activeElement !== q || Math.abs(q.value - c.get()) > c.step) q.value = c.get();
          q.disabled = !!c.off;
          const s = c.fmt(c.get(), num);
          put(e.firstChild.lastChild, s);
          q.setAttribute("aria-label", say(c.label));
          q.setAttribute("aria-valuetext", s);
          q.oninput = () => { c.set(+q.value); done(); };
        } else {
          e.lastChild.setAttribute("aria-label", say(c.label));
          [...e.lastChild.children].forEach((b, k) => {
            put(b, say(c.options[k][1]));
            b.setAttribute("aria-pressed", String(c.get() === c.options[k][0]));
            b.onclick = () => { Snd.wake(); c.set(c.options[k][0]); done(); };
          });
        }
      }
    });
    numbers();
  }

  function draw(dt) {
    lastDt = dt;
    S.t += dt;
    S.yawCur = FX.damp(S.yawCur, S.yaw, 12, dt);
    S.pitchCur = FX.damp(S.pitchCur, S.pitch, 12, dt);
    S.zoomCur = FX.damp(S.zoomCur, S.zoom, 10, dt);

    if (S.set.customDraw && S.set.customDraw(cam3, dt, S.t)) {
      labels();
      return;
    }
    S.set.frame(dt, S.t, view, cam3.cam);
    cam3.draw(S.set, S.t);
    labels();
  }

  // Hysteresis adaptive quality guard with sharp floor 0.72 (never degrades to blocky 0.4!)
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!S.set || document.hidden) return;
    draw(dt);
    if (S.frames++ % 3 === 0) numbers();
    slow = K.mix(slow || dt, dt, 0.05);
    if (!Q.has("fixed")) {
      if (slow > 0.045) {
        badFrames++; goodFrames = 0;
        if (badFrames > 60 && cam3.q > 0.72) {
          cam3.q = Math.max(0.72, cam3.q * 0.90);
          badFrames = 0; size();
        }
      } else if (slow < 0.019) {
        goodFrames++; badFrames = 0;
        if (goodFrames > 90 && cam3.q < 1.0) {
          cam3.q = Math.min(1.0, cam3.q * 1.08);
          goodFrames = 0; size();
        }
      } else {
        badFrames = goodFrames = 0;
      }
    }
    S.ms = slow * 1000;
  }

  function size() {
    if (cam3) cam3.size(innerWidth, innerHeight, devicePixelRatio || 1);
  }

  function names() {
    document.documentElement.lang = lang;
    document.title = X().h + " · SkywardX";
    put($("lang"), lang === "en" ? "VI" : "EN");
    $("lang").setAttribute("aria-label", lang === "en" ? "Tiếng Việt" : "English");
    for (const [id, k] of [["home", "home"], ["fold", "fold"]]) {
      $(id).setAttribute("aria-label", X()[k]);
      $(id).title = X()[k];
    }
    $("nar-close").setAttribute("aria-label", X().close);
    $("view").setAttribute("aria-label", S.cur ? say(S.cur.name) : X().h);
    $("tabs").replaceChildren(...LIST.map((e) => {
      const b = document.createElement("button"), s = document.createElement("span");
      b.type = "button"; b.dataset.exp = e.id;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${e.icon}"/></svg>`;
      s.textContent = say(e.name);
      b.append(s);
      b.setAttribute("aria-label", say(e.name));
      b.setAttribute("aria-current", String(S.cur === e));
      b.onclick = () => { Snd.wake(); open(e.id); };
      return b;
    }));
    const c = $("tabs").querySelector('[aria-current="true"]');
    if (c) c.scrollIntoView({ block: "nearest", inline: "center" });
    shape = "";
    panel();
  }

  async function open(id, init) {
    const e = LIST.find((x) => x.id === id) || LIST[0], my = ++job;
    if (S.set && typeof S.set.onLeave === "function") S.set.onLeave();
    if (narration) narration.stop();
    const isOrbit = e.id === "orbit";
    if ($("flight-hud")) $("flight-hud").hidden = !isOrbit;
    if ($("orbit-pip")) $("orbit-pip").hidden = !isOrbit;
    document.body.classList.toggle("has-flight-hud", isOrbit);
    $("load").hidden = false;
    put($("load").firstElementChild, X().load);
    S.set = null;
    await new Promise((r) => setTimeout(r, 20));
    try {
      if (!cam3) {
        cam3 = new K.Camera($("view"), low);
        cam3.q = low ? 0.85 : 1.0;
        size();
      }
      const s = e.made || (e.made = e.build(ctx));
      if (init) init(s);
      await s.ready;
      if (my !== job) return;
      S.cur = e; S.set = s;
      S.yaw = S.pitch = S.yawCur = S.pitchCur = 0;
      S.zoom = S.zoomCur = 1;
      camSnap = true; badFrames = goodFrames = 0;
      const q = new URLSearchParams(location.search);
      q.set("exp", e.id);
      history.replaceState(null, "", "?" + q);
      names();
      draw(0.001);
      $("load").hidden = true;
      S.ready = e.id;
    } catch (x) {
      console.error(x);
      if (my === job) put($("load").firstElementChild, X().fail);
    }
  }

  /* Pointer & keyboard input handling */
  const pts = new Map(), V = $("view"), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3();
  let gap = 0, aim = null;
  const onPlane = (e) => {
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam3.cam);
    return ray.ray.intersectPlane(plane, hit);
  };
  V.addEventListener("pointerdown", (e) => {
    Snd.wake();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    gap = 0;
    try { V.setPointerCapture(e.pointerId); } catch (_) {}
    aim = null;
    if (S.set && S.set.drag && pts.size === 1) {
      for (const l of S.set.labels) {
        tmp.copy(l[0]).project(cam3.cam);
        if (Math.hypot((tmp.x * 0.5 + 0.5) * innerWidth - e.clientX, (0.5 - tmp.y * 0.5) * innerHeight - e.clientY) < 46) aim = e.pointerId;
      }
    }
  });
  V.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    p[0] = e.clientX; p[1] = e.clientY;
    if (aim === e.pointerId) { if (onPlane(e)) S.set.drag(hit.x, hit.y); return; }
    if (pts.size === 1) { S.yaw -= dx * 0.0052; S.pitch = K.clamp(S.pitch + dy * 0.0042, -1.5, 1.5); }
    else {
      const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) S.zoom = K.clamp(S.zoom * gap / g, 0.35, 2.5);
      gap = g;
    }
  });
  for (const n of ["pointerup", "pointercancel"]) V.addEventListener(n, (e) => { pts.delete(e.pointerId); gap = 0; aim = null; });
  V.addEventListener("wheel", (e) => {
    e.preventDefault();
    S.zoom = K.clamp(S.zoom * Math.exp(K.clamp(e.deltaY, -120, 120) * 0.0011), 0.35, 2.5);
  }, { passive: false });
  V.addEventListener("dblclick", () => { S.yaw = S.pitch = 0; S.zoom = 1; });

  addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) return;
    if (S.set && typeof S.set.onKey === "function") {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      S.set.onKey(e.code, true);
    }
  });
  addEventListener("keyup", (e) => {
    if (S.set && typeof S.set.onKey === "function") S.set.onKey(e.code, false);
  });

  const home = () => {
    if (narration) narration.stop();
    if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back();
    else location.href = "./index.html";
  };
  $("home").onclick = home;
  window.SkyBack = { back() { home(); return true; } };
  $("lang").onclick = () => { lang = lang === "en" ? "vi" : "en"; store.set("skyward_lang_v1", lang); names(); };
  $("fold").onclick = () => { $("panel").classList.toggle("small"); };
  // SKY-221: Sync Basic | Pro UI complexity mode with index.html
  if (window.SkyUXControls) {
    const urlUi = Q.get("ui");
    const initMode = (urlUi === "pro" || urlUi === "advanced" || urlUi === "basic")
      ? window.SkyUXControls.setUiMode(urlUi)
      : window.SkyUXControls.getUiMode();
    window.SkyUXControls.applyUiMode(document, initMode);
    const setLabUi = (m) => {
      const next = window.SkyUXControls.setUiMode(m);
      window.SkyUXControls.applyUiMode(document, next);
      panel();
    };
    if ($("lab-ui-basic")) $("lab-ui-basic").onclick = () => setLabUi("basic");
    if ($("lab-ui-pro")) $("lab-ui-pro").onclick = () => setLabUi("advanced");
  }
  const RED_KEY = "skw_red_night_v1";
  const applyRedNight = (on) => {
    const active = !!on;
    document.documentElement.classList.toggle("night-vision", active);
    const ov = $("red-night"); if (ov) ov.hidden = !active;
    const rb = $("btn-red-night");
    if (rb) {
      rb.setAttribute("aria-pressed", active ? "true" : "false");
      const lbl = lang === "vi" ? "Chế độ đêm đỏ" : "Red night vision";
      rb.title = lbl;
      rb.setAttribute("aria-label", lbl);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", active ? "#0a0000" : "#07090F");
  };
  const redBtn = $("btn-red-night");
  if (redBtn) {
    redBtn.onclick = () => {
      const next = !document.documentElement.classList.contains("night-vision");
      store.set(RED_KEY, next ? "1" : "0");
      applyRedNight(next);
    };
  }
  applyRedNight(store.get(RED_KEY) === "1");
  // SKY-223: Allow dragging lab panels freely on wide screens (double-click resets)
  if (window.SkyPanelDrag && typeof window.SkyPanelDrag.attach === "function") {
    const labWide = () => window.innerWidth >= 900;
    window.SkyPanelDrag.attach($("panel"), [$("big"), $("kind")], { key: "lab-panel", fixed: true, enabled: labWide });
    window.SkyPanelDrag.attach($("orbit-pip"), document.querySelector("#orbit-pip .pip-head"), { key: "lab-pip", fixed: true, enabled: labWide });
    window.SkyPanelDrag.attach($("narration"), $("nar-bar"), { key: "lab-narration", fixed: true, enabled: labWide });
  }
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && narration && narration.state.active && !narration.state.paused) narration.togglePause();
    if (Snd.c) { if (document.hidden) Snd.c.suspend(); else Snd.c.resume(); }
  });

  window.LAB = { S, open, ctx, applyRedNight, get cam() { return cam3; } };
  names();
  requestAnimationFrame(loop);
  open(Q.get("exp") || "drop", (s) => {
    const st = s.state, w = Q.get("world");
    if (w && "world" in st && window.LabPhysics.WORLDS[w] && s.controls()[0].options.some((o) => o[0] === w)) s.controls()[0].set(w);
    if (Q.get("hole") && "hole" in st && s.controls()[0].options.some((o) => o[0] === Q.get("hole"))) s.controls()[0].set(Q.get("hole"));
  });
})();
