/* SkyMySkyUI (SKY-204 A2 + hooks for A3/B2/B3/C2/C3):
   - Upgrades #mystar-list cards in Vía (actionable events, no blurred real text for locked Explorer rows,
     full paginated list via Show more, shared year+ruler merging, My Birth Sky CTA).
   - Mounts compact #mysky-hud and collapsible #mysky-sheet inside #sky-stage.
   - Pointer-captured timeline scrubber with pointercancel handling and full keyboard accessibility.
   Non-VI locales fall back to English (never Vietnamese). */
(function (global) {
  "use strict";

  const DAY = 86400000;
  let hudEl = null;
  let sheetEl = null;
  let recenterEl = null;
  let exitFullEl = null;
  let expandedCards = new Set();
  let sheetExpanded = false;
  let playRaf = 0;
  let playLastTs = 0;
  let lastCtx = null;
  let scrubberDragging = false;

  const isVi = (lang) => lang === "vi";
  function txt(lang, vi, en) { return isVi(lang) ? vi : en; }
  function el(tag, cls, text) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text != null) x.textContent = text;
    return x;
  }

  function formatLocalDateTime(ms, tz, lang) {
    const d = new Date(ms);
    const locale = isVi(lang) ? "vi-VN" : "en-US";
    try {
      const f = new Intl.DateTimeFormat(locale, {
        timeZone: tz || "UTC",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hour12: false,
        timeZoneName: "shortOffset",
      });
      return f.format(d);
    } catch (_) {
      return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
    }
  }

  function formatShortDate(ms, tz, lang, withYear) {
    const d = new Date(ms);
    const locale = isVi(lang) ? "vi-VN" : "en-GB";
    try {
      const opts = { timeZone: tz || "UTC", day: "2-digit", month: "2-digit" };
      if (withYear) opts.year = "numeric";
      return new Intl.DateTimeFormat(locale, opts).format(d);
    } catch (_) {
      return withYear ? d.toISOString().slice(0, 10) : d.toISOString().slice(5, 10);
    }
  }

  function canProForecast() {
    return !!(global.SkyLicense && global.SkyLicense.can && global.SkyLicense.can("my_star_forecast"));
  }

  /* Render upgraded #mystar-list inside Vía */
  function renderMyStarCard(ctx) {
    const list = document.getElementById("mystar-list");
    if (!list) return;
    const MS = global.SkyMyStar;
    if (!MS) return;
    const lang = ctx.lang || "en";
    const vi = isVi(lang);
    const D = ctx.data;
    const card = document.getElementById("mystar-card");
    const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    set("mystar-title", vi ? "⭐ Sao của tôi" : "⭐ My Star");
    set("mystar-tag", vi ? "Văn hóa × Thiên văn thật" : "Culture × real sky");
    set("mystar-note", vi
      ? "Sao hạn và hành tinh chủ là văn hóa dân gian và chiêm tinh, để chiêm nghiệm, không phải dự báo. Vị trí là mô hình thiên văn tính trên máy (Astronomy Engine). Cung nhiệt đới đã lệch khỏi chòm sao thật phía sau do tuế sai."
      : "Year stars and ruling planets are folk and astrology culture for reflection, not prediction. Positions are astronomical models computed on this device (Astronomy Engine). Tropical signs have shifted from real constellations due to precession.");

    list.textContent = "";
    if (card) card.classList.toggle("hidden", !D);
    if (!D) return;

    if (D.observerIsSample) {
      list.appendChild(el("p", "mystar-sample-note", vi
        ? "Đang dùng vị trí mẫu TP. Hồ Chí Minh vì hồ sơ chưa có tọa độ hợp lệ. Bạn có thể chọn nơi quan sát hoặc nơi sinh."
        : "Using sample location (Ho Chi Minh City) because no valid coordinates are set. You can choose your observing or birth place."));
    }

    const pro = canProForecast();
    const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
    const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
    const CHI_EN = ["Rat", "Ox", "Tiger", "Cat", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
    const tz = ctx.tz || "UTC";

    D.items.forEach((it) => {
      const b = el("div", "mystar-blk");
      b.dataset.mystar = it.rulerShared ? "year" : it.kind;
      const sg = MS.SIGNS[D.sign];
      const yr = CAN[(D.nowLunar + 6) % 10] + " " + CHI[(D.nowLunar + 8) % 12];

      if (it.kind === "year") {
        b.appendChild(el("p", "mystar-k", vi
          ? `Sao chiếu mệnh năm ${yr} ${D.nowLunar} (tuổi mụ ${D.age})${it.rulerShared ? " · Trùng hành tinh chủ" : ""}`
          : `Folk year star (Cửu Diệu), lunar year ${D.nowLunar} ${CHI_EN[(D.nowLunar + 8) % 12]}, age ${D.age}${it.rulerShared ? " · Also your sun-sign ruler" : ""}`));
        const real = MS.isNode(it.body)
          ? (vi ? (it.body === "NorthNode" ? "điểm giao lên của quỹ đạo Mặt Trăng" : "điểm giao xuống của quỹ đạo Mặt Trăng")
                : (it.body === "NorthNode" ? "the Moon's ascending node" : "the Moon's descending node"))
          : MS.bodyName(it.body, lang, true);
        const head = el("div", "mystar-head-row");
        const n = el("p", "mystar-name", (vi ? D.star.vi : D.star.en) + " → " + real);
        n.appendChild(el("span", "mystar-tone " + D.star.tone,
          D.star.tone === "good" ? txt(lang, "cát", "benefic") : D.star.tone === "bad" ? txt(lang, "hung", "malefic") : txt(lang, "trung", "mixed")));
        head.appendChild(n);
        b.appendChild(head);
        if (it.rulerShared) {
          b.appendChild(el("p", "mystar-k", vi
            ? `Cung Mặt Trời ${sg.sym} ${sg.vi} → cùng là ${real}, dùng chung vị trí và lịch.`
            : `Sun sign ${sg.sym} ${sg.en} → same body (${real}), sharing one position and schedule.`));
        }
        b.appendChild(el("p", "mystar-p", vi ? D.star.mean.vi : D.star.mean.en));
      } else {
        b.appendChild(el("p", "mystar-k", vi
          ? `Cung Mặt Trời ${sg.sym} ${sg.vi} → hành tinh chủ`
          : `Your sun sign ${sg.sym} ${sg.en} → ruling planet`));
        b.appendChild(el("p", "mystar-name", MS.bodyName(it.body, lang, true)));
      }

      if (ctx.skyLine) {
        b.appendChild(el("p", "mystar-sky", ctx.skyLine(it.now, !vi)));
      }

      const actions = el("div", "mystar-actions");
      const f = el("button", "mystar-find", txt(lang, "🔭 Tìm trên trời", "🔭 Find in Sky"));
      f.type = "button";
      f.dataset.mystarFind = it.body;
      actions.appendChild(f);

      const birthBtn = el("button", "mystar-birth-btn", txt(lang, "🌌 Bầu trời lúc tôi sinh", "🌌 My Birth Sky"));
      birthBtn.type = "button";
      birthBtn.dataset.myskyBirth = "1";
      actions.appendChild(birthBtn);
      b.appendChild(actions);

      const pa = el("div", "mystar-path");
      const total = it.path.length;
      pa.appendChild(el("p", "mystar-k", it.days > 30
        ? txt(lang, `📅 Một năm tới (${total} mốc)`, `📅 The year ahead (${total} events)`)
        : txt(lang, `📅 30 ngày tới (${total} mốc)`, `📅 Next 30 days (${total} events)`)));

      if (!total) {
        pa.appendChild(el("p", "mystar-ev", txt(lang, "Yên ắng: không đổi cung, không đổi chiều, không giao hội.", "Quiet: no sign change, no turn, no meeting.")));
      } else {
        const isExpanded = expandedCards.has(it.body);
        // Explorer: next event ALWAYS free (even > 7 days ahead) + clean non-leaking skeleton placeholders for locked rows.
        // Pro: paginated (6 first, full list on Show more).
        const freePreviewCount = 1;
        const limit = pro ? (isExpanded ? total : Math.min(6, total)) : freePreviewCount;

        for (let i = 0; i < limit; i++) {
          const ev = it.path[i];
          const btn = el("button", "mystar-ev-btn");
          btn.type = "button";
          btn.dataset.myskyEventBody = it.body;
          btn.dataset.myskyEventId = ev.id || "";
          btn.dataset.myskyEventAt = String(ev.at);
          btn.appendChild(el("span", "ev-date", formatShortDate(ev.at, tz, lang, it.days > 30)));
          btn.appendChild(el("span", "ev-main", MS.describe(ev, it.body, lang)));
          btn.appendChild(el("span", "ev-go", txt(lang, "Xem →", "View →")));
          pa.appendChild(btn);
        }

        if (!pro && total > 1) {
          const skCount = Math.min(2, total - 1);
          for (let s = 0; s < skCount; s++) {
            const sk = el("div", "mystar-ev locked", " ");
            sk.setAttribute("aria-hidden", "true");
            pa.appendChild(sk);
          }
          const lk = el("div", "mystar-lock");
          lk.appendChild(el("span", null, txt(lang, `🔒 Còn ${total - 1} mốc nữa với Pro`, `🔒 ${total - 1} more with Pro`)));
          const u = el("button", null, txt(lang, "Mở khóa", "Unlock"));
          u.type = "button";
          u.dataset.mystarUnlock = "1";
          lk.appendChild(u);
          pa.appendChild(lk);
        } else if (pro && total > 6) {
          const more = el("button", "mystar-more-btn", isExpanded
            ? txt(lang, "Thu gọn", "Show less")
            : txt(lang, `Xem thêm (${total - 6} mốc)`, `Show more (${total - 6} events)`));
          more.type = "button";
          more.dataset.myskyToggleMore = it.body;
          pa.appendChild(more);
        }
      }
      b.appendChild(pa);
      list.appendChild(b);
    });
  }

  /* Ensure HUD & collapsible bottom sheet exist inside #sky-stage */
  function ensureStageUI() {
    const stage = document.getElementById("sky-stage");
    if (!stage) return null;
    if (!hudEl) {
      hudEl = el("div");
      hudEl.id = "mysky-hud";
      hudEl.hidden = true;
      hudEl.setAttribute("role", "region");
      hudEl.innerHTML = [
        '<div class="mysky-hud-left">',
        '  <button type="button" class="mysky-btn mysky-icon-btn" id="mysky-back-btn" aria-label="Back">←</button>',
        '  <div class="mysky-hud-meta">',
        '    <span class="mysky-hud-title" id="mysky-hud-title"></span>',
        '    <span class="mysky-hud-sub" id="mysky-hud-sub"></span>',
        '  </div>',
        '</div>',
        '<div class="mysky-hud-actions">',
        '  <button type="button" class="mysky-btn mysky-icon-btn" id="mysky-full-btn" aria-pressed="false" aria-label="Full screen" title="Full screen">',
        '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
        '  </button>',
        '  <button type="button" class="mysky-btn mysky-icon-btn" id="mysky-red-btn" aria-pressed="false" aria-label="Red night vision" title="Red night vision">🔴</button>',
        '  <button type="button" class="mysky-btn mysky-now-btn" id="mysky-now-btn"></button>',
        '</div>',
      ].join("");
      stage.appendChild(hudEl);
    }
    if (!recenterEl) {
      recenterEl = el("button", "mysky-btn is-gold mysky-recenter-pill");
      recenterEl.type = "button";
      recenterEl.id = "mysky-recenter-btn";
      recenterEl.hidden = true;
      stage.appendChild(recenterEl);
    }
    if (!exitFullEl) {
      exitFullEl = el("button", "mysky-btn mysky-exit-full");
      exitFullEl.type = "button";
      exitFullEl.id = "mysky-exit-full-btn";
      exitFullEl.hidden = true;
      stage.appendChild(exitFullEl);
    }
    if (!sheetEl) {
      sheetEl = el("div", "is-collapsed");
      sheetEl.id = "mysky-sheet";
      sheetEl.hidden = true;
      sheetEl.setAttribute("role", "region");
      sheetEl.innerHTML = [
        '<div class="mysky-sheet-top">',
        '  <div class="mysky-status-row">',
        '    <span class="mysky-status-text" id="mysky-status-text"></span>',
        '    <button type="button" class="mysky-btn" id="mysky-sheet-toggle" aria-expanded="false"></button>',
        '  </div>',
        '  <div class="mysky-horizon-warn" id="mysky-horizon-warn" hidden></div>',
        '  <div class="mysky-scrub-wrap">',
        '    <button type="button" class="mysky-btn" id="mysky-prev-ev" aria-label="Previous event">‹</button>',
        '    <div class="mysky-scrubber" id="mysky-scrubber" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">',
        '      <div class="mysky-scrubber-rail">',
        '        <div class="mysky-scrubber-fill" id="mysky-scrub-fill"></div>',
        '        <div class="mysky-scrubber-now-tick" id="mysky-scrub-now"></div>',
        '        <div id="mysky-scrub-dots"></div>',
        '        <div class="mysky-scrubber-thumb" id="mysky-scrub-thumb"></div>',
        '      </div>',
        '    </div>',
        '    <button type="button" class="mysky-btn" id="mysky-next-ev" aria-label="Next event">›</button>',
        '  </div>',
        '  <div class="mysky-controls-row">',
        '    <button type="button" class="mysky-btn is-gold" id="mysky-play-btn"></button>',
        '    <button type="button" class="mysky-btn" id="mysky-match-ev-btn" hidden></button>',
        '    <button type="button" class="mysky-btn" id="mysky-best-btn"></button>',
        '    <button type="button" class="mysky-btn" id="mysky-export-btn"></button>',
        '    <button type="button" class="mysky-btn" id="mysky-remind-btn"></button>',
        '  </div>',
        '</div>',
        '<div class="mysky-sheet-extra" id="mysky-sheet-extra">',
        '  <div id="mysky-birth-ctrls"></div>',
        '  <div id="mysky-overlay-ctrls"></div>',
        '  <div id="mysky-reflection-mount"></div>',
        '</div>',
      ].join("");
      stage.appendChild(sheetEl);
      bindStageEvents();
    }
    return { hudEl, sheetEl, recenterEl, exitFullEl };
  }

  function scrubRange(s) {
    if (!s) return { min: 0, max: DAY };
    if (s.kind === "birth" && s.birthContext && Number.isFinite(s.birthContext.birthMs)) {
      const now = s.capturedNowMs || Date.now();
      const lo = Math.min(s.birthContext.birthMs, now);
      const hi = Math.max(s.birthContext.birthMs, now);
      return { min: lo, max: hi > lo ? hi : lo + DAY };
    }
    const anchor = s.capturedNowMs || s.cursorMs;
    if (s.trackMode === "tonight") {
      return { min: s.cursorMs - 6 * 3600e3, max: s.cursorMs + 6 * 3600e3 };
    }
    const pro = canProForecast();
    const days = pro ? (s.rangeDays || 30) : 7;
    if (!pro && Number.isFinite(s.eventMs) && s.eventMs > anchor + 7 * DAY) {
      return { min: s.eventMs - 3.5 * DAY, max: s.eventMs + 3.5 * DAY };
    }
    return { min: anchor, max: anchor + days * DAY };
  }

  function stopPlay() {
    if (playRaf) cancelAnimationFrame(playRaf);
    playRaf = 0;
    playLastTs = 0;
  }

  function startPlayLoop() {
    stopPlay();
    const S = global.SkyMySkySession;
    if (!S) return;
    const tick = (ts) => {
      const st = S.getState();
      if (!st || !st.playing) { stopPlay(); return; }
      const dt = playLastTs ? Math.min(0.1, (ts - playLastTs) / 1000) : 0.016;
      playLastTs = ts;
      const r = scrubRange(st);
      const speed = st.trackMode === "tonight" ? 3600e3 : st.playSpeedMsPerSec;
      let next = st.cursorMs + dt * speed;
      if (next > r.max) { next = r.max; S.patch({ playing: false }); stopPlay(); }
      S.setCursorMs(next);
      playRaf = requestAnimationFrame(tick);
    };
    playRaf = requestAnimationFrame(tick);
  }

  function scrubFromClientX(clientX) {
    const S = global.SkyMySkySession;
    const st = S && S.getState();
    const box = document.getElementById("mysky-scrubber");
    if (!st || !box) return;
    const rect = box.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const r = scrubRange(st);
    let targetMs = r.min + u * (r.max - r.min);
    // Birth sky year-step snapping (no dizzying solar day aliasing)
    if (st.kind === "birth" && st.birthContext && lastCtx && lastCtx.snapBirthYearMs) {
      targetMs = lastCtx.snapBirthYearMs(targetMs, st.birthContext);
    }
    S.setCursorMs(targetMs, { pausePlay: true });
  }

  function bindStageEvents() {
    const S = global.SkyMySkySession;
    const on = (id, ev, fn) => { const x = document.getElementById(id); if (x) x.addEventListener(ev, fn); };

    on("mysky-back-btn", "click", () => { stopPlay(); if (S) S.back(); });
    on("mysky-now-btn", "click", () => { stopPlay(); if (S) S.goNow(); });
    on("mysky-red-btn", "click", () => {
      const target = document.getElementById("btn-red-night") || document.getElementById("btn-toggle-nightvis");
      if (target) target.click();
    });
    on("mysky-recenter-btn", "click", () => { if (S) S.recenter(); });
    on("mysky-full-btn", "click", () => { if (S && S.setFullView) S.setFullView(!S.isFullView()); });
    on("mysky-exit-full-btn", "click", () => { if (S && S.setFullView) S.setFullView(false); });
    on("mysky-sheet-toggle", "click", () => {
      sheetExpanded = !sheetExpanded;
      if (sheetEl) sheetEl.classList.toggle("is-collapsed", !sheetExpanded);
      const b = document.getElementById("mysky-sheet-toggle");
      if (b) b.setAttribute("aria-expanded", String(sheetExpanded));
      if (lastCtx) updateStageUI(lastCtx);
    });
    on("mysky-play-btn", "click", () => {
      const st = S && S.getState();
      if (!st) return;
      const next = !st.playing;
      S.patch({ playing: next });
      if (next) startPlayLoop(); else stopPlay();
    });
    on("mysky-match-ev-btn", "click", () => { if (S) S.returnToEvent(); });
    on("mysky-best-btn", "click", () => {
      if (!lastCtx || !lastCtx.onBestView) return;
      lastCtx.onBestView();
    });
    on("mysky-export-btn", "click", () => {
      if (lastCtx && lastCtx.onExport) lastCtx.onExport();
    });
    on("mysky-remind-btn", "click", () => {
      if (lastCtx && lastCtx.onRemind) lastCtx.onRemind();
    });

    const stepEvent = (dir) => {
      const st = S && S.getState();
      if (!st || !st.events || !st.events.length) return;
      const allowed = st.events.filter((ev, i) => canProForecast() || i === 0 || ev.at <= (st.capturedNowMs + 7 * DAY));
      if (!allowed.length) return;
      const curIdx = allowed.findIndex((e) => e.id === st.eventId);
      const nextIdx = curIdx < 0 ? 0 : Math.max(0, Math.min(allowed.length - 1, curIdx + dir));
      S.selectEvent(allowed[nextIdx]);
    };
    on("mysky-prev-ev", "click", () => stepEvent(-1));
    on("mysky-next-ev", "click", () => stepEvent(1));

    const scrub = document.getElementById("mysky-scrubber");
    if (scrub) {
      scrub.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        scrubberDragging = true;
        try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
        scrubFromClientX(e.clientX);
      });
      scrub.addEventListener("pointermove", (e) => {
        if (!scrubberDragging) return;
        e.stopPropagation();
        scrubFromClientX(e.clientX);
      });
      const endDrag = (e) => {
        if (!scrubberDragging) return;
        scrubberDragging = false;
        try { scrub.releasePointerCapture(e.pointerId); } catch (_) {}
      };
      scrub.addEventListener("pointerup", endDrag);
      scrub.addEventListener("pointercancel", endDrag);
      scrub.addEventListener("keydown", (e) => {
        const st = S && S.getState();
        if (!st) return;
        const step = st.trackMode === "tonight" ? 15 * 60e3 : DAY;
        const r = scrubRange(st);
        if (e.key === "ArrowLeft") { e.preventDefault(); S.setCursorMs(Math.max(r.min, st.cursorMs - step), { pausePlay: true }); }
        else if (e.key === "ArrowRight") { e.preventDefault(); S.setCursorMs(Math.min(r.max, st.cursorMs + step), { pausePlay: true }); }
        else if (e.key === "Home") { e.preventDefault(); S.setCursorMs(r.min, { pausePlay: true }); }
        else if (e.key === "End") { e.preventDefault(); S.setCursorMs(r.max, { pausePlay: true }); }
        else if (e.key === "Enter" && st.eventMs) { e.preventDefault(); S.returnToEvent(); }
        else if (e.key === "Escape") { e.preventDefault(); S.back(); }
      });
    }
  }

  function updateStageUI(ctx) {
    lastCtx = ctx || lastCtx;
    const S = global.SkyMySkySession;
    const st = S && S.getState();
    const shell = document.getElementById("phone-shell");
    if (!st) {
      stopPlay();
      if (hudEl) hudEl.hidden = true;
      if (sheetEl) sheetEl.hidden = true;
      if (recenterEl) recenterEl.hidden = true;
      if (exitFullEl) exitFullEl.hidden = true;
      if (shell) shell.classList.remove("mysky-active", "mysky-full");
      return;
    }
    ensureStageUI();
    const isFull = !!st.fullView;
    if (shell) {
      shell.classList.add("mysky-active");
      shell.classList.toggle("mysky-full", isFull);
    }
    hudEl.hidden = isFull;
    sheetEl.hidden = isFull;

    const lang = (lastCtx && lastCtx.lang) || "en";
    const MS = global.SkyMyStar;
    const tz = (st.observerOverride && st.observerOverride.tz) || (lastCtx && lastCtx.tz) || "UTC";
    const bodyLabel = st.kind === "compare"
      ? txt(lang, "Hai bầu trời", "Two Skies")
      : st.kind === "birth"
        ? txt(lang, "Bầu trời lúc sinh", "My Birth Sky")
        : (MS ? MS.bodyName(st.bodyId, lang, true) : st.bodyId);

    const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    const backBtn = document.getElementById("mysky-back-btn");
    if (backBtn) {
      backBtn.textContent = "←";
      const lbl = txt(lang, "Quay lại", "Back");
      backBtn.setAttribute("aria-label", lbl);
      backBtn.title = lbl;
    }
    const fullBtn = document.getElementById("mysky-full-btn");
    if (fullBtn) {
      fullBtn.setAttribute("aria-pressed", String(isFull));
      const lbl = txt(lang, "Xem toàn màn hình", "Full screen sky");
      fullBtn.setAttribute("aria-label", lbl);
      fullBtn.title = lbl;
    }
    set("mysky-now-btn", txt(lang, "Bây giờ", "Now"));
    set("mysky-recenter-btn", txt(lang, "◎ Căn giữa", "◎ Recenter"));
    if (recenterEl) recenterEl.hidden = isFull || !st.followPaused;
    if (exitFullEl) {
      exitFullEl.hidden = !isFull;
      exitFullEl.textContent = txt(lang, "✕ Thu nhỏ", "✕ Exit full");
      exitFullEl.setAttribute("aria-label", txt(lang, "Thoát toàn màn hình", "Exit full screen"));
    }

    const titleEl = document.getElementById("mysky-hud-title");
    if (titleEl) {
      titleEl.textContent = bodyLabel + (st.observerOverride && st.observerOverride.locName ? " · " + st.observerOverride.locName : "");
    }
    const subEl = document.getElementById("mysky-hud-sub");
    if (subEl) {
      subEl.textContent = "";
      const badge = el("span", "mysky-badge" + (st.isLive ? " is-live" : ""),
        st.isLive ? txt(lang, "LIVE", "LIVE") : txt(lang, "Mô phỏng", "Simulated"));
      subEl.appendChild(badge);
      subEl.appendChild(document.createTextNode(formatLocalDateTime(st.cursorMs, tz, lang)));
    }

    // Status row: viewing cursor vs selected original event
    const moved = Math.abs(st.cursorMs - st.eventMs) > 60000;
    const statusTxt = moved
      ? txt(lang, `Đang xem: ${formatShortDate(st.cursorMs, tz, lang, true)}`, `Viewing: ${formatShortDate(st.cursorMs, tz, lang, true)}`)
      : (st.selectedEvent && MS
          ? MS.describe(st.selectedEvent, st.bodyId, lang)
          : txt(lang, "Đang xem đúng thời điểm đã chọn.", "Viewing the exact selected moment."));
    set("mysky-status-text", statusTxt);

    const matchBtn = document.getElementById("mysky-match-ev-btn");
    if (matchBtn) {
      matchBtn.hidden = !moved || st.kind === "birth" || st.kind === "compare";
      matchBtn.textContent = st.bestViewActive
        ? txt(lang, "Về mốc gốc", "Return to event")
        : txt(lang, "Khớp đúng mốc", "Snap to event");
    }

    // Horizon & solar safety notice (never clamps celestial altitude!)
    const warnEl = document.getElementById("mysky-horizon-warn");
    if (warnEl) {
      let msg = "";
      const w = lastCtx && lastCtx.bodyWhere;
      if (st.tetNotice) {
        msg = st.tetNotice.msg;
      } else if (st.bodyId === "Sun" && st.kind !== "birth") {
        msg = txt(lang, "Lưu ý an toàn: không nhìn thẳng hoặc chĩa thiết bị vào Mặt Trời.", "Safety: never look directly at or point optics at the Sun.");
      } else if (MS && MS.isNode(st.bodyId)) {
        msg = txt(lang, "Đây là điểm giao quỹ đạo, không nhìn thấy bằng mắt.", "This is an orbital crossing point. It has no visible light.");
      } else if (w && !w.up) {
        const riseTxt = w.rise ? formatLocalDateTime(w.rise, tz, lang) : "";
        msg = txt(lang,
          `Đang dưới chân trời (${Math.round(w.alt)}°)${riseTxt ? " · mọc kế: " + riseTxt : ""}.`,
          `Below the horizon (${Math.round(w.alt)}°)${riseTxt ? " · next rise: " + riseTxt : ""}.`);
      } else if (w && w.up && lastCtx && Number.isFinite(lastCtx.sunAlt) && lastCtx.sunAlt > -6 && st.bodyId !== "Moon") {
        msg = txt(lang,
          `Trên chân trời (${Math.round(w.alt)}°), nhưng ban ngày/chạng vạng khó quan sát.`,
          `Above horizon (${Math.round(w.alt)}°), but washed out by daylight/twilight.`);
      }
      warnEl.hidden = !msg;
      warnEl.textContent = msg;
    }

    // Toggle button
    const tgl = document.getElementById("mysky-sheet-toggle");
    if (tgl) {
      tgl.textContent = sheetExpanded ? txt(lang, "Thu gọn ▾", "Less ▾") : txt(lang, "Chi tiết ▴", "Details ▴");
      tgl.setAttribute("aria-expanded", String(sheetExpanded));
    }

    set("mysky-play-btn", st.playing ? txt(lang, "⏸ Dừng", "⏸ Pause") : txt(lang, "▶ Phát", "▶ Play"));
    set("mysky-best-btn", txt(lang, "✨ Giờ đẹp", "✨ Best view"));
    set("mysky-export-btn", txt(lang, "📸 Ảnh", "📸 Export"));
    set("mysky-remind-btn", txt(lang, "🔔 Nhắc", "🔔 Remind"));
    const bestBtn = document.getElementById("mysky-best-btn");
    if (bestBtn) bestBtn.hidden = st.bodyId === "Sun" || (MS && MS.isNode(st.bodyId)) || st.kind === "compare";
    const remBtn = document.getElementById("mysky-remind-btn");
    if (remBtn) remBtn.hidden = !st.selectedEvent || st.kind === "birth" || st.kind === "compare";

    // Scrubber geometry + aria-valuetext
    const r = scrubRange(st);
    const pct = Math.max(0, Math.min(100, ((st.cursorMs - r.min) / Math.max(1, r.max - r.min)) * 100));
    const fill = document.getElementById("mysky-scrub-fill");
    const thumb = document.getElementById("mysky-scrub-thumb");
    const nowTick = document.getElementById("mysky-scrub-now");
    const scrub = document.getElementById("mysky-scrubber");
    const dots = document.getElementById("mysky-scrub-dots");
    if (fill) fill.style.width = pct.toFixed(2) + "%";
    if (thumb) thumb.style.left = pct.toFixed(2) + "%";
    if (nowTick) {
      const np = ((st.capturedNowMs - r.min) / Math.max(1, r.max - r.min)) * 100;
      nowTick.hidden = np < 0 || np > 100;
      nowTick.style.left = np.toFixed(2) + "%";
    }
    if (scrub) {
      scrub.setAttribute("aria-label", txt(lang, "Thanh thời gian", "Timeline scrubber"));
      scrub.setAttribute("aria-valuenow", String(Math.round(pct)));
      scrub.setAttribute("aria-valuetext", formatLocalDateTime(st.cursorMs, tz, lang));
    }
    if (dots) {
      dots.textContent = "";
      (st.events || []).forEach((ev) => {
        if (ev.at < r.min || ev.at > r.max) return;
        const dp = ((ev.at - r.min) / Math.max(1, r.max - r.min)) * 100;
        const dot = el("span", "mysky-scrubber-ev-dot" + (ev.id === st.eventId ? " is-sel" : ""));
        dot.style.left = dp.toFixed(2) + "%";
        dots.appendChild(dot);
      });
    }

    // Extra section mounts (A3 overlay toggles, B2 birth controls, B3 reflection cards)
    if (lastCtx && lastCtx.renderExtras) {
      lastCtx.renderExtras(st, {
        birthMount: document.getElementById("mysky-birth-ctrls"),
        overlayMount: document.getElementById("mysky-overlay-ctrls"),
        reflectionMount: document.getElementById("mysky-reflection-mount"),
      });
    }
  }

  function toggleCardExpanded(body) {
    if (expandedCards.has(body)) expandedCards.delete(body);
    else expandedCards.add(body);
  }

  const api = {
    renderMyStarCard,
    ensureStageUI,
    updateStageUI,
    toggleCardExpanded,
    stopPlay,
    formatLocalDateTime,
    formatShortDate,
    scrubRange,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkyUI = api;
})(typeof window !== "undefined" ? window : globalThis);
