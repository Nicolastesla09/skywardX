/* SKY-239: "Tải về dùng ngoại tuyến / Offline downloads": one calm sheet over any page: each pack with its size, its
   progress and one thing to do with it, the space used and the ceiling. window.SkyPacksUI.open({ lang, focus }).
   Vietnamese and English; the app's other languages read the English. */
(function (global) {
  "use strict";
  if (typeof document === "undefined") return;
  const TX = {
    vi: { title: "Tải về dùng ngoại tuyến", lead: "Tải trước để xem khi không có mạng.", close: "Đóng", get: "Tải về", pause: "Tạm dừng", on: "Tiếp tục", check: "Kiểm tra lại", del: "Xoá", ask: "Xoá khỏi máy?", yes: "Xoá", no: "Giữ lại",
      kept: "Đã tải", of: "trên", shared: "kèm phần dùng chung", films: "Phim", voice: "Giọng đọc", lab: "Phòng thí nghiệm", ground: "Bề mặt hành tinh", stars: "Sao", space: "Dung lượng", used: "Ứng dụng đang giữ", room: "Máy còn cho phép khoảng",
      ceiling: "Giữ tối đa khi xem trực tuyến", note: "Mục đã tải không tính vào giới hạn này.", loading: "Đang xem…",
      full: "Máy đã hết chỗ. Xoá bớt mục khác rồi thử lại.", refused: "Trình duyệt này không cho lưu (ví dụ cửa sổ riêng tư). Khi có mạng mọi thứ vẫn xem được.",
      offline: "Mất mạng. Phần đã tải vẫn còn, có mạng lại thì bấm Tiếp tục.", changed: "Tệp tải về bị lỗi hoặc đã đổi phiên bản. Tải lại trang rồi bấm Tiếp tục.", status: "Máy chủ chưa đưa được tệp này. Thử lại sau.", unknown: "Chưa tải được. Thử lại sau." },
    en: { title: "Offline downloads", lead: "Download now to watch without a network.", close: "Close", get: "Download", pause: "Pause", on: "Resume", check: "Check again", del: "Delete", ask: "Delete from this device?", yes: "Delete", no: "Keep",
      kept: "Downloaded", of: "of", shared: "with the shared part", films: "Films", voice: "Story voice", lab: "Laboratory", ground: "Planet surfaces", stars: "Stars", space: "Storage", used: "The app is holding", room: "This device allows about",
      ceiling: "Keep at most while streaming", note: "Downloads do not count towards this limit.", loading: "Looking…",
      full: "The device is out of space. Delete something and try again.", refused: "This browser does not allow saving (a private window, for one). Everything still plays with a network.",
      offline: "The network dropped. What came is kept; press Resume when you are back online.", changed: "A file is damaged or has changed. Reload the page, then press Resume.", status: "The server could not send a file. Try later.", unknown: "The download did not work. Try later." },
  };
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/></svg>';
  let lang = "vi", T = TX.vi, root = null, back = null, rows = new Map(), errors = new Map(), asking = null, drawing = 0;
  const read = () => { try { return global.localStorage.getItem("skyward_lang_v1"); } catch (_) { return null; } };
  const mb = (b) => { const v = b / 1e6; const s = v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v > 0 ? "0.1" : "0"; return (lang === "vi" ? s.replace(".", ",") : s) + " MB"; };
  const room = (b) => (b >= 1e9 ? (lang === "vi" ? (b / 1e9).toFixed(1).replace(".", ",") : (b / 1e9).toFixed(1)) + " GB" : mb(b));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, act, label) => { const b = el("button", cls, text); b.type = "button"; if (label) b.setAttribute("aria-label", label); b.onclick = act; return b; };
  const group = (id) => (id.startsWith("film-") ? "films" : id.startsWith("voice-") ? "voice" : id === "lab" || id === "workshop" ? "lab" : id.startsWith("surface-") ? "ground" : "stars");

  async function run(id, check = false) {
    errors.delete(id);
    const going = global.SkyPacks[check ? "check" : "download"](id, () => paint(id));
    paint(id);
    try { await going; }
    catch (e) { errors.set(id, T[e.code] || T.unknown); }
    paint(id); space();
  }
  async function paint(id) {
    const row = rows.get(id);
    if (!row) return;
    const my = (row.turn = (row.turn || 0) + 1), run_ = global.SkyPacks.active.get(id);
    // while it runs, the download's own count is enough: asking the store for every one of 1,500 files would crawl
    const s = run_ && run_.at ? { size: run_.at.size, done: run_.at.done, state: "part" } : await global.SkyPacks.status(id);
    if (my !== row.turn || rows.get(id) !== row) return;
    const at = run_ && run_.at, busy = global.SkyPacks.active.has(id);
    const done = at ? at.done : s.done, state = busy ? "busy" : s.state, share = s.size ? Math.min(1, done / s.size) : 0;
    row.li.dataset.state = state;
    row.meta.textContent = state === "full" ? T.kept + " · " + mb(s.size) : state === "none" ? mb(s.size) : mb(done) + " " + T.of + " " + mb(s.size);
    row.bar.hidden = !(state === "busy" || state === "part");
    row.bar.value = share;
    row.error.textContent = busy ? "" : errors.get(id) || "";
    row.error.hidden = !row.error.textContent;
    const kind = asking === id ? "ask" : state;
    if (row.kind === kind) return;   // a button must stay the same button while the numbers move
    row.kind = kind;
    const had = row.act.contains(document.activeElement);
    row.act.textContent = "";
    const name = row.name.textContent, del = () => { asking = id; paint(id); };
    if (kind === "ask") row.act.append(el("span", "sp-ask", T.ask), button("sp-btn danger", T.yes, async () => { asking = null; errors.delete(id); await global.SkyPacks.remove(id); paint(id); space(); }), button("sp-btn quiet", T.no, () => { asking = null; paint(id); }));
    else if (kind === "busy") row.act.append(button("sp-btn", T.pause, async () => { await global.SkyPacks.pause(id); paint(id); space(); }, T.pause + ": " + name));
    else if (kind === "full") row.act.append(button("sp-btn", T.check, () => run(id, true), T.check + ": " + name), button("sp-btn quiet", T.del, del, T.del + ": " + name));
    else if (kind === "part") row.act.append(button("sp-btn quiet", T.del, del, T.del + ": " + name), button("sp-btn gold", T.on, () => run(id), T.on + ": " + name));
    else row.act.append(button("sp-btn gold", T.get, () => run(id), T.get + ": " + name));
    if (had) row.act.querySelector("button").focus();
  }
  async function space() {
    const box = root && root.querySelector(".sp-space");
    if (!box) return;
    const s = await global.SkyPacks.space();
    box.querySelector(".sp-used").textContent = T.used + " " + mb(s.used.bytes) + (s.quota ? ". " + T.room + " " + room(Math.max(0, s.quota - s.usage)) + "." : ".");
    box.querySelectorAll("[data-ceiling]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.ceiling) === s.ceiling)));
    if (!s.can) {
      root.querySelector(".sp-warn").textContent = T.refused; root.querySelector(".sp-warn").hidden = false;
      root.querySelectorAll(".sp-row button").forEach((b) => { b.disabled = true; });
    }
  }

  async function draw(focus) {
    const my = ++drawing, list = (await global.SkyPacks.packs()).filter((p) => !p.shared);
    if (!root || my !== drawing) return;
    const main = root.querySelector(".sp-list");
    main.textContent = ""; rows = new Map();
    for (const key of ["films", "voice", "lab", "ground", "stars"]) {
      const mine = list.filter((p) => group(p.id) === key);
      if (!mine.length) continue;
      const ul = el("ul");
      for (const p of mine) {
        const li = el("li", "sp-row"), text = el("div", "sp-text"), name = el("b", "", lang === "vi" ? p.vi : p.en), meta = el("small"), bar = el("progress"), error = el("p", "sp-error"), act = el("div", "sp-act");
        li.dataset.pack = p.id; bar.max = 1; bar.hidden = true; error.hidden = true; error.setAttribute("role", "status"); bar.setAttribute("aria-label", name.textContent);
        text.append(name, meta); li.append(text, act, bar, error); ul.append(li);
        rows.set(p.id, { li, name, meta, bar, error, act });
      }
      main.append(el("h3", "", T[key]), ul);
    }
    await Promise.all([...rows.keys()].map((id) => { if (global.SkyPacks.active.has(id)) run(id); return paint(id); }));
    await space();
    const row = focus && rows.get(focus);
    if (row) { row.li.classList.add("sp-focus"); row.li.scrollIntoView({ block: "center" }); const b = row.act.querySelector("button"); if (b) b.focus(); }
  }

  function close() {
    if (!root) return false;
    root.remove(); root = null; rows = new Map(); asking = null;
    document.removeEventListener("keydown", keys, true);
    if (back && back.isConnected) back.focus();
    return true;
  }
  /* Escape closes, Tab stays inside, and the page's own shortcuts do not see the keys */
  function keys(e) {
    if (!root) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === "Tab") {
      const all = [...root.querySelectorAll("button:not(:disabled)")], i = all.indexOf(document.activeElement);
      e.preventDefault(); if (all.length) all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
    }
    e.stopPropagation();
  }
  function open(how) {
    how = how || {};
    close();
    lang = (how.lang || read() || "vi") === "vi" ? "vi" : "en"; T = TX[lang];
    back = document.activeElement;
    root = el("div", "sp"); root.id = "packs-sheet"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "packs-title"); root.lang = lang;
    const sheet = el("div", "sp-sheet"), head = el("header"), h = el("h2", "", T.title), x = button("sp-x", "✕", close, T.close);
    h.id = "packs-title"; head.append(h, x);
    const warn = el("p", "sp-warn"); warn.hidden = true;
    const list = el("div", "sp-list"); list.append(el("p", "sp-lead", T.loading));
    const box = el("section", "sp-space"), seg = el("div", "sp-seg");
    seg.setAttribute("role", "group"); seg.setAttribute("aria-label", T.ceiling);
    for (const [v, label] of [[200e6, "200 MB"], [500e6, "500 MB"], [1e9, "1 GB"]]) {
      const b = button("", label, async () => { try { await global.SkyPacks.setCeiling(v); } catch (_) {} space(); });
      b.dataset.ceiling = v; b.setAttribute("aria-pressed", "false"); seg.append(b);
    }
    box.append(el("h3", "", T.space), el("p", "sp-used"), el("p", "sp-label", T.ceiling), seg, el("p", "sp-note", T.note));
    const body = el("div", "sp-body"); body.append(el("p", "sp-lead", T.lead), warn, list, box);
    sheet.append(head, body); root.append(sheet);
    root.addEventListener("click", (e) => { if (e.target === root) close(); });
    // a tap or wheel here is not a tap on the sky or a turn of the film under the sheet
    for (const n of ["pointerdown", "pointerup", "wheel", "touchstart", "touchmove"]) root.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    document.body.append(root);
    document.addEventListener("keydown", keys, true);
    x.focus();
    draw(how.focus);
  }
  /* the small button on a film card */
  function mark(id, label, lang_) {
    const b = button("sp-mark", "", (e) => { e.stopPropagation(); open({ lang: lang_, focus: id }); }, (TX[lang_] || TX.en).title + ": " + label);
    b.innerHTML = ICON; b.dataset.pack = id;
    global.SkyPacks.status(id).then((s) => { if (s.state === "full") { b.dataset.kept = "1"; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>'; b.setAttribute("aria-label", (TX[lang_] || TX.en).kept + ": " + label); } }).catch(() => {});
    return b;
  }
  global.SkyPacksUI = { open, close, mark, get opened() { return !!root; } };
  // the pages need no <link> of their own
  const css = el("link"); css.rel = "stylesheet"; css.href = "./assets/packs.css"; document.head.append(css);
})(typeof window !== "undefined" ? window : globalThis);
