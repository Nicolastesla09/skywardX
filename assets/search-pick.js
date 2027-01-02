/* SKY-268: Instant, contextual search picking, real DSO thumbnails, smart filter count,
   scroll/filter preservation, loading pill, and inline error reporting.
   Exported cleanly for Node unit tests. */
(function (global) {
  "use strict";

  // Exact set of existing real NASA/ESA/ESO thumbnails in assets/dso/*-s.webp (zero 404s!)
  const DSO_THUMBS = new Set([
    "ABELL21","ABELL33","B59","B68","C100","C103","C34","C56","C6","C69","C74","C99",
    "CASA","DARKWOLF","ESO378-1","IC1295","IC2177","IC2220","IC2631","IC434","IC4628","IC5148",
    "LMC","LUPUS3","M1","M101","M104","M13","M16","M17","M20","M27","M31","M33","M42","M44",
    "M45","M51","M57","M7","M78","M8","M81","M82","M87","M97","NGC1788","NGC2014","NGC2024",
    "NGC2237","NGC2264","NGC2359","NGC2467","NGC2736","NGC2899","NGC3247","NGC3324","NGC3372",
    "NGC3603","NGC5139","NGC5189","NGC6188","NGC6334","NGC6726","NGC6781","NGC7000","NGC7293",
    "NGC869","RHOOPH","SH2-29","VELASNR",
  ]);

  const CAT_LABELS = {
    all: { vi: "thiên thể", en: "objects" },
    tonight: { vi: "vật thể tối nay", en: "tonight's objects" },
    planet: { vi: "hành tinh", en: "planets" },
    star: { vi: "ngôi sao", en: "stars" },
    nebula: { vi: "tinh vân", en: "nebulae" },
    galaxy: { vi: "thiên hà", en: "galaxies" },
    cluster: { vi: "cụm sao", en: "star clusters" },
    blackhole: { vi: "hố đen", en: "black holes" },
    constellation: { vi: "chòm sao", en: "constellations" },
    exoplanet: { vi: "ngoại hành tinh", en: "exoplanets" },
    spacecraft: { vi: "tàu vũ trụ", en: "spacecraft" },
    meteor: { vi: "mưa sao băng", en: "meteor showers" },
    cosmic: { vi: "cấu trúc vũ trụ", en: "cosmic structures" },
    nearby: { vi: "sao lân cận", en: "nearby stars" },
    weather: { vi: "thế giới có thời tiết", en: "worlds with weather" },
  };

  /* Returns local real thumbnail path or "" if none exists */
  function dsoThumbUrl(item) {
    if (!item) return "";
    const candidates = [item.id, item.m, item.ngc];
    for (const raw of candidates) {
      if (!raw) continue;
      const key = String(raw).toUpperCase().replace(/\s+/g, "").replace(/^G:/, "");
      if (DSO_THUMBS.has(key)) return `./assets/dso/${key}-s.webp`;
    }
    return "";
  }

  /* Concise human count label: "153 tinh vân" instead of "Tìm thấy 0 hiện tượng • 153 thiên thể" */
  function formatResultCount(opts) {
    const o = opts || {};
    const en = o.lang === "en";
    const fx = Number(o.fxCount) || 0;
    const total = Number(o.objCount) || 0;
    const nFmt = total.toLocaleString(en ? "en-US" : "vi-VN");
    if (fx > 0) {
      return en ? `${fx} events • ${nFmt} objects` : `${fx} hiện tượng • ${nFmt} thiên thể`;
    }
    const cat = o.query ? "all" : (o.cat || "all");
    const lbl = CAT_LABELS[cat] || CAT_LABELS.all;
    return `${nFmt} ${en ? lbl.en : lbl.vi}`;
  }

  /* Concise single status line for each search row */
  function formatRowStatus(opts) {
    const o = opts || {};
    const en = o.lang === "en";
    if (o.isHomeWorld) return en ? "Home world (3D view)" : "Hành tinh nhà (xem 3D)";
    if (o.noPos) return en ? "On cosmic map" : "Trên bản đồ vũ trụ";
    if (!Number.isFinite(o.alt)) return "";
    const a = Math.round(o.alt);
    if (a >= 0) return en ? `In the sky, alt ${a}°` : `Đang trên trời, cao ${a}°`;
    return en ? "Below horizon" : "Dưới chân trời";
  }

  /* Decide best contextual behavior when picking an item inside current mode */
  function resolveContextualMode(opts) {
    const o = opts || {};
    const m = o.skyMode;
    const id = String(o.id || "");
    const type = String(o.type || "");
    const isSys = !!o.isSys;
    const isMeteor = type === "meteor" || o.kind === "meteor";
    if (isMeteor) return { action: "meteor", stayed: false };
    if (m === "orbit3d") {
      if (type === "constellation") return { action: "sky", stayed: false, reasonVi: "Chòm sao xem rõ nhất trên vòm trời.", reasonEn: "Constellations view best on the sky dome." };
      return { action: "orbit", stayed: true };
    }
    if (m === "cockpit3d") {
      if (type === "constellation") return { action: "sky", stayed: false, reasonVi: "Chòm sao xem rõ nhất trên vòm trời.", reasonEn: "Constellations view best on the sky dome." };
      return { action: "cockpit_route", stayed: true };
    }
    if (m === "system3d") {
      if (isSys || id === "Sun") return { action: "system", stayed: true };
      return { action: "sky", stayed: false, reasonVi: "Đã chuyển sang vòm trời để xem vật thể này.", reasonEn: "Switched to sky view for this object." };
    }
    return { action: "sky", stayed: true };
  }

  /* Saved search drawer scroll & state */
  const mem = { scrollTop: 0, pillTimer: 0 };

  function saveScroll() {
    const list = global.document && global.document.getElementById("search-results-list");
    if (list) mem.scrollTop = list.scrollTop || 0;
  }
  function restoreScroll() {
    const list = global.document && global.document.getElementById("search-results-list");
    if (list && mem.scrollTop > 0) {
      global.requestAnimationFrame(() => { list.scrollTop = mem.scrollTop; });
    }
  }
  function onDrawerClosed() {
    saveScroll();
  }

  /* Brief non-blocking loading pill floating cleanly over the sky (never black screen!) */
  function showLoadingPill(label, lang) {
    const doc = global.document;
    const stage = doc && doc.getElementById("sky-stage");
    if (!doc || !stage) return;
    let pill = doc.getElementById("sp-loading-pill");
    if (!pill) {
      pill = doc.createElement("div");
      pill.id = "sp-loading-pill";
      pill.className = "sp-loading-pill";
      pill.setAttribute("role", "status");
      pill.setAttribute("aria-live", "polite");
      const sp = doc.createElement("span");
      sp.className = "sp-spinner";
      sp.setAttribute("aria-hidden", "true");
      const tx = doc.createElement("span");
      tx.id = "sp-loading-text";
      pill.append(sp, tx);
      stage.appendChild(pill);
    }
    const tx = doc.getElementById("sp-loading-text");
    if (tx) tx.textContent = (lang === "en" ? "Opening " : "Đang mở ") + String(label || "").replace(/\s*\([^)]*\)/g, "").trim();
    pill.hidden = false;
    pill.classList.add("is-on");
    clearTimeout(mem.pillTimer);
    // Auto-clear after 2 rendered frames or max 1.4s fallback
    let frames = 0;
    const wait = () => {
      frames++;
      if (frames >= 3) hideLoadingPill();
      else global.requestAnimationFrame(wait);
    };
    global.requestAnimationFrame(wait);
    mem.pillTimer = setTimeout(hideLoadingPill, 1400);
  }
  function hideLoadingPill() {
    clearTimeout(mem.pillTimer);
    const pill = global.document && global.document.getElementById("sp-loading-pill");
    if (pill) { pill.classList.remove("is-on"); pill.hidden = true; }
  }

  const api = {
    DSO_THUMBS,
    dsoThumbUrl,
    formatResultCount,
    formatRowStatus,
    resolveContextualMode,
    saveScroll,
    restoreScroll,
    onDrawerClosed,
    showLoadingPill,
    hideLoadingPill,
    getSavedScroll: () => mem.scrollTop,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkySearchPick = api;
})(typeof window !== "undefined" ? window : globalThis);
