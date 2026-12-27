/* SkyMySkyBirthUI (SKY-207 B2): My Birth Sky launcher, "Try without saving" modal,
   daytime sky fidelity toggle ("Show stars behind daylight"), Birth <-> Today switch,
   fixed-birthplace year-step controls, separate "Switch to my current location" toggle,
   and hollow birth-marker legend. Pure browser UI module. */
(function (global) {
  "use strict";

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);
  let modalEl = null;

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement("div");
    modalEl.id = "mysky-birth-modal";
    modalEl.className = "mysky-modal";
    modalEl.hidden = true;
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function pickSalientBirthBody(A, MS, birthMs, obs) {
    // Prefer a real visible celestial body at birth (Moon first if up, then Sun if day, else brightest planet)
    if (!A || !MS) return "Sun";
    try {
      const moon = MS.where(A, "Moon", birthMs, obs);
      if (moon.up && moon.alt > 8) return "Moon";
      const sun = MS.where(A, "Sun", birthMs, obs);
      if (sun.up) return "Sun";
      for (const b of ["Venus", "Jupiter", "Mars", "Saturn"]) {
        const w = MS.where(A, b, birthMs, obs);
        if (w.up && w.alt > 8) return b;
      }
      return "Moon";
    } catch (_) {
      return "Sun";
    }
  }

  function launchResolved(person, res, birthObs, opts) {
    const S = global.SkyMySkySession;
    const A = global.Astronomy;
    const MS = global.SkyMyStar;
    if (!S || !res || !res.ok || !Number.isFinite(res.utcMs)) return false;
    opts = opts || {};
    if (opts.attachHost) opts.attachHost();
    const bodyId = pickSalientBirthBody(A, MS, res.utcMs, birthObs);
    const sunAtBirth = A && MS ? MS.where(A, "Sun", res.utcMs, birthObs) : { alt: -20 };
    const isDay = sunAtBirth.alt > -6;
    const birthContext = {
      birthMs: res.utcMs,
      tz: res.tz || birthObs.tz || "UTC",
      certainty: res.status || "legacy_vn",
      offsetMin: res.offsetMin,
      civil: res.civil,
      place: birthObs.locName || "",
      birthObs: Object.assign({}, birthObs),
      isDay,
      usingCurrentLoc: false,
      dob: person.dob,
      gender: person.gender || "",
    };
    S.openMySky({
      source: opts.source || "birth",
      kind: "birth",
      personId: person.id || "",
      bodyId,
      instantMs: res.utcMs,
      observerOverride: Object.assign({}, birthObs),
      birthContext,
      privateSession: true,
      calmIntro: true,
      showBirthMarkers: true,
    });
    // Daytime birth stays daylight by default (never silently turned into night!)
    S.patch({ starsBehindDaylight: false, showBirthMarkers: true });
    return true;
  }

  function openQuickModal(initial, lang, opts) {
    opts = opts || {};
    const BT = global.SkyBirthTime;
    const m = ensureModal();
    const vi = isVi(lang);
    const curObs = (opts.getCurrentObserver && opts.getCurrentObserver()) || { lat: 10.8231, lon: 106.6297, tz: "Asia/Ho_Chi_Minh", locName: "HCMC" };

    m.textContent = "";
    const card = document.createElement("div");
    card.className = "mysky-modal-card";
    const h = document.createElement("h3");
    h.style.cssText = "margin:0;font-size:17px;color:#dfbc72;font-weight:700";
    h.textContent = txt(lang, "🌌 Bầu trời lúc tôi sinh", "🌌 My Birth Sky");
    card.appendChild(h);

    const sub = document.createElement("p");
    sub.style.cssText = "margin:0;font-size:12px;color:#cbd2df;line-height:1.4";
    sub.textContent = txt(lang,
      "Thử ngay không cần lưu hồ sơ hay chọn giới tính. Dữ liệu chỉ tính trên máy này.",
      "Try without saving a profile or selecting gender. Computed strictly on this device.");
    card.appendChild(sub);

    const mkField = (label, el) => {
      const l = document.createElement("label");
      l.textContent = label;
      l.appendChild(el);
      card.appendChild(l);
      return el;
    };

    const dobInp = document.createElement("input");
    dobInp.type = "date";
    dobInp.value = (initial && initial.dob) || "2000-01-10";
    mkField(txt(lang, "Ngày sinh", "Birth date"), dobInp);

    const timeInp = document.createElement("input");
    timeInp.type = "time";
    timeInp.value = (initial && initial.birthTime) || "";
    mkField(txt(lang, "Giờ sinh (tùy chọn — bỏ trống = giờ minh họa)", "Birth time (optional — blank = illustrative)"), timeInp);

    const citySel = document.createElement("select");
    const cities = (BT && BT.OFFLINE_BIRTH_CITIES) || [];
    cities.forEach((c) => {
      const o = document.createElement("option");
      o.value = `${c.en}|${c.lat}|${c.lon}|${c.tz}`;
      o.textContent = vi ? `${c.name} (${c.tz})` : `${c.en} (${c.tz})`;
      if (initial && initial.birthTz === c.tz && (!initial.birthPlace || initial.birthPlace === c.en)) o.selected = true;
      citySel.appendChild(o);
    });
    mkField(txt(lang, "Nơi sinh (offline)", "Birthplace (offline)"), citySel);

    const tzInp = document.createElement("input");
    tzInp.type = "text";
    tzInp.value = (initial && initial.birthTz) || curObs.tz || "Asia/Ho_Chi_Minh";
    citySel.addEventListener("change", () => {
      const p = citySel.value.split("|");
      if (p[3]) tzInp.value = p[3];
    });
    mkField(txt(lang, "Múi giờ IANA", "IANA timezone"), tzInp);

    const msgBox = document.createElement("p");
    msgBox.style.cssText = "margin:0;font-size:12px;color:#f0ca7d";
    card.appendChild(msgBox);

    const dstBox = document.createElement("div");
    dstBox.className = "mysky-seg";
    card.appendChild(dstBox);

    const row = document.createElement("div");
    row.className = "mysky-seg";
    row.style.marginTop = "6px";

    const goBtn = document.createElement("button");
    goBtn.type = "button";
    goBtn.className = "mysky-btn is-gold";
    goBtn.textContent = txt(lang, "Mở bầu trời", "Open Birth Sky");

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "mysky-btn";
    cancelBtn.textContent = txt(lang, "Đóng", "Close");
    cancelBtn.addEventListener("click", () => { m.hidden = true; });

    const run = (dstChoice) => {
      if (!BT) return;
      const pts = citySel.value.split("|");
      const birthObs = {
        lat: Number(pts[1]),
        lon: Number(pts[2]),
        tz: tzInp.value.trim(),
        locName: pts[0] || "Birthplace",
      };
      const res = BT.resolveBirthInstant({
        dob: dobInp.value,
        birthTime: timeInp.value,
        birthTz: tzInp.value.trim(),
        birthDstChoice: dstChoice,
      });
      dstBox.textContent = "";
      if (!res.ok) {
        msgBox.textContent = res.status === "nonexistent"
          ? txt(lang, "Giờ này không tồn tại do đổi giờ DST spring-forward tại nơi sinh. Vui lòng nhập lại.", "This civil time does not exist due to DST spring-forward at birthplace. Please re-enter.")
          : res.status === "missing_tz"
            ? txt(lang, "Thiếu múi giờ IANA hợp lệ.", "Missing valid IANA timezone.")
            : txt(lang, "Ngày sinh không hợp lệ.", "Invalid birth date.");
        return;
      }
      if (res.status === "ambiguous" && dstChoice === undefined) {
        msgBox.textContent = txt(lang, "Giờ lặp lại do DST fall-back. Chọn một trong hai thời điểm UTC:", "Ambiguous DST fall-back time. Choose one of the two UTC instants:");
        res.candidates.forEach((c, idx) => {
          const cb = document.createElement("button");
          cb.type = "button";
          cb.className = "mysky-btn";
          cb.textContent = new Date(c.utcMs).toISOString().slice(0, 16).replace("T", " ") + "Z";
          cb.addEventListener("click", () => run(idx));
          dstBox.appendChild(cb);
        });
        return;
      }
      m.hidden = true;
      launchResolved({ dob: dobInp.value, birthTime: timeInp.value }, res, birthObs, opts);
    };

    goBtn.addEventListener("click", () => run(undefined));
    row.appendChild(goBtn);
    row.appendChild(cancelBtn);
    card.appendChild(row);
    m.appendChild(card);
    m.hidden = false;
  }

  function open(person, opts) {
    opts = opts || {};
    const lang = opts.lang || "en";
    const BT = global.SkyBirthTime;
    if (!BT) return;
    const p = person || {};
    const validCoord = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));
    const hasPlace = validCoord(p.birthLat) && validCoord(p.birthLon) && p.birthTz && BT.isValidTz(p.birthTz);
    if (!p.dob || !hasPlace) {
      openQuickModal(p, lang, opts);
      return;
    }
    const res = BT.resolveBirthInstant(p);
    if (!res.ok || (res.status === "ambiguous" && res.needsChoice)) {
      openQuickModal(p, lang, opts);
      return;
    }
    const birthObs = {
      lat: Number(p.birthLat),
      lon: Number(p.birthLon),
      tz: p.birthTz,
      locName: p.birthPlace || p.birthTz,
    };
    launchResolved(p, res, birthObs, opts);
  }

  /* Render Birth Sky controls inside #mysky-birth-ctrls when st.kind === "birth" */
  function renderControls(st, mount, lang) {
    if (!mount) return;
    mount.textContent = "";
    if (!st || st.kind !== "birth" || !st.birthContext) return;
    const S = global.SkyMySkySession;
    const BT = global.SkyBirthTime;
    const bc = st.birthContext;

    const lbl = document.createElement("p");
    lbl.className = "mysky-section-lbl";
    lbl.textContent = txt(lang, "Bầu trời lúc sinh", "Birth Sky") + ` · ${bc.certainty}`;
    mount.appendChild(lbl);

    const row = document.createElement("div");
    row.className = "mysky-seg";

    const mkBtn = (label, active, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mysky-btn" + (active ? " is-active" : "");
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    };

    const atBirth = Math.abs(st.cursorMs - bc.birthMs) < 120000;
    row.appendChild(mkBtn(txt(lang, "Lúc sinh", "At birth"), atBirth, () => S.setCursorMs(bc.birthMs, { pausePlay: true })));
    row.appendChild(mkBtn(txt(lang, "Hôm nay", "Today"), !atBirth, () => S.setCursorMs(st.capturedNowMs || Date.now(), { pausePlay: true })));

    if (BT) {
      row.appendChild(mkBtn("-1y", false, () => {
        const prev = BT.snapYearMs(st.cursorMs - 365.25 * 86400e3, bc);
        S.setCursorMs(Math.max(bc.birthMs, prev), { pausePlay: true });
      }));
      row.appendChild(mkBtn("+1y", false, () => {
        const next = BT.snapYearMs(st.cursorMs + 365.25 * 86400e3, bc);
        S.setCursorMs(Math.min(Date.now() + 86400e3, next), { pausePlay: true });
      }));
    }
    mount.appendChild(row);

    const row2 = document.createElement("div");
    row2.className = "mysky-seg";
    row2.appendChild(mkBtn(
      txt(lang, "Hiện sao sau ánh sáng ban ngày", "Show stars behind daylight"),
      !!st.starsBehindDaylight,
      () => S.patch({ starsBehindDaylight: !st.starsBehindDaylight })
    ));
    row2.appendChild(mkBtn(
      txt(lang, "○ Dấu lúc sinh", "○ Birth markers"),
      !!st.showBirthMarkers,
      () => S.patch({ showBirthMarkers: !st.showBirthMarkers })
    ));
    row2.appendChild(mkBtn(
      bc.usingCurrentLoc
        ? txt(lang, "Về nơi sinh", "Switch to birthplace")
        : txt(lang, "Đổi sang nơi tôi đang ở", "Switch to my current location"),
      !!bc.usingCurrentLoc,
      () => {
        const nextUseCur = !bc.usingCurrentLoc;
        const curProf = global.SkyMySkyBirthHost && global.SkyMySkyBirthHost.getCurrentObserver
          ? global.SkyMySkyBirthHost.getCurrentObserver()
          : bc.birthObs;
        bc.usingCurrentLoc = nextUseCur;
        S.patch({
          observerOverride: Object.assign({}, nextUseCur ? curProf : bc.birthObs),
          birthContext: Object.assign({}, bc),
        });
      }
    ));
    mount.appendChild(row2);

    const note = document.createElement("p");
    note.style.cssText = "font-size:12px;color:#cbd2df;margin:4px 0 0;line-height:1.35";
    note.textContent = bc.certainty === "illustrative"
      ? txt(lang, "Giờ minh họa (chưa có giờ sinh chính xác).", "Illustrative hour (exact birth time not provided).")
      : bc.certainty === "estimated"
        ? txt(lang, "Giờ ước lượng theo khoảng giờ Chi.", "Estimated midpoint from Earthly Branch hour range.")
        : txt(lang, "○ = vị trí lúc sinh · ● = vị trí tại thời điểm đang xem.", "○ = birth position · ● = current cursor position.");
    mount.appendChild(note);
  }

  const api = { open, openQuickModal, renderControls, pickSalientBirthBody };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkyBirthUI = api;
})(typeof window !== "undefined" ? window : globalThis);
