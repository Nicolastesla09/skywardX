/* SkyTwoSkies (SKY-209 C1): Compare two real birth skies cleanly inside Tu Vi -> Relationship.
   - 3 views: Sky A (Person A's real sky), Sky B (Person B's real sky), Compare (dual 30° tropical ring SVG + optional EQJ sky overlay).
   - Night-Vision-safe geometry: A = gold circle (○, solid), B = blue diamond (◇, dashed).
   - Symmetric under A <-> B swap; neutral framing (never assumes romance).
   - Temporary local 2nd person entry never mutates state.people or state.activePersonId.
   - Neutral "A shared moment" 3rd sky launcher (never guessed, never auto-saved).
   - Safe deletion cleanup via handlePersonDeleted(personId).
   Pure UMD: module.exports under Node, window.SkyTwoSkies in the browser. */
(function (global) {
  "use strict";

  const BODIES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
  const SYMS = { Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄" };

  let selA = "";
  let selB = "";
  let tempB = null; // local-only temporary person; never saved into state.people
  let isolatedAspectId = "";
  let showAllAspects = false;
  let lastCmp = null;
  let sharedModalEl = null;

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);
  const validCoord = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

  function resolvePersonInstant(BT, person) {
    if (!person || !person.dob || !BT) return { ok: false, reason: "missing_dob" };
    if (Number.isFinite(person.birthMs)) {
      return { ok: true, utcMs: person.birthMs, status: person.certainty || "exact", tz: person.birthTz || "UTC" };
    }
    if (person.birthTz && BT.isValidTz && BT.isValidTz(person.birthTz)) {
      return BT.resolveBirthInstant(person);
    }
    // Legacy record without IANA tz: mark explicitly as legacy_vn (UTC+7 assumption)
    return BT.resolveBirthInstant(Object.assign({}, person, { birthTz: "Asia/Ho_Chi_Minh" }));
  }

  function personBodies(A, MS, utcMs, obs) {
    return BODIES.map((id) => {
      const lon = MS.eclLon(A, id, utcMs, false);
      const w = obs ? MS.where(A, id, utcMs, obs) : null;
      return { id, lon, sign: Math.floor(((lon % 360) + 360) % 360 / 30), ra: w ? w.ra : NaN, dec: w ? w.dec : NaN };
    });
  }

  /* Pure geometric comparison — strictly symmetric when A and B are swapped */
  function comparePeople(A, MS, BT, R, personA, personB) {
    if (!A || !MS || !BT || !R || !personA || !personB) return null;
    const resA = resolvePersonInstant(BT, personA);
    const resB = resolvePersonInstant(BT, personB);
    if (!resA.ok || !resB.ok || !Number.isFinite(resA.utcMs) || !Number.isFinite(resB.utcMs)) return null;

    const obsA = validCoord(personA.birthLat) && validCoord(personA.birthLon)
      ? { lat: Number(personA.birthLat), lon: Number(personA.birthLon), tz: resA.tz || personA.birthTz || "Asia/Ho_Chi_Minh" }
      : { lat: 10.8231, lon: 106.6297, tz: resA.tz || "Asia/Ho_Chi_Minh", isSample: true };
    const obsB = validCoord(personB.birthLat) && validCoord(personB.birthLon)
      ? { lat: Number(personB.birthLat), lon: Number(personB.birthLon), tz: resB.tz || personB.birthTz || "Asia/Ho_Chi_Minh" }
      : { lat: 10.8231, lon: 106.6297, tz: resB.tz || "Asia/Ho_Chi_Minh", isSample: true };

    const bodiesA = personBodies(A, MS, resA.utcMs, obsA);
    const bodiesB = personBodies(A, MS, resB.utcMs, obsB);
    const aspects = R.computeAspects(bodiesA, bodiesB, { prefixA: "A", prefixB: "B" });

    return {
      a: { id: personA.id || "tempA", name: personA.name || "A", birthMs: resA.utcMs, obs: obsA, certainty: resA.status || "legacy_vn", bodies: bodiesA, raw: personA },
      b: { id: personB.id || "tempB", name: personB.name || "B", birthMs: resB.utcMs, obs: obsB, certainty: resB.status || "legacy_vn", bodies: bodiesB, raw: personB },
      aspects,
      convention: "tropical_ecliptic_longitude",
    };
  }

  function aspectQuestion(aspKey, lang) {
    if (aspKey === "conjunction") return txt(lang, "Hai người cùng chú ý vào điều gì trong cùng một thời điểm?", "Where do both of you naturally focus at the same moment?");
    if (aspKey === "trine" || aspKey === "sextile") return txt(lang, "Điểm nào giữa hai bạn thường phối hợp nhẹ nhàng nhất?", "What comes easiest when you collaborate or spend time together?");
    return txt(lang, "Sự khác biệt góc nhìn nào có thể giúp cả hai bổ sung cho nhau?", "Which difference in perspective might help you balance each other?");
  }

  /* Pure dual tropical longitude ring SVG builder (Night-Vision safe shapes: circle vs diamond) */
  function buildDualRingSvg(cmp, opts) {
    opts = opts || {};
    const isolated = opts.isolatedId || "";
    const lang = opts.lang || "en";
    const size = 300;
    const cx = size / 2;
    const cy = size / 2;
    const rOuter = 132;
    const rBand = 112;
    const rA = 96;
    const rB = 76;
    const rChord = 64;

    const pt = (r, lonDeg) => {
      // Aries 0° at left (180°), going counter-clockwise as in standard tropical charts
      const rad = (180 - lonDeg) * (Math.PI / 180);
      return { x: +(cx + r * Math.cos(rad)).toFixed(2), y: +(cy - r * Math.sin(rad)).toFixed(2) };
    };

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" class="mysky-dual-svg" role="img" aria-label="${txt(lang, "Vòng hoàng đạo kép so sánh hai bầu trời", "Dual tropical longitude ring comparing two skies")}">`,
      `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="none" stroke="rgba(244,240,232,0.28)" stroke-width="1.2"/>`,
      `<circle cx="${cx}" cy="${cy}" r="${rBand}" fill="none" stroke="rgba(244,240,232,0.18)" stroke-width="1"/>`,
      `<circle cx="${cx}" cy="${cy}" r="${rChord}" fill="none" stroke="rgba(244,240,232,0.14)" stroke-width="1"/>`,
    ];

    const syms = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
    for (let s = 0; s < 12; s++) {
      const p1 = pt(rOuter, s * 30);
      const p2 = pt(rBand, s * 30);
      const pm = pt((rOuter + rBand) / 2, s * 30 + 15);
      parts.push(`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="rgba(244,240,232,0.2)" stroke-width="1"/>`);
      parts.push(`<text x="${pm.x}" y="${pm.y}" fill="#cbd2df" font-size="11" text-anchor="middle" dominant-baseline="central">${syms[s]}</text>`);
    }

    // Chords (top 8 max, isolated aspect highlighted, others dimmed)
    const shown = cmp.aspects.slice(0, isolated ? cmp.aspects.length : 8);
    shown.forEach((h) => {
      const pA = pt(rChord, h.aLon);
      const pB = pt(rChord, h.bLon);
      const isIso = isolated && h.id === isolated;
      const op = isolated ? (isIso ? "0.95" : "0.14") : "0.42";
      const dash = h.aspect.ang === 90 || h.aspect.ang === 180 ? ' stroke-dasharray="4 3"' : "";
      const col = isIso ? "#f7e4b6" : (h.aspect.ang === 120 || h.aspect.ang === 60 ? "#7ec8ff" : "#dfbc72");
      parts.push(`<line data-chord-id="${h.id}" x1="${pA.x}" y1="${pA.y}" x2="${pB.x}" y2="${pB.y}" stroke="${col}" stroke-width="${isIso ? 2.4 : 1.2}" stroke-opacity="${op}"${dash} style="cursor:pointer"/>`);
    });

    // Person A markers: gold hollow circle ○ (solid stroke)
    cmp.a.bodies.forEach((b) => {
      const p = pt(rA, b.lon);
      parts.push(`<g data-marker="A-${b.id}">`);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="8" fill="#0d111b" stroke="#dfbc72" stroke-width="2"/>`);
      parts.push(`<text x="${p.x}" y="${p.y}" fill="#dfbc72" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="central">${SYMS[b.id] || b.id[0]}</text>`);
      parts.push(`</g>`);
    });

    // Person B markers: blue hollow diamond ◇ (dashed stroke for NV-red distinction)
    cmp.b.bodies.forEach((b) => {
      const p = pt(rB, b.lon);
      const d = 8.5;
      const pts = `${p.x},${+(p.y - d).toFixed(2)} ${+(p.x + d).toFixed(2)},${p.y} ${p.x},${+(p.y + d).toFixed(2)} ${+(p.x - d).toFixed(2)},${p.y}`;
      parts.push(`<g data-marker="B-${b.id}">`);
      parts.push(`<polygon points="${pts}" fill="#0d111b" stroke="#7ec8ff" stroke-width="1.8" stroke-dasharray="2.5 1.5"/>`);
      parts.push(`<text x="${p.x}" y="${p.y}" fill="#7ec8ff" font-size="8.5" font-weight="700" text-anchor="middle" dominant-baseline="central">${SYMS[b.id] || b.id[0]}</text>`);
      parts.push(`</g>`);
    });

    parts.push(`</svg>`);
    return parts.join("");
  }

  function handlePersonDeleted(personId) {
    if (selA === personId) selA = "";
    if (selB === personId) selB = "";
    if (lastCmp && (lastCmp.a.id === personId || lastCmp.b.id === personId)) {
      lastCmp = null;
      isolatedAspectId = "";
    }
    const mount = typeof document !== "undefined" ? document.getElementById("mysky-two-skies-card") : null;
    if (mount && !lastCmp) {
      const prev = mount.querySelector(".mysky-ts-body");
      if (prev) prev.textContent = "";
    }
  }

  function openSharedMomentModal(lang, opts) {
    opts = opts || {};
    const BT = global.SkyBirthTime;
    const S = global.SkyMySkySession;
    if (!BT || !S) return;
    if (!sharedModalEl) {
      sharedModalEl = document.createElement("div");
      sharedModalEl.id = "mysky-shared-modal";
      sharedModalEl.className = "mysky-modal";
      sharedModalEl.hidden = true;
      sharedModalEl.setAttribute("role", "dialog");
      sharedModalEl.setAttribute("aria-modal", "true");
      document.body.appendChild(sharedModalEl);
    }
    const vi = isVi(lang);
    sharedModalEl.textContent = "";
    const card = document.createElement("div");
    card.className = "mysky-modal-card";

    const h = document.createElement("h3");
    h.style.cssText = "margin:0;font-size:17px;color:#dfbc72;font-weight:700";
    h.textContent = txt(lang, "✨ Ngày chúng ta gặp nhau", "✨ A shared moment");
    card.appendChild(h);

    const sub = document.createElement("p");
    sub.style.cssText = "margin:0;font-size:12px;color:#cbd2df;line-height:1.4";
    sub.textContent = txt(lang,
      "Chọn một ngày kỷ niệm bất kỳ — không suy đoán từ lá số và không tự động lưu.",
      "Pick any shared date — never guessed from charts and never saved automatically.");
    card.appendChild(sub);

    const mkField = (label, el) => {
      const l = document.createElement("label");
      l.textContent = label;
      l.appendChild(el);
      card.appendChild(l);
      return el;
    };
    const titleInp = document.createElement("input");
    titleInp.type = "text";
    titleInp.maxLength = 60;
    titleInp.placeholder = txt(lang, "Ví dụ: Ngày đầu gặp nhau / Kỷ niệm", "e.g. First meeting / Anniversary");
    mkField(txt(lang, "Tiêu đề (tùy chọn)", "Title (optional)"), titleInp);

    const dateInp = document.createElement("input");
    dateInp.type = "date";
    dateInp.value = "2024-06-15";
    mkField(txt(lang, "Ngày", "Date"), dateInp);

    const timeInp = document.createElement("input");
    timeInp.type = "time";
    mkField(txt(lang, "Giờ (bỏ trống = giờ minh họa)", "Time (blank = illustrative)"), timeInp);

    const citySel = document.createElement("select");
    (BT.OFFLINE_BIRTH_CITIES || []).forEach((c) => {
      const o = document.createElement("option");
      o.value = `${c.en}|${c.lat}|${c.lon}|${c.tz}`;
      o.textContent = vi ? `${c.name} (${c.tz})` : `${c.en} (${c.tz})`;
      citySel.appendChild(o);
    });
    mkField(txt(lang, "Địa điểm (offline)", "Place (offline)"), citySel);

    const msg = document.createElement("p");
    msg.style.cssText = "margin:0;font-size:12px;color:#f0ca7d";
    card.appendChild(msg);

    const row = document.createElement("div");
    row.className = "mysky-seg";
    const go = document.createElement("button");
    go.type = "button";
    go.className = "mysky-btn is-gold";
    go.textContent = txt(lang, "Mở bầu trời thứ ba", "Open third sky");
    const cl = document.createElement("button");
    cl.type = "button";
    cl.className = "mysky-btn";
    cl.textContent = txt(lang, "Đóng", "Close");
    cl.addEventListener("click", () => { sharedModalEl.hidden = true; });

    go.addEventListener("click", () => {
      const pts = citySel.value.split("|");
      const res = BT.resolveBirthInstant({ dob: dateInp.value, birthTime: timeInp.value, birthTz: pts[3] });
      if (!res.ok) {
        msg.textContent = txt(lang, "Ngày hoặc giờ không hợp lệ tại múi giờ này.", "Invalid date or time for this timezone.");
        return;
      }
      sharedModalEl.hidden = true;
      if (opts.attachHost) opts.attachHost();
      const title = titleInp.value.trim() || txt(lang, "Khoảnh khắc chung", "A shared moment");
      const obs = { lat: Number(pts[1]), lon: Number(pts[2]), tz: pts[3], locName: pts[0] };
      S.openMySky({
        source: "shared",
        kind: "shared",
        bodyId: "Moon",
        instantMs: res.utcMs,
        observerOverride: obs,
        privateSession: true,
        birthContext: {
          birthMs: res.utcMs,
          tz: pts[3],
          certainty: res.status,
          place: `${title} · ${pts[0]}`,
          birthObs: obs,
          usingCurrentLoc: false,
        },
      });
    });

    row.appendChild(go);
    row.appendChild(cl);
    card.appendChild(row);
    sharedModalEl.appendChild(card);
    sharedModalEl.hidden = false;
  }

  function renderHost(opts) {
    opts = opts || {};
    const container = opts.container || (typeof document !== "undefined" ? document.getElementById("tuvi-rel-view") : null);
    if (!container) return;
    const people = Array.isArray(opts.people) ? opts.people : [];
    const lang = opts.lang || "en";
    const vi = isVi(lang);
    const A = global.Astronomy;
    const MS = global.SkyMyStar;
    const BT = global.SkyBirthTime;
    const R = global.SkyReflection;

    let card = document.getElementById("mysky-two-skies-card");
    if (!card) {
      card = document.createElement("div");
      card.id = "mysky-two-skies-card";
      card.className = "e-card-gold p-3.5 space-y-2.5";
      container.insertBefore(card, container.firstChild);
    }
    card.textContent = "";

    const head = document.createElement("div");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap";
    const hTitle = document.createElement("h3");
    hTitle.style.cssText = "margin:0;font-size:14px;font-weight:700;color:#dfbc72";
    hTitle.textContent = txt(lang, "🌌 Hai bầu trời · Two Skies", "🌌 Two Skies");
    head.appendChild(hTitle);

    const sharedBtn = document.createElement("button");
    sharedBtn.type = "button";
    sharedBtn.className = "mysky-btn";
    sharedBtn.textContent = txt(lang, "✨ Ngày chúng ta gặp nhau", "✨ A shared moment");
    sharedBtn.addEventListener("click", () => openSharedMomentModal(lang, opts));
    head.appendChild(sharedBtn);
    card.appendChild(head);

    const intro = document.createElement("p");
    intro.style.cssText = "margin:0;font-size:12px;color:#cbd2df;line-height:1.4";
    intro.textContent = txt(lang,
      "So sánh trung lập hai thời điểm sinh trên cùng vòng kinh độ hoàng đạo (A: vòng vàng ○, B: hình thoi xanh ◇). Không mặc định tình cảm và không sửa hồ sơ chính.",
      "Neutral comparison of two birth instants on a shared tropical ring (A: gold circle ○, B: blue diamond ◇). Never assumes romance or alters your main profile.");
    card.appendChild(intro);

    if (!people.length) {
      const empty = document.createElement("p");
      empty.style.cssText = "margin:0;font-size:12px;color:#f0ca7d";
      empty.textContent = txt(lang, "Hãy thêm hồ sơ A để bắt đầu so sánh hai bầu trời.", "Add profile A to start comparing two skies.");
      card.appendChild(empty);
      return;
    }

    if (!selA || !people.some((p) => p.id === selA)) selA = people[0].id;
    if (tempB) {
      // keep temporary local 2nd person
    } else if (!selB || selB === selA || !people.some((p) => p.id === selB)) {
      const other = people.find((p) => p.id !== selA);
      selB = other ? other.id : "";
    }

    const pickRow = document.createElement("div");
    pickRow.className = "mysky-seg";
    pickRow.style.alignItems = "center";

    const mkSel = (lblTxt, val, onChange, includeTemp) => {
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", lblTxt);
      sel.style.cssText = "min-height:44px;border-radius:10px;background:#141926;color:#f4f0e8;border:1px solid rgba(244,240,232,0.22);padding:0 10px;font-size:13px;max-width:46%";
      people.forEach((p) => {
        const o = document.createElement("option");
        o.value = p.id;
        o.textContent = p.name || p.dob;
        if (p.id === val) o.selected = true;
        sel.appendChild(o);
      });
      if (includeTemp && tempB) {
        const o = document.createElement("option");
        o.value = "__temp_b__";
        o.textContent = `${tempB.name} (${txt(lang, "tạm", "temp")})`;
        o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener("change", () => onChange(sel.value));
      return sel;
    };

    const sA = mkSel("Person A", selA, (v) => {
      if (v === selB) selB = selA;
      selA = v;
      isolatedAspectId = "";
      renderHost(opts);
    }, false);
    const swapBtn = document.createElement("button");
    swapBtn.type = "button";
    swapBtn.className = "mysky-btn";
    swapBtn.setAttribute("aria-label", txt(lang, "Đổi chỗ A và B", "Swap A and B"));
    swapBtn.textContent = "⇄";
    swapBtn.addEventListener("click", () => {
      if (!selB && !tempB) return;
      if (tempB) {
        // Cannot swap temp object into roster slot; display note
        return;
      }
      const tmp = selA;
      selA = selB;
      selB = tmp;
      isolatedAspectId = "";
      renderHost(opts);
    });
    const sB = mkSel("Person B", tempB ? "__temp_b__" : selB, (v) => {
      if (v === "__temp_b__") return;
      tempB = null;
      if (v === selA) selA = selB || people[0].id;
      selB = v;
      isolatedAspectId = "";
      renderHost(opts);
    }, true);
    pickRow.appendChild(sA);
    pickRow.appendChild(swapBtn);
    pickRow.appendChild(sB);
    card.appendChild(pickRow);

    // Local temporary 2nd person entry (especially useful when only 1 profile exists)
    const tempWrap = document.createElement("details");
    tempWrap.open = people.length < 2 && !tempB;
    const tempSum = document.createElement("summary");
    tempSum.style.cssText = "cursor:pointer;color:#dfbc72;font-size:12px;min-height:36px;display:flex;align-items:center";
    tempSum.textContent = txt(lang, "+ Nhập người thứ 2 tạm thời (không lưu)", "+ Enter temporary 2nd person (not saved)");
    tempWrap.appendChild(tempSum);
    const tForm = document.createElement("div");
    tForm.className = "mysky-seg";
    tForm.style.marginTop = "6px";
    const tName = document.createElement("input");
    tName.type = "text";
    tName.placeholder = txt(lang, "Tên (tùy chọn)", "Name (optional)");
    tName.value = (tempB && tempB.name) || "B";
    tName.style.cssText = "min-height:44px;border-radius:10px;background:#141926;color:#f4f0e8;border:1px solid rgba(244,240,232,0.22);padding:0 10px;width:90px";
    const tDob = document.createElement("input");
    tDob.type = "date";
    tDob.value = (tempB && tempB.dob) || "1998-06-15";
    tDob.style.cssText = "min-height:44px;border-radius:10px;background:#141926;color:#f4f0e8;border:1px solid rgba(244,240,232,0.22);padding:0 8px";
    const tTime = document.createElement("input");
    tTime.type = "time";
    tTime.value = (tempB && tempB.birthTime) || "22:15";
    tTime.style.cssText = "min-height:44px;border-radius:10px;background:#141926;color:#f4f0e8;border:1px solid rgba(244,240,232,0.22);padding:0 8px";
    const tTz = document.createElement("input");
    tTz.type = "text";
    tTz.value = (tempB && tempB.birthTz) || "America/New_York";
    tTz.style.cssText = "min-height:44px;border-radius:10px;background:#141926;color:#f4f0e8;border:1px solid rgba(244,240,232,0.22);padding:0 8px;width:155px";
    const tApply = document.createElement("button");
    tApply.type = "button";
    tApply.className = "mysky-btn is-gold";
    tApply.textContent = txt(lang, "So sánh tạm", "Compare temp");
    tApply.addEventListener("click", () => {
      tempB = { id: "__temp_b__", name: tName.value.trim() || "B", dob: tDob.value, birthTime: tTime.value, birthTz: tTz.value.trim() || "UTC" };
      isolatedAspectId = "";
      renderHost(opts);
    });
    tForm.appendChild(tName);
    tForm.appendChild(tDob);
    tForm.appendChild(tTime);
    tForm.appendChild(tTz);
    tForm.appendChild(tApply);
    tempWrap.appendChild(tForm);
    card.appendChild(tempWrap);

    const pA = people.find((p) => p.id === selA);
    const pB = tempB || people.find((p) => p.id === selB && p.id !== selA);
    if (!pA || !pB) return;

    const cmp = comparePeople(A, MS, BT, R, pA, pB);
    lastCmp = cmp;
    if (!cmp) return;

    const body = document.createElement("div");
    body.className = "mysky-ts-body space-y-2.5";

    // 3 View Buttons: Sky A | Sky B | Overlay on Sky Dome (EQJ)
    const actions = document.createElement("div");
    actions.className = "mysky-seg";
    const mkAct = (label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mysky-btn " + (cls || "");
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    };
    actions.appendChild(mkAct(`○ ${txt(lang, "Trời", "Sky")} ${cmp.a.name}`, "", () => opts.openBirthSky && opts.openBirthSky(pA, { source: "two_skies" })));
    actions.appendChild(mkAct(`◇ ${txt(lang, "Trời", "Sky")} ${cmp.b.name}`, "", () => opts.openBirthSky && opts.openBirthSky(pB, { source: "two_skies" })));
    actions.appendChild(mkAct(txt(lang, "Phủ trên thiên cầu (EQJ)", "Overlay on Sky Dome (EQJ)"), "is-gold", () => {
      if (!global.SkyMySkySession) return;
      if (opts.attachHost) opts.attachHost();
      global.SkyMySkySession.openMySky({
        source: "two_skies",
        kind: "compare",
        bodyId: "Sun",
        instantMs: cmp.a.birthMs,
        observerOverride: cmp.a.obs,
        privateSession: true,
        twoSkies: {
          a: { name: cmp.a.name, birthMs: cmp.a.birthMs },
          b: { name: cmp.b.name, birthMs: cmp.b.birthMs },
          label: txt(lang, "Hai thời điểm được chồng lên nhau (EQJ)", "Two moments overlaid (EQJ)"),
        },
      });
    }));
    body.appendChild(actions);

    const svgWrap = document.createElement("div");
    svgWrap.style.cssText = "display:flex;justify-content:center;padding:4px 0";
    svgWrap.innerHTML = buildDualRingSvg(cmp, { isolatedId: isolatedAspectId, lang });
    svgWrap.querySelectorAll("[data-chord-id]").forEach((line) => {
      line.addEventListener("click", () => {
        const cid = line.getAttribute("data-chord-id");
        isolatedAspectId = isolatedAspectId === cid ? "" : cid;
        renderHost(opts);
      });
    });
    body.appendChild(svgWrap);

    const legend = document.createElement("p");
    legend.style.cssText = "margin:0;font-size:12px;color:#cbd2df;text-align:center";
    legend.textContent = `○ ${cmp.a.name} (${txt(lang, "vàng, nét liền", "gold, solid")}) · ◇ ${cmp.b.name} (${txt(lang, "xanh, nét đứt", "blue, dashed")})`;
    body.appendChild(legend);

    // Top 3 aspects initially (expandable)
    const aspCount = cmp.aspects.length;
    if (!aspCount) {
      const none = document.createElement("p");
      none.style.cssText = "margin:0;font-size:12px;color:#aeb6c7;text-align:center";
      none.textContent = txt(lang, "Không có góc chiếu nào lọt ngưỡng giữa hai bầu trời.", "No cross-aspect falls inside orb between these two skies.");
      body.appendChild(none);
    } else {
      const limit = showAllAspects ? Math.min(aspCount, 12) : Math.min(3, aspCount);
      for (let i = 0; i < limit; i++) {
        const h = cmp.aspects[i];
        const isIso = isolatedAspectId === h.id;
        const row = document.createElement("button");
        row.type = "button";
        row.className = "mysky-btn" + (isIso ? " is-active" : "");
        row.style.cssText = "width:100%;display:flex;flex-direction:column;align-items:flex-start;padding:8px 10px;text-align:left;white-space:normal;gap:3px";
        const topLine = document.createElement("span");
        topLine.style.fontWeight = "700";
        topLine.textContent = `○ ${h.aId} ${isVi(lang) ? h.aspect.vi : h.aspect.en} ◇ ${h.bId} (±${h.orb.toFixed(1)}°)`;
        const qLine = document.createElement("span");
        qLine.style.cssText = "font-size:12px;color:#cbd2df;font-weight:400";
        qLine.textContent = aspectQuestion(h.aspect.key, lang);
        row.appendChild(topLine);
        row.appendChild(qLine);
        row.addEventListener("click", () => {
          isolatedAspectId = isolatedAspectId === h.id ? "" : h.id;
          renderHost(opts);
        });
        body.appendChild(row);
      }
      if (aspCount > 3) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "mysky-btn";
        more.textContent = showAllAspects
          ? txt(lang, "Thu gọn", "Show fewer")
          : txt(lang, `Xem thêm (${aspCount - 3} góc)`, `Show more (${aspCount - 3} aspects)`);
        more.addEventListener("click", () => { showAllAspects = !showAllAspects; renderHost(opts); });
        body.appendChild(more);
      }
    }

    card.appendChild(body);
  }

  const api = {
    comparePeople,
    buildDualRingSvg,
    renderHost,
    openSharedMomentModal,
    handlePersonDeleted,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyTwoSkies = api;
})(typeof window !== "undefined" ? window : globalThis);
