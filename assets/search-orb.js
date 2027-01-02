/* SKY-271: Search orb controller — tap = Search (sync input focus), hold 400ms = Voice,
   "/" opens on desktop, Esc/Back closes, horizontal swipe cancels safely.
   Mounts mic inside search input, "Hỏi đáp" separate row, and suggestions + 5 recent items when empty. */
(function (global) {
  "use strict";

  const RECENT_KEY = "skw_recent_picks_v1";
  const HOLD_MS = 400;
  const DRAG_PX = 10;
  const SUGGESTIONS = {
    vi: [
      { id: "Mars", label: "Sao Hỏa" },
      { id: "Saturn", label: "Sao Thổ" },
      { id: "M31", label: "Andromeda (M31)" },
      { id: "M16", label: "Cột Sáng Tạo (M16)" },
      { id: "SgrA", label: "Sgr A*" },
    ],
    en: [
      { id: "Mars", label: "Mars" },
      { id: "Saturn", label: "Saturn" },
      { id: "M31", label: "Andromeda (M31)" },
      { id: "M16", label: "Pillars of Creation (M16)" },
      { id: "SgrA", label: "Sgr A*" },
    ],
  };
  const TEXT = {
    vi: {
      orbAria: "Tìm kiếm. Nhấn giữ để nói",
      micAria: "Nói để tìm hoặc ra lệnh",
      helpLabel: "Hỏi đáp — cách dùng SkywardX",
      helpHint: "Mở",
      recentLbl: "Vừa xem",
      sugLbl: "Gợi ý",
      unsupported: "Trình duyệt này không hỗ trợ nhận giọng nói. Bạn hãy gõ tên thiên thể vào ô tìm kiếm phía trên.",
    },
    en: {
      orbAria: "Search. Hold to speak",
      micAria: "Speak to search or command",
      helpLabel: "Help — how to use SkywardX",
      helpHint: "Open",
      recentLbl: "Recent",
      sugLbl: "Suggestions",
      unsupported: "This browser does not support speech recognition. Type an object name in the search box above.",
    },
  };
  const MIC_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>';
  const HELP_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M9.4 9.2a2.6 2.6 0 0 1 5.1.9c0 1.7-2.5 2.2-2.5 3.6"/><circle cx="12" cy="17.2" r="0.95" fill="currentColor" stroke="none"/></svg>';

  let api = null;
  let returnTab = null;
  let suppressClick = false;
  let voiceNoteEl = null, helpBtnEl = null, micBtnEl = null, emptyBoxEl = null;

  const $ = (id) => document.getElementById(id);
  const lang = () => (api && api.getLang ? (api.getLang() === "en" ? "en" : "vi") : "vi");
  const tx = () => TEXT[lang()];

  function readRecent() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter((x) => x && x.id && x.label).slice(0, 5) : [];
    } catch (_) {
      return [];
    }
  }

  function recordRecent(item) {
    if (!item || !item.id) return;
    const label = String(item.label || item.vi || item.en || item.name || item.id).trim();
    if (!label) return;
    const cur = readRecent().filter((x) => x.id !== item.id);
    cur.unshift({ id: String(item.id), label });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(cur.slice(0, 5))); } catch (_) {}
  }

  function isSearchOpen() {
    const dr = $("search-drawer");
    return !!(dr && !dr.classList.contains("hidden") && (!api || api.getTab() === "sky"));
  }

  function focusSearchNow() {
    const inp = $("search-input");
    if (!inp) return;
    try { inp.focus({ preventScroll: true }); } catch (_) { inp.focus(); }
  }

  function syncAria() {
    const orb = $("btn-ask");
    const open = isSearchOpen();
    if (orb) {
      orb.setAttribute("aria-label", tx().orbAria);
      orb.setAttribute("data-tip", lang() === "en" ? "Search (/) · Hold to speak" : "Tìm (/) · Giữ để nói");
      orb.title = tx().orbAria;
      orb.setAttribute("aria-expanded", String(open));
      orb.setAttribute("aria-controls", "search-drawer");
    }
    if (micBtnEl) {
      micBtnEl.setAttribute("aria-label", tx().micAria);
      micBtnEl.title = tx().micAria;
      const srcMic = $("voice-mic-search");
      if (srcMic) micBtnEl.setAttribute("aria-pressed", srcMic.getAttribute("aria-pressed") || "false");
    }
    if (helpBtnEl) {
      const l = helpBtnEl.querySelector(".sd-help-lbl"), r = helpBtnEl.querySelector(".sd-help-hint");
      if (l) l.textContent = tx().helpLabel;
      if (r) r.textContent = tx().helpHint;
    }
  }

  function showVoiceNote(msg) {
    if (!voiceNoteEl) return;
    voiceNoteEl.textContent = msg || "";
    voiceNoteEl.hidden = !msg;
  }

  function openSearchFromOrb(opts) {
    const voiceMsg = opts && opts.voiceUnsupported ? tx().unsupported : "";
    const curTab = api && api.getTab ? api.getTab() : "sky";
    // Dismiss welcome/wow popup so it never intercepts clicks on search results
    const wow = $("wow-card"); if (wow && !wow.classList.contains("hidden")) wow.classList.add("hidden");
    const wx = $("wow-close"); if (wx) try { wx.click(); } catch (_) {}
    if (curTab !== "sky") {
      returnTab = curTab;
      if (api && api.switchTab) api.switchTab("sky");
    }
    if (api && api.openSearch) api.openSearch({ syncFocus: true });
    else {
      const dr = $("search-drawer");
      if (dr) dr.classList.remove("hidden");
    }
    focusSearchNow();
    showVoiceNote(voiceMsg);
    // Record picked object name when clicking ANY result row (handles regular entries & quick jump rows)
    const listEl = $("search-results-list");
    if (listEl) {
      listEl.addEventListener("click", (e) => {
        const row = e.target && e.target.closest ? e.target.closest("button, [data-id], [data-reg-id]") : null;
        if (!row) return;
        const id = row.getAttribute("data-id") || row.getAttribute("data-reg-id") || row.getAttribute("data-sw") || "";
        const titleEl = row.querySelector("h4, .font-semibold, .font-bold, span");
        const label = (titleEl && titleEl.textContent || row.textContent || "").trim().slice(0, 40);
        if (id && label) recordRecent({ id, label });
      }, true);
    }

    renderEmptyState();
    syncAria();
  }

  function closeSearchFromOrb(restore) {
    showVoiceNote("");
    const dr = $("search-drawer");
    if (dr) dr.classList.add("hidden");
    if (restore !== false && returnTab && api && api.switchTab) {
      const back = returnTab;
      returnTab = null;
      api.switchTab(back);
    } else if (restore === false) {
      returnTab = null;
    }
    syncAria();
  }

  function toggleSearchFromOrb() {
    if (isSearchOpen()) closeSearchFromOrb(true);
    else openSearchFromOrb();
  }

  function triggerVoiceFromOrb() {
    const hasSpeech = !!(global.SkyVoiceInput && global.SkyVoiceInput.create && (global.SpeechRecognition || global.webkitSpeechRecognition));
    if (!hasSpeech) {
      openSearchFromOrb({ voiceUnsupported: true });
      return;
    }
    if (api && api.voiceAsk) api.voiceAsk();
    else {
      const m = $("voice-mic-search");
      if (m) m.click();
    }
    syncAria();
  }

  function pickQuick(item) {
    const inp = $("search-input");
    if (!inp) return;
    inp.value = item.label;
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    focusSearchNow();
  }

  function renderEmptyState() {
    if (!emptyBoxEl) return;
    const inp = $("search-input");
    const hasQuery = !!(inp && inp.value.trim().length > 0);
    emptyBoxEl.hidden = hasQuery;
    if (hasQuery) return;
    emptyBoxEl.textContent = "";

    const recents = readRecent();
    if (recents.length) {
      const lbl = document.createElement("div");
      lbl.className = "sd-empty-lbl";
      lbl.textContent = tx().recentLbl;
      const row = document.createElement("div");
      row.className = "sd-chip-row";
      recents.forEach((it) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sd-recent-chip";
        b.textContent = it.label;
        b.addEventListener("click", () => pickQuick(it));
        row.appendChild(b);
      });
      emptyBoxEl.append(lbl, row);
    }

    const sLbl = document.createElement("div");
    sLbl.className = "sd-empty-lbl";
    sLbl.textContent = tx().sugLbl;
    const sRow = document.createElement("div");
    sRow.className = "sd-chip-row";
    (SUGGESTIONS[lang()] || SUGGESTIONS.vi).forEach((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sd-recent-chip is-sug";
      b.textContent = it.label;
      b.addEventListener("click", () => pickQuick(it));
      sRow.appendChild(b);
    });
    emptyBoxEl.append(sLbl, sRow);
  }

  function mountDrawerEnhancements() {
    const dr = $("search-drawer");
    const inp = $("search-input");
    if (!dr || !inp || micBtnEl) return;

    // 1) Mic button right inside the search input wrapper
    const wrap = inp.parentElement;
    if (wrap) {
      micBtnEl = document.createElement("button");
      micBtnEl.type = "button";
      micBtnEl.id = "sd-btn-mic";
      micBtnEl.className = "sd-mic-btn";
      micBtnEl.setAttribute("aria-pressed", "false");
      micBtnEl.innerHTML = MIC_SVG;
      micBtnEl.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerVoiceFromOrb();
      });
      wrap.appendChild(micBtnEl);
    }

    // 2) Unsupported voice notice + separate "Hỏi đáp" row inside drawer header
    const head = dr.firstElementChild;
    if (head) {
      voiceNoteEl = document.createElement("div");
      voiceNoteEl.id = "sd-voice-note";
      voiceNoteEl.className = "sd-voice-note";
      voiceNoteEl.setAttribute("role", "status");
      voiceNoteEl.hidden = true;
      head.appendChild(voiceNoteEl);

      helpBtnEl = document.createElement("button");
      helpBtnEl.type = "button";
      helpBtnEl.id = "sd-btn-help";
      helpBtnEl.className = "sd-help-row";
      helpBtnEl.innerHTML = `<span class="sd-help-row-left">${HELP_SVG}<span class="sd-help-lbl"></span></span><span class="sd-help-hint"></span>`;
      helpBtnEl.addEventListener("click", () => {
        const b = $("btn-help-chat");
        if (b) b.click();
      });
      head.appendChild(helpBtnEl);

      // 3) Empty-query suggestions + up to 5 recent picks
      emptyBoxEl = document.createElement("div");
      emptyBoxEl.id = "sd-empty-box";
      emptyBoxEl.className = "sd-empty-box";
      head.appendChild(emptyBoxEl);
    }

    inp.addEventListener("input", () => {
      if (inp.value.trim()) showVoiceNote("");
      renderEmptyState();
    });
    const clr = $("btn-clear-search");
    if (clr) clr.addEventListener("click", () => setTimeout(renderEmptyState, 0));
    const cls = $("btn-close-search");
    if (cls) cls.addEventListener("click", () => closeSearchFromOrb(true));

    // Record picked object name when clicking ANY result row (handles regular entries & quick jump rows)
    const listEl = $("search-results-list");
    if (listEl) {
      listEl.addEventListener("click", (e) => {
        const row = e.target && e.target.closest ? e.target.closest("button, [data-id], [data-reg-id]") : null;
        if (!row) return;
        const id = row.getAttribute("data-id") || row.getAttribute("data-reg-id") || row.getAttribute("data-sw") || "";
        const titleEl = row.querySelector("h4, .font-semibold, .font-bold, span");
        const label = (titleEl && titleEl.textContent || row.textContent || "").trim().slice(0, 40);
        if (id && label) recordRecent({ id, label });
      }, true);
    }

    renderEmptyState();
    syncAria();
  }

  function bindOrbGestures() {
    const orb = $("btn-ask");
    if (!orb || orb.dataset.soBound) return;
    orb.dataset.soBound = "1";

    let pid = null, sx = 0, sy = 0, held = false, moved = false, timer = 0;
    const clear = () => { if (timer) { clearTimeout(timer); timer = 0; } orb.classList.remove("is-holding"); };

    orb.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; held = false; moved = false;
      suppressClick = false;
      clear();
      timer = setTimeout(() => {
        if (moved || pid === null) return;
        held = true;
        suppressClick = true;
        orb.classList.add("is-holding");
        try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
        triggerVoiceFromOrb();
      }, HOLD_MS);
    });

    orb.addEventListener("pointermove", (e) => {
      if (pid !== e.pointerId) return;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > DRAG_PX) {
        moved = true;
        suppressClick = true;
        clear();
      }
    });

    const end = (e) => {
      if (pid !== e.pointerId) return;
      const wasHeld = held, wasMoved = moved;
      pid = null;
      clear();
      if (!wasHeld && !wasMoved) {
        suppressClick = true;
        toggleSearchFromOrb();
      }
      setTimeout(() => { suppressClick = false; }, 120);
    };
    orb.addEventListener("pointerup", end);
    orb.addEventListener("pointercancel", () => { pid = null; moved = true; suppressClick = true; clear(); setTimeout(() => { suppressClick = false; }, 120); });
    orb.addEventListener("contextmenu", (e) => e.preventDefault());

    // Keyboard activation (Enter / Space) & fallback click
    orb.addEventListener("click", (e) => {
      if (suppressClick) { e.preventDefault(); return; }
      toggleSearchFromOrb();
    });
  }

  function bindGlobalKeys() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target && e.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
        e.preventDefault();
        openSearchFromOrb();
        return;
      }
      if (e.key === "Escape" && isSearchOpen()) {
        e.stopPropagation();
        closeSearchFromOrb(true);
      }
    });
    const onVis = () => {
      document.documentElement.dataset.tabHidden = document.hidden ? "1" : "0";
    };
    document.addEventListener("visibilitychange", onVis);
    onVis();
  }

  function init(opts) {
    api = opts || {};
    mountDrawerEnhancements();
    bindOrbGestures();
    bindGlobalKeys();
    const dr = $("search-drawer");
    if (dr && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (!dr.classList.contains("hidden")) renderEmptyState();
        syncAria();
      }).observe(dr, { attributes: true, attributeFilter: ["class"] });
    }
    syncAria();
  }

  global.SkySearchOrb = {
    init,
    refresh: () => { renderEmptyState(); syncAria(); },
    recordRecent,
    onPicked: () => { returnTab = null; showVoiceNote(""); syncAria(); },
    onClose: () => {
      if (returnTab && api && api.switchTab) {
        const back = returnTab; returnTab = null; api.switchTab(back);
      }
      showVoiceNote(""); syncAria();
    },
    isOpen: isSearchOpen,
    open: openSearchFromOrb,
    close: () => closeSearchFromOrb(true),
  };
})(typeof window !== "undefined" ? window : globalThis);
