/* SKY-229: the spacecraft workshop, one experiment of lab.html with seven stations. This file is only the frame: it fetches
   the stations' scripts when the workshop is opened, passes the picture, the panel and the story on to the station in use,
   and cuts from one station to the next through black.

   A station file does   ShipStations.<id> = { build(kit) -> station }
   kit     { T, K, FX, C (ShipCore), L(vi, en), ctx, model(), hall(), bin(file), json(file), tex(file, linear), mem, on(event, fn), tell(event) }
   station { ready (promise), back, front, gas, expo, bloom, dof, grade, shutter    what FilmKit.Camera.draw reads
             enter(), leave()              shown, hidden
             frame(dt, t, view, cam)       calls view({ at, dist, yaw, pitch, fov, min, max, floor }) once; metres, y up
             labels                        [[Vector3, lift, {vi, en}], ...]
             read(num) -> { big, why, lines }, controls() -> [...]      as in the other experiments
             legend() -> null | { title: {vi, en}, css: "linear-gradient(...)", ticks: ["0", ...] }
             tap(ray) -> boolean, onChapter(chapter) }
   mem     what the stations share: { mat, t (wall, m), stringers, p (Pa), g }                                        */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en }), BASE = "./assets/lab/ship/", DATA = BASE + "data/";
  const LIST = [
    ["anatomy", L("Kết cấu", "Structure")], ["material", L("Vật liệu", "Materials")], ["future", L("Tương lai", "Future")], ["fea", L("Bền (FEA)", "Strength (FEA)")],
    ["cfd", L("Khí động (CFD)", "Airflow (CFD)")], ["heal", L("Tự chữa", "Self-healing")], ["make", L("Chế tạo", "Making it")],
  ];
  window.ShipStations = window.ShipStations || {};   // <id>.js puts the station here
  window.ShipScripts = window.ShipScripts || {};     // story/<id>.js puts its chapters here as "ship-<id>"

  const script = (file) => new Promise((ok, no) => {
    const e = document.createElement("script");
    e.src = BASE + file; e.onload = ok; e.onerror = () => no(new Error(file));
    document.head.append(e);
  });
  const got = {}, need = (file) => got[file] || (got[file] = script(file).catch((e) => { delete got[file]; throw e; }));
  // a station's code and story come when it is first opened
  async function load(id) {
    if (!window.ShipCore) await need("core.js");
    await Promise.all([need("model.js"), need(id + ".js"), need("story/" + id + ".js")]);
    window.LabNarration.SCRIPTS["ship-" + id] = window.ShipScripts["ship-" + id];
  }

  function build(ctx) {
    const empty = new T.Scene(), made = {}, once = {};
    const mem = { mat: "steel", t: 0.004, stringers: true, p: 6e5, g: 3 };
    const fetched = (file, kind) => once[file] || (once[file] = fetch(DATA + file).then((r) => { if (!r.ok) throw new Error(file + " " + r.status); return r[kind](); }));
    const ears = {};
    const kit = {
      T, K, FX, L, ctx, mem, get C() { return window.ShipCore; },
      bin: (f) => fetched(f, "arrayBuffer"), json: (f) => fetched(f, "json"),
      tex: (f, linear) => { const t = new T.TextureLoader().load(DATA + f, () => K.touch && K.touch()); if (!linear) t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; },
      model: () => once.model || (once.model = window.ShipModel.load(kit)),
      hall: () => once.hall || (once.hall = window.ShipModel.hall(kit)),
      on: (e, f) => { (ears[e] = ears[e] || []).push(f); }, tell: (e) => { for (const f of ears[e] || []) f(); },
    };
    let id = "", cur = null, fade = 1, want = null, failed = false, seq = 0;
    const st = () => cur || {};

    const S = {
      get back() { return st().back || empty; }, get front() { return st().front; }, get gas() { return st().gas; },
      get expo() { return st().expo; }, get bloom() { return st().bloom; }, get dof() { return st().dof; }, get grade() { return st().grade; },
      get shutter() { return st().shutter; }, get fade() { return fade; }, get labels() { return (fade > 0.6 && st().labels) || []; },
      state: { get station() { return id; }, mem },
      story: () => "ship-" + id,
      stations: { list: LIST, get: () => want || id, set: (x) => go(x) },
      legend: () => (cur && cur.legend ? cur.legend() : null),
      frame(dt, t, view, cam) {
        fade = FX.damp(fade, want ? 0 : 1, 9, dt);
        if (cur) cur.frame(dt, t, view, cam); else view({ at: [0, 0, 0], dist: 10, yaw: 0, pitch: 0, fov: 40, min: 1, max: 100 });
      },
      read(num) {
        if (cur && !want) return cur.read(num);
        return { big: failed ? L("Trạm này chưa mở được. Chọn lại để thử.", "This station did not open. Choose it again to retry.") : L("Đang mở trạm…", "Opening the station…"), why: L("", ""), lines: [] };
      },
      controls: () => (cur && !want ? [...cur.controls(), ctx.storyButton("ship-" + id)] : []),
      onChapter(ch) { if (cur && cur.onChapter) cur.onChapter(ch); },
      onLeave() { if (cur && cur.leave) cur.leave(); },
      onEnter() { if (cur && cur.enter) cur.enter(); },
      tap: (ray) => !!(cur && cur.tap && cur.tap(ray)),
    };

    async function go(next, now) {
      if (!LIST.some((s) => s[0] === next) || (next === id && !want && !failed)) return;
      const my = ++seq, from = performance.now();
      failed = false; want = next; ctx.refresh();
      try {
        await load(next);
        if (!made[next]) made[next] = window.ShipStations[next].build(kit);
        await made[next].ready;
        if (!now) await new Promise((r) => setTimeout(r, Math.max(0, 380 - (performance.now() - from))));   // the picture has gone dark
        if (my !== seq) return;
        if (cur && cur.leave) cur.leave();
        cur = made[next]; id = next; want = null; fade = now ? 1 : 0;
        if (cur.enter) cur.enter();
        ctx.cut();
        const q = new URLSearchParams(location.search);
        if (q.get("station") !== id) { q.set("station", id); history.replaceState(null, "", "?" + q); }
      } catch (e) {
        console.error(e);
        if (my !== seq) return;
        delete made[next]; want = null; failed = true;
        if (!cur) throw e;
      }
      ctx.refresh();
    }
    const first = new URLSearchParams(location.search).get("station");
    S.ready = go(LIST.some((s) => s[0] === first) ? first : "anatomy", true);
    S.go = go; S.kit = kit;
    return S;
  }

  window.LabShip = { id: "ship", kind: "mod", name: L("Xưởng tàu vũ trụ", "Spacecraft workshop"), icon: "M12 2.500c3 2.500 4 6 4 10v5H8v-5c0-4 1-7.500 4-10zM8 12l-3.500 4v3.500L8 17.500M16 12l3.500 4v3.500L16 17.500M12 8.500v2M10.500 20.500h3", build };
})();
