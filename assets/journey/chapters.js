/* SKY-180: the chapters of the Journey and the way into them. The top part is pure, so tests read it under node: what each
   chapter is called, which scripts its scenery needs (in order), and the game score kept for it. The rest runs the page:
   with ?ch= it loads that chapter; without, the start card first lists the chapters. */
(function (global) {
  "use strict";
  const b = (vi, en) => ({ vi, en }), J = "./assets/journey/", list = (names) => names.map((n) => J + n + ".js");
  /* id: in the address; key: the chapter object's id, under which the best score is kept */
  const CHAPTERS = [
    { id: "dino", key: "kpg", free: "./explore.html?world=earth&era=66",
      title: b("Ngày cuối của khủng long", "The last day of the dinosaurs"), line: b("66 triệu năm trước, bên bờ Vịnh Mexico.", "66 million years ago, by the Gulf of Mexico."),
      scripts: list(["route", "world", "hazards", "doom", "beasts", "ship", "scene-dino", "journey"]) },
    { id: "hollow", key: "hollow", free: "./explore.html?pick=1",
      title: b("Nam Cực xanh và Trái Đất rỗng", "Green Antarctica and the hollow Earth"), line: b("Rừng mưa ở Nam Cực, hẻm vực, rồi một chuyện kể đã bị bác bỏ.", "A rainforest at the South Pole, a gorge, then a story science ruled out."),
      scripts: list(["route-hollow", "world", "hazards", "beasts", "ship", "hollow-world", "hollow-deep", "scene-hollow", "journey"]) },
    { id: "worm", key: "worm", free: "./explore.html?pick=1",
      title: b("Xuyên lỗ sâu", "Through the wormhole"), line: b("Vành đai Sao Thổ, một lỗ sâu (giả thuyết), rồi một bầu trời khác.", "Saturn's rings, a wormhole (a hypothesis), then another sky."),
      scripts: list(["worm-ground", "route-worm", "world", "hazards", "beasts", "ship", "worm-space", "worm-worlds", "scene-worm", "journey"]),
      /* the page still runs, with plain stand-ins, if one of these is not there */
      optional: list(["worm-ground", "worm-worlds"]) },
  ];
  const TEXT = { title: b("Hành trình", "Journey"), pick: b("Chọn một chuyến bay.", "Choose a flight."), best: b("Kỷ lục thử thách", "Challenge best"), none: b("chưa có", "none yet"), all: b("Chọn chương", "Chapters"), next: b("Chương khác", "Other chapter") };
  const BEST = "skyward_journey_best_v1", LAST = "skyward_journey_last_v1";   // game scores and the last flight, nothing more

  const byId = (id) => CHAPTERS.find((c) => c.id === id) || null;
  /* which chapter the address asks for; the test parameters alone mean the first one, as before there were two */
  const pick = (params) => byId(params.get("ch")) || (params.has("t") || params.has("auto") ? CHAPTERS[0] : null);
  /* the one flown last comes first */
  const order = (last) => CHAPTERS.slice().sort((a, c) => (c.id === last) - (a.id === last));
  /* the next one round the list */
  const other = (id) => CHAPTERS[(CHAPTERS.findIndex((c) => c.id === id) + 1) % CHAPTERS.length];
  function scores(json) { try { const o = JSON.parse(json || "{}"); return o && typeof o === "object" ? o : {}; } catch (_) { return {}; } }
  const best = (json, key) => Math.max(0, Number(scores(json)[key]) || 0);
  /* a finished Challenge: what to keep, and whether it is a new best */
  function record(json, key, score) { const o = scores(json), old = best(json, key); if (score > old) o[key] = score; return { json: JSON.stringify(o), record: score > old, best: Math.max(old, score) }; }

  const api = { CHAPTERS, TEXT, BEST, LAST, byId, pick, order, other, best, record };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }
  global.JourneyChapters = api;

  /* ---------------- the page ---------------- */
  const $ = (id) => document.getElementById(id), P = new URLSearchParams(location.search);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) {} return null; };
  let lang = P.get("lang") || store("skyward_lang_v1") || global.SkyComfort.pickLang(navigator.languages || [navigator.language]); if (lang !== "en") lang = "vi";
  const home = () => { if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back(); else location.replace("./index.html"); };
  const WORDS = { loading: b("Đang dựng cảnh…", "Building the scene…"), home: b("Về SkywardX", "Back to SkywardX"), free: b("Bay tự do", "Free flight"), reload: b("Tải lại", "Reload"), failed: b("Không tải được chương này.", "This chapter did not load."), lang: b("Read in English", "Đọc tiếng Việt") };
  const X = (o) => o[lang];

  /* the chapter's own scripts, from this site, one after another */
  function load(c) {
    api.current = c; document.body.dataset.ch = c.id;
    $("s-chapters").hidden = true; for (const id of ["s-go", "s-hard", "s-how", "s-modes", "s-all"]) $(id).hidden = false;
    $("s-all").textContent = X(TEXT.all);
    $("s-title").textContent = X(c.title); $("s-intro").textContent = X(c.line); $("s-go").textContent = $("s-hard").textContent = X(WORDS.loading);
    let failed = false;
    for (const src of c.scripts) {
      const el = document.createElement("script"); el.src = src; el.async = false;
      el.onerror = () => { if (failed || (c.optional || []).includes(src)) return; failed = true; $("start").hidden = true; $("broken").hidden = false; $("b-text").textContent = X(WORDS.failed); $("b-reload").textContent = X(WORDS.reload); $("b-home").textContent = X(WORDS.home); $("b-reload").onclick = () => location.reload(); $("b-home").onclick = home; $("b-reload").focus(); };
      document.body.appendChild(el);
    }
  }
  function cards() {
    document.documentElement.lang = lang; document.title = X(TEXT.title) + " · SkywardX";
    $("s-title").textContent = X(TEXT.title); $("s-intro").textContent = X(TEXT.pick); $("s-home").textContent = X(WORDS.home); $("journey-free").textContent = X(WORDS.free);
    $("s-lang").textContent = lang === "vi" ? "EN" : "VI"; $("s-lang").setAttribute("aria-label", X(WORDS.lang));
    for (const id of ["s-go", "s-hard", "s-how", "s-modes", "s-all"]) $(id).hidden = true;
    const box = $("s-chapters"); box.hidden = false; box.textContent = "";
    const flight = document.createElement("button");
    flight.type = "button";
    flight.id = "starflight";
    const title = document.createElement("b"), line = document.createElement("span");
    title.textContent = lang === "vi" ? "Bay liên sao" : "Interstellar flight";
    line.textContent = lang === "vi" ? "Tự lái từ Trái Đất, chọn sao hoặc tinh vân trên bản đồ." : "Pilot from Earth. Pick a star or nebula on the chart.";
    flight.append(title, line);
    flight.onclick = () => { location.href = "./starflight.html?lang=" + lang; };
    box.appendChild(flight);
    for (const c of order(store(LAST))) {
      const el = document.createElement("button"); el.type = "button"; el.dataset.ch = c.id;
      const n = best(store(BEST), c.key);
      for (const [tag, text] of [["b", X(c.title)], ["span", X(c.line)], ["small", X(TEXT.best) + ": " + (n ? n.toLocaleString(lang === "vi" ? "vi-VN" : "en-US") : X(TEXT.none))]]) { const e = document.createElement(tag); e.textContent = text; el.appendChild(e); }
      el.onclick = () => { const q = new URLSearchParams(location.search); q.set("ch", c.id); history.replaceState(null, "", "?" + q); load(c); };
      box.appendChild(el);
    }
  }
  const chosen = pick(P);
  if (chosen) load(chosen);
  else {
    cards(); $("s-chapters").firstChild.focus();
    $("s-home").onclick = home;
    $("s-lang").onclick = () => { lang = lang === "vi" ? "en" : "vi"; store("skyward_lang_v1", lang); cards(); };
    global.SkyBack = { back() { home(); return true; } };
  }
})(typeof window !== "undefined" ? window : globalThis);
