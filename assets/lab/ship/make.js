/* SKY-229, package E: the station "Making it". Nine living close-ups on one time bar, and a chooser that ranks the ways
   a part can be made. Each process lives in a make-*.js file and puts itself in ShipMake.proc:
   proc(env) -> { back, front?, expo, bloom, dur (s of playing), update(p 0..1, dt, t), view(p) -> camera, dof(p, camera) ,
                  labels, read(p) -> {big, why, lines}, controls() -> [...], clock(p) -> text of the real time } */
(function () {
  "use strict";
  const T = window.THREE, BASE = "./assets/lab/ship/";
  const L = (vi, en) => ({ vi, en });
  const PROCS = [
    ["print", L("In bột", "Powder print")], ["ring", L("Cuộn vòng", "Roll a ring")], ["mill", L("Phay gân", "Mill isogrid")],
    ["stack", L("Xếp và hàn điểm", "Stack, spot-weld")], ["dome", L("Dập vòm", "Form a dome")], ["fsw", L("Hàn khuấy", "Stir weld")],
    ["waam", L("Đắp dây", "Wire-arc")], ["tape", L("Quấn sợi", "Lay tape")], ["test", L("Kiểm tra", "Test")],
  ];
  const FILES = ["make-phys.js", "make-lib.js", "make-print.js", "make-ring.js", "make-mill.js", "make-stack.js", "make-weld.js", "make-tape.js", "make-test.js"];
  const script = (file) => new Promise((ok, no) => {
    if (document.querySelector('script[data-make="' + file + '"]')) return ok();
    const e = document.createElement("script");
    e.src = BASE + file; e.dataset.make = file; e.async = false;
    e.onload = ok; e.onerror = () => { e.remove(); no(new Error(file)); };
    document.head.append(e);
  });

  function build(kit) {
    const q = new URLSearchParams(location.search);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = { proc: "print", p: 0.42, playing: true, choose: false, part: "ring", n: 1, by: "best", way: "" };
    if (PROCS.some((x) => x[0] === q.get("make"))) st.proc = q.get("make");
    if (q.get("p") != null) { st.p = +q.get("p") || 0; st.playing = false; }
    const made = {};
    let env = null, cur = null, since = 0, shown = false, clockT = 0, done = null;
    const empty = new T.Scene();

    function proc(id) {
      if (!made[id]) made[id] = window.ShipMake.proc[id](env);
      return made[id];
    }
    /* numbers and clock are kept by update(): bring the process to the shown moment before asking it anything,
       so they are right on the first frame, while the bar is dragged and when paused */
    function sync() {
      const key = cur && st.proc + "|" + st.p;
      if (cur && key !== done) { done = key; cur.update(st.p, 0, clockT); }
    }
    function show(id, p) {
      if (cur && cur.hide && id !== st.proc) cur.hide();
      st.proc = id; cur = proc(id);
      if (p != null) st.p = p;
      if (shown) kit.ctx.cut();
      shown = true;
    }
    const ready = (async () => {
      await script(FILES[0]); await script(FILES[1]);
      await Promise.all(FILES.slice(2).map(script));
      const make = await window.ShipMake.lib.loadModels(kit);
      env = { kit, T, K: kit.K, L, lib: window.ShipMake.lib, phys: window.ShipMakePhys, make, st, low: kit.K.tier === 0, calm };
      show(st.proc);
      shown = false;
    })();

    const go = (id) => { st.choose = false; st.playing = true; show(id, id === st.proc ? st.p : START[id] || 0.05); };
    const START = { print: 0.42, ring: 0.3, mill: 0.37, stack: 0.15, dome: 0.1, fsw: 0.45, waam: 0.4, tape: 0.19, test: 0.05 };

    /* ---- the chooser ---- */
    function chosen() {
      const P = env.phys, rows = P.rank(st.part, st.n, st.by), pick = rows.find((r) => r.way.id === st.way) || rows[0];
      return { rows, pick, P };
    }
    function follow() {
      const { pick } = chosen(), s = pick.way.scene;
      if (s && s !== st.proc) show(s, START[s]);
    }
    const span = (h) => (h < 48 ? L(Math.round(h) + " giờ", Math.round(h) + " h") : h < 1500 ? L(Math.round(h / 24) + " ngày", Math.round(h / 24) + " days") : h < 17500 ? L((h / 730).toFixed(1).replace(".", ",") + " tháng", (h / 730).toFixed(1) + " months") : L((h / 8760).toFixed(1).replace(".", ",") + " năm", (h / 8760).toFixed(1) + " years"));
    function choice(num) {
      const { rows, pick, P } = chosen(), w = pick.way, say = (x) => x[kit.ctx.lang() === "en" ? "en" : "vi"];
      const lines = [[L(w.name.vi + ", " + st.n + " chiếc", w.name.en + ", " + st.n + " pieces"), say(span(pick.hours))],
        [L("Phôi mua / chi tiết (khối lượng)", "Buy-to-fly (bought / flown)"), num(w.btf, 2) + " : 1"],
        [L("Sức bền mối nối so với tấm nền", "Joint strength against parent"), Math.round(w.str * 100) + " %"],
        [L("Thành mỏng nhất làm được", "Thinnest wall"), num(w.wall, 1) + " mm"],
        [L("Bậc chi phí", "Cost class"), "●".repeat(w.cost) + "○".repeat(4 - w.cost)],
        [L("Xếp hạng (ước lượng để học, không phải báo giá)", "Ranking (teaching estimates, not quotes)"), ""]];
      rows.forEach((r, i) => lines.push([L((i + 1) + ". " + r.way.name.vi, (i + 1) + ". " + r.way.name.en), say(span(r.hours)) + " · " + num(r.btf, 1) + ":1"]));
      const big = w.fiction ? L("Máy để làm việc này chưa tồn tại: " + span(pick.hours).vi + " mỗi loạt", "No such machine exists: " + span(pick.hours).en)
        : w === rows[0].way ? L("Hợp lý nhất: " + w.name.vi.toLowerCase(), "Best here: " + w.name.en.toLowerCase())
          : L("Làm được, nhưng " + span(pick.hours).vi, "Possible, but " + span(pick.hours).en);
      return { big, why: w.why, lines };
    }

    const ST = {
      ready,
      get back() { return cur ? cur.back : empty; }, get front() { return cur && cur.front; }, get gas() { return null; },
      get expo() { return cur ? cur.expo : 1; }, get bloom() { return cur ? cur.bloom : 0.06; }, get dof() { return cur && cur._dof; },
      get grade() { return cur && cur.grade || { sat: 1.04, lift: [0.004, 0.006, 0.012] }; }, shutter: 0.4,
      labels: [],
      enter() {}, leave() { if (cur && cur.hide) cur.hide(); done = null; },
      frame(dt, t, view, eye) {
        if (!cur) { view({ at: [0, 0, 0], dist: 5, yaw: 0, pitch: 0.3, fov: 40, min: 1, max: 20 }); return; }
        if (st.playing) { st.p += dt / cur.dur; if (st.p >= 1) { st.p = st.chapterEnd ? 1 : 0; if (st.chapterEnd) st.playing = false; } }
        clockT = t; done = st.proc + "|" + st.p;
        cur.update(st.p, dt, t);
        const v = cur.view(st.p, t), drift = calm ? 0 : Math.sin(t * 0.09) * 0.035;
        const cam = { at: v.at, dist: v.dist, yaw: v.yaw + drift, pitch: v.pitch, fov: v.fov || 34, min: v.min || v.dist * 0.3, max: v.max || v.dist * 3, floor: v.floor };
        view(cam);
        /* the frame moves the eye further off for a tall screen: focus where it really is */
        cam.dist = (eye && eye.__d) || cam.dist;
        cur._dof = env.low ? null : cur.dof ? cur.dof(st.p, cam) : { focus: cam.dist, range: cam.dist * 0.16, amount: 0.012 };
        ST.labels = cur.labels ? cur.labels(st.p) : [];
        /* the panel follows the running clock twice a second */
        since += dt;
        if (st.playing && since > 0.5) { since = 0; kit.ctx.refresh(); }
      },
      read(num) {
        if (!cur) return { big: L("Đang mở xưởng…", "Opening the shop…"), why: L("", ""), lines: [] };
        sync();
        return st.choose ? choice(num) : cur.read(st.p, num);
      },
      controls() {
        if (!cur) return [];
        const P = env.phys, out = [];
        if (st.choose) {
          out.push({ type: "opts", label: L("Chi tiết", "Part"), options: P.PARTS.map((p) => [p.id, p.name]), get: () => st.part, set: (v) => { st.part = v; st.way = ""; follow(); } });
          out.push({ type: "opts", label: L("Số chiếc", "Pieces"), options: [[1, L("1", "1")], [10, L("10", "10")], [100, L("100", "100")], [1000, L("1000", "1000")]], get: () => st.n, set: (v) => { st.n = v; st.way = ""; follow(); } });
          out.push({ type: "opts", label: L("Xếp theo", "Rank by"), options: [["best", L("Tổng hợp", "Overall")], ["time", L("Thời gian", "Time")], ["btf", L("Phế liệu", "Waste")], ["str", L("Độ bền", "Strength")], ["wall", L("Thành mỏng", "Thin wall")], ["cost", L("Chi phí", "Cost")]], get: () => st.by, set: (v) => { st.by = v; st.way = ""; follow(); } });
          out.push({ type: "opts", label: L("Thử một cách", "Try a way"), options: P.part(st.part).ways.map((w) => [w.id, w.name]), get: () => chosen().pick.way.id, set: (v) => { st.way = v; follow(); } });
          out.push({ type: "btn", label: L("Về công đoạn", "Back to the shop"), act: () => { st.choose = false; } });
          return out;
        }
        out.push({ type: "opts", label: L("Công đoạn", "Process"), options: PROCS, get: () => st.proc, set: go });
        out.push({ type: "range", label: L("Thời gian", "Time"), min: 0, max: 1000, step: 1, get: () => Math.round(st.p * 1000), set: (v) => { st.p = v / 1000; st.playing = false; st.chapterEnd = false; }, fmt: () => (sync(), cur.clock ? cur.clock(st.p, kit.ctx.lang() === "en" ? "en" : "vi") : Math.round(st.p * 100) + " %") });
        out.push({ type: "btn", main: true, label: st.playing ? L("Dừng", "Pause") : L("Chạy", "Play"), act: () => { st.playing = !st.playing; st.chapterEnd = false; if (st.playing && st.p > 0.995) st.p = 0; } });
        out.push({ type: "btn", label: L("Chọn cách làm", "Choose the way"), act: () => { st.choose = true; st.playing = true; follow(); } });
        return out.concat(cur.controls ? cur.controls() : []);
      },
      legend: () => (cur && cur.legend && !st.choose ? cur.legend() : null),
      tap: (ray) => !!(cur && cur.tap && cur.tap(ray)),
      onChapter(ch) {
        if (!env) return;
        st.choose = !!ch.choose;
        if (ch.choose) { st.part = ch.part || "ring"; st.n = ch.n || 1; st.way = ch.way || ""; st.playing = true; follow(); }
        else { show(ch.cam, ch.p == null ? START[ch.cam] : ch.p); st.playing = true; st.chapterEnd = true; if (cur.onChapter) cur.onChapter(ch); }
        kit.ctx.refresh();
      },
      state: st,
    };
    return ST;
  }

  window.ShipStations = window.ShipStations || {};
  window.ShipStations.make = { build };
})();
