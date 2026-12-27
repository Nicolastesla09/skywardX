/* SkyReflection (SKY-208 B3): Pure aspect engine, 3-part sourced reflection cards,
   independent Astronomy / Vietnamese / Western layers, topic-specific prompts,
   Why-am-I-seeing-this inspector, and Lunar New Year (Tet) Cuu Dieu transition banner.
   No luck scores, fate percentages, fear-mongering predictions, or fake fallback aspects.
   Pure UMD: module.exports under Node, window.SkyReflection in the browser. */
(function (global) {
  "use strict";

  const ASPECTS = [
    { key: "conjunction", ang: 0, maxOrb: 8, vi: "Trùng tụ 0°", en: "Conjunction 0°" },
    { key: "sextile", ang: 60, maxOrb: 6, vi: "Lục hợp 60°", en: "Sextile 60°" },
    { key: "square", ang: 90, maxOrb: 7, vi: "Vuông góc 90°", en: "Square 90°" },
    { key: "trine", ang: 120, maxOrb: 7, vi: "Tam hợp 120°", en: "Trine 120°" },
    { key: "opposition", ang: 180, maxOrb: 8, vi: "Đối xung 180°", en: "Opposition 180°" },
  ];

  const TOPICS = ["general", "work", "relationships", "personal"];
  const TOPIC_LABELS = {
    general: { vi: "Chung", en: "General" },
    work: { vi: "Công việc", en: "Work" },
    relationships: { vi: "Quan hệ", en: "Relationships" },
    personal: { vi: "Bản thân", en: "Personal" },
  };

  const PROMPTS = {
    station: {
      general: {
        vi: "Khi hướng chuyển động biểu kiến đổi chiều, điều gì đáng để bạn tạm dừng và kiểm tra lại?",
        en: "As apparent motion changes direction, what is worth pausing to re-check?",
      },
      work: {
        vi: "Có bản nháp, số liệu hay kế hoạch cũ nào bạn muốn rà soát lại trước khi gửi đi?",
        en: "Is there a draft, figure, or existing plan you want to review once more before sending?",
      },
      relationships: {
        vi: "Có cuộc trò chuyện nào bạn muốn đọc lại thật bình tĩnh trước khi trả lời?",
        en: "Is there a conversation you want to re-read calmly before replying?",
      },
      personal: {
        vi: "Thói quen nhỏ nào gần đây chạy theo quán tính mà bạn muốn điều chỉnh nhẹ?",
        en: "Which small habit has been running on autopilot that you would like to gently adjust?",
      },
    },
    ingress: {
      general: {
        vi: "Một chu kỳ mới trong lịch thiên văn vừa mở ra — bạn muốn đặt trọng tâm nào cho chặng tới?",
        en: "A new cycle on the ecliptic begins — what single focus do you want to bring into it?",
      },
      work: {
        vi: "Trong tuần tới, đâu là một việc ưu tiên rõ ràng nhất bạn muốn hoàn thành trọn vẹn?",
        en: "Over the next week, which single priority deserves your full attention?",
      },
      relationships: {
        vi: "Bạn muốn thể hiện sự quan tâm bằng một hành động đơn giản nào với người gần gũi nhất?",
        en: "What simple gesture would express care to someone close to you right now?",
      },
      personal: {
        vi: "Môi trường hoặc nhịp sinh hoạt nào đang giúp bạn tập trung và dễ thở hơn?",
        en: "What setting or daily rhythm helps you feel clearest and most rested right now?",
      },
    },
    conj: {
      general: {
        vi: "Hai hướng chuyển động gặp nhau trên kinh độ hoàng đạo — điều gì cần bạn phối hợp hài hòa lúc này?",
        en: "Two apparent paths align in ecliptic longitude — what two priorities need balance right now?",
      },
      work: {
        vi: "Bạn có thể gộp hai đầu việc liên quan để làm gọn và giảm phân tâm không?",
        en: "Can you align two overlapping tasks to simplify your focus?",
      },
      relationships: {
        vi: "Có góc nhìn chung nào giữa bạn và người đối diện mà cả hai đang bỏ qua?",
        en: "Is there a shared priority you and someone else might both be overlooking?",
      },
      personal: {
        vi: "Khi suy nghĩ và cảm xúc đi cùng một hướng, bạn thấy điều gì rõ ràng nhất?",
        en: "When your head and energy point the same way, what feels clearest?",
      },
    },
    birth: {
      general: {
        vi: "Nhìn lại bầu trời lúc sinh so với hiện tại, điều gì ở bạn vẫn bền bỉ và điều gì đã trưởng thành?",
        en: "Comparing the sky at birth with now, what feels steady in you and what has grown?",
      },
      work: {
        vi: "Kỹ năng nền tảng nào theo bạn từ lâu nay vẫn đang tạo ra giá trị thật trong công việc?",
        en: "Which long-standing strength continues to serve your work well?",
      },
      relationships: {
        vi: "Ký ức hoặc sự đồng hành nào khiến bạn thấy trân trọng khi nhìn lại chặng đường đã qua?",
        en: "Which connection or shared memory stands out gratefully when you look back?",
      },
      personal: {
        vi: "Nếu gửi một câu ngắn cho chính mình của năm ấy, bạn sẽ viết điều gì?",
        en: "If you wrote one honest sentence to yourself back then, what would it say?",
      },
    },
    default: {
      general: {
        vi: "Dành một phút quan sát chuyển động chậm của bầu trời — điều gì đang thay đổi và điều gì giữ nguyên?",
        en: "Take a quiet minute with the sky's slow motion — what is shifting and what remains steady?",
      },
      work: {
        vi: "Việc nào hôm nay cần sự kiên nhẫn thay vì tốc độ?",
        en: "Which task today rewards patience more than speed?",
      },
      relationships: {
        vi: "Bạn có thể lắng nghe trọn vẹn một người mà chưa vội đưa lời khuyên không?",
        en: "Can you listen fully to someone without rushing to advise?",
      },
      personal: {
        vi: "Khoảng nghỉ ngắn nào hôm nay giúp đầu óc bạn dịu lại?",
        en: "What brief pause today would give your mind room to breathe?",
      },
    },
  };

  const DISCLAIMER = {
    vi: "Vị trí được tính bằng mô hình thiên văn. Diễn giải chiêm tinh chỉ để chiêm nghiệm.",
    en: "Positions are calculated from astronomical models. Astrology readings are for reflection.",
  };

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);

  function wrap180(deg) {
    let d = ((deg % 360) + 540) % 360 - 180;
    if (d === -180 && deg > 0) d = 180;
    return d;
  }

  /* Pure tropical-longitude aspect calculation.
     NEVER returns fake fallback aspects — returns [] when nothing falls inside orb! */
  function computeAspects(bodiesA, bodiesB, opts) {
    opts = opts || {};
    const aspects = Array.isArray(opts.aspects) ? opts.aspects : ASPECTS;
    const prefixA = opts.prefixA || "A";
    const prefixB = opts.prefixB || "B";
    const skipSame = !!opts.skipSame;
    const listA = Array.isArray(bodiesA) ? bodiesA : [];
    const listB = Array.isArray(bodiesB) ? bodiesB : [];
    const hits = [];

    for (let i = 0; i < listA.length; i++) {
      const a = listA[i];
      if (!a || !Number.isFinite(a.lon)) continue;
      for (let j = 0; j < listB.length; j++) {
        const b = listB[j];
        if (!b || !Number.isFinite(b.lon)) continue;
        if (skipSame && a.id === b.id) continue;
        const delta = Math.abs(wrap180(a.lon - b.lon));
        for (let k = 0; k < aspects.length; k++) {
          const asp = aspects[k];
          const maxOrb = Number.isFinite(asp.maxOrb) ? asp.maxOrb : asp.orb;
          if (!Number.isFinite(maxOrb)) continue;
          const orb = Math.abs(delta - asp.ang);
          if (orb <= maxOrb) {
            const id = `${prefixA}:${a.id}|${asp.key}|${prefixB}:${b.id}`;
            hits.push({
              id,
              aId: a.id,
              bId: b.id,
              aLon: a.lon,
              bLon: b.lon,
              delta,
              angle: asp.ang,
              orb,
              maxOrb,
              aspect: asp,
              convention: "tropical_ecliptic_longitude",
            });
          }
        }
      }
    }

    hits.sort((x, y) => {
      if (Math.abs(x.orb - y.orb) > 1e-9) return x.orb - y.orb;
      return x.id.localeCompare(y.id);
    });
    return hits;
  }

  /* Detect whether scrubbing crossed Lunar New Year and changed the Cuu Dieu year star */
  function detectTetTransition(MS, birthMs, gender, anchorMs, cursorMs, lang, lunarObj) {
    const lunarFn = (lunarObj && typeof lunarObj.convertSolar2Lunar === "function")
      ? lunarObj.convertSolar2Lunar
      : (global.SkyLunar && typeof global.SkyLunar.convertSolar2Lunar === "function")
        ? global.SkyLunar.convertSolar2Lunar
        : (typeof global.convertSolar2Lunar === "function" ? global.convertSolar2Lunar : null);
    if (!MS || !lunarFn || !Number.isFinite(birthMs) || !Number.isFinite(anchorMs) || !Number.isFinite(cursorMs)) return null;
    if (gender !== "male" && gender !== "female") return null;
    try {
      const toLunarYear = (ms) => {
        const d = new Date(ms + 7 * 3600e3);
        return lunarFn(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear(), 7).year;
      };
      const birthLunar = toLunarYear(birthMs);
      const yrA = toLunarYear(anchorMs);
      const yrB = toLunarYear(cursorMs);
      if (yrA === yrB) return null;
      const starA = MS.cuuDieu(MS.tuoiMu(birthLunar, yrA), gender);
      const starB = MS.cuuDieu(MS.tuoiMu(birthLunar, yrB), gender);
      if (!starA || !starB) return null;
      if (starA.body === starB.body && starA.vi === starB.vi) return null;
      const vi = isVi(lang);
      return {
        fromYear: yrA,
        toYear: yrB,
        fromStar: vi ? starA.vi : starA.en,
        toStar: vi ? starB.vi : starB.en,
        toBody: starB.body,
        message: vi
          ? `Qua Tết âm lịch (${yrA} → ${yrB}): sao năm đổi từ ${starA.vi} sang ${starB.vi}. Mục tiêu hiện tại vẫn giữ nguyên.`
          : `Crossed Lunar New Year (${yrA} → ${yrB}): year star changes from ${starA.en} to ${starB.en}. Current target stays locked.`,
      };
    } catch (_) {
      return null;
    }
  }

  /* Build deterministic 3-part sourced reflection (zero fake claims, zero luck scores) */
  function buildEventReflection(ctx) {
    ctx = ctx || {};
    const lang = ctx.lang || "en";
    const vi = isVi(lang);
    const bodyId = ctx.bodyId || "Sun";
    const ev = ctx.event || null;
    const isNode = bodyId === "NorthNode" || bodyId === "SouthNode";
    const topic = TOPICS.includes(ctx.topic) ? ctx.topic : "general";
    const layers = ctx.layers || { astronomy: true, vietnamese: false, western: false };
    const isNow = Number.isFinite(ctx.nowMs) && Number.isFinite(ctx.cursorMs)
      ? Math.abs(ctx.cursorMs - ctx.nowMs) < 3600e3 * 6
      : true;

    const bodyLabel = ctx.bodyLabel || bodyId;
    const promptKey = ctx.kind === "birth"
      ? "birth"
      : ev && ev.kind === "station"
        ? "station"
        : ev && ev.kind === "ingress"
          ? "ingress"
          : ev && ev.kind === "conj"
            ? "conj"
            : "default";

    // Part 1: Astronomical facts (simulated model, never claimed as direct observation)
    let skyText = "";
    if (isNode) {
      skyText = vi
        ? "Đây là điểm giao quỹ đạo trung bình của Mặt Trăng với hoàng đạo, không nhìn thấy bằng mắt thường và không có độ sáng, giờ mọc/lặn hay hướng dẫn AR."
        : "This is an orbital crossing point (mean lunar node). It has no visible light, magnitude, rise/set time, or AR sighting guide.";
    } else if (ev && ev.kind === "station") {
      const dir = ev.dir === "retro"
        ? txt(lang, "nghịch hành", "retrograde")
        : txt(lang, "thuận hành", "direct");
      skyText = vi
        ? `Nhìn từ Trái Đất (mô hình tính toán), ${bodyLabel} bắt đầu dịch ${dir} so với nền sao. Kéo qua dấu mốc để xem hướng thay đổi.`
        : `From Earth (calculated model), ${bodyLabel} turns ${dir} against the background stars. Scrub across the marker to see the path reverse.`;
    } else if (ev && ev.kind === "ingress") {
      skyText = vi
        ? `${bodyLabel} đi qua ranh giới một đoạn 30° trên hoàng đạo nhiệt đới (quy ước chia đều, tách biệt với chòm sao thật phía sau).`
        : `${bodyLabel} crosses a 30° tropical ecliptic sign boundary (an equal mathematical division, separate from the real IAU constellation behind it).`;
    } else if (ev && ev.kind === "conj") {
      const sepStr = Number.isFinite(ev.sepDeg)
        ? (vi ? ` Khoảng cách góc thực: ${ev.sepDeg.toFixed(1)}° (chỉ đồng kinh độ, không hàm ý che khuất hay va chạm).` : ` True angular separation: ${ev.sepDeg.toFixed(1)}° (equal ecliptic longitude only — not an eclipse or collision).`)
        : "";
      skyText = vi
        ? `${bodyLabel} có cùng kinh độ hoàng đạo với thiên thể còn lại theo mô hình Astronomy Engine.${sepStr}`
        : `${bodyLabel} shares the same ecliptic longitude with the paired body in Astronomy Engine.${sepStr}`;
    } else if (ctx.kind === "birth") {
      skyText = vi
        ? "Vị trí các thiên thể tại thời điểm và nơi sinh được dựng bằng mô hình Astronomy Engine. Dấu rỗng (○) là lúc sinh, dấu đặc (●) là mốc đang xem."
        : "Celestial positions at the birth instant and place are simulated with Astronomy Engine. Hollow markers (○) show birth; solid markers (●) show the cursor instant.";
    } else {
      skyText = vi
        ? `Vị trí của ${bodyLabel} được tính từ mô hình thiên văn trên máy cho thời điểm đang chọn (không phải số đo trực tiếp).`
        : `${bodyLabel}'s position is calculated locally from astronomical models for the selected instant (not a direct observation).`;
    }

    // Part 2: Cultural traditions — strictly separated and gated by layer toggles
    const traditions = [];
    if (layers.vietnamese) {
      traditions.push({
        source: "vietnamese",
        title: txt(lang, "Theo dân gian Việt Nam (Cửu Diệu)", "Vietnamese tradition (Cửu Diệu)"),
        text: isNode
          ? txt(lang, "La Hầu / Kế Đô trong bảng Cửu Diệu nội bộ được ánh xạ tới hai nút quỹ đạo trung bình của Mặt Trăng; không tự gán chính tinh Tử Vi thành sao thật.", "La Hầu / Kế Đô in the local Cửu Diệu table map to the Moon's mean orbital nodes; Tử Vi major stars are not mapped onto real sky objects.")
          : txt(lang, "Hệ Cửu Diệu gắn năm âm lịch với một sao truyền thống để chiêm nghiệm, không dự báo tai nạn, bệnh tật hay tài vận.", "The Cửu Diệu tradition links each lunar year to a symbolic star for reflection — never for predicting harm, illness, or fortune."),
      });
    }
    if (layers.western) {
      traditions.push({
        source: "western",
        title: txt(lang, "Theo chiêm tinh phương Tây", "Western astrology"),
        text: ev && ev.kind === "station"
          ? txt(lang, "Giai đoạn đổi chiều thường gắn với việc xem lại những điều đã trao đổi, kế hoạch cũ và giả định ban đầu.", "A stationary turn is traditionally used as a cue to revisit past exchanges, plans, and initial assumptions.")
          : txt(lang, "Dùng cung nhiệt đới 30° và góc chiếu kinh độ hoàng đạo (0°±8, 60°±6, 90°±7, 120°±7, 180°±8). Góc trên vòng hoàng đạo không nhất thiết là góc nhìn thực trên trời.", "Uses 30° tropical signs and ecliptic-longitude aspects (0°±8, 60°±6, 90°±7, 120°±7, 180°±8). Chart angles differ from direct sky angular separation."),
      });
    }

    // Part 3: Reflection prompt (Today vs At this moment)
    const promptObj = (PROMPTS[promptKey] && PROMPTS[promptKey][topic]) || PROMPTS.default.general;
    const promptTitle = isNow
      ? txt(lang, "Gợi ý hôm nay", "Today's prompt")
      : txt(lang, "Tại thời điểm đang xem", "At this moment");

    const why = [
      `UTC: ${Number.isFinite(ctx.cursorMs) ? new Date(ctx.cursorMs).toISOString().slice(0, 16) + "Z" : "—"}`,
      `Model: Astronomy Engine (calculated, not observed)`,
      ctx.bodyWhere && ctx.bodyWhere.con
        ? `${txt(lang, "Chòm sao thật (IAU)", "Real constellation (IAU)")}: ${ctx.bodyWhere.con.name || ctx.bodyWhere.con.symbol || ctx.bodyWhere.con}`
        : null,
      ctx.signName ? `${txt(lang, "Cung nhiệt đới", "Tropical sign")}: ${ctx.signName}` : null,
      `Orbs: 0°±8°, 60°±6°, 90°±7°, 120°±7°, 180°±8°`,
    ].filter(Boolean);

    return {
      skyTitle: txt(lang, "Trên bầu trời", "What happens in the sky"),
      skyText,
      traditions,
      promptTitle,
      promptText: vi ? promptObj.vi : promptObj.en,
      topic,
      why,
      whyLabel: txt(lang, "Vì sao tôi thấy điều này?", "Why am I seeing this?"),
      disclaimer: vi ? DISCLAIMER.vi : DISCLAIMER.en,
    };
  }

  /* Render independent layer toggles, Tet banner, 3-part card & Why inspector inside #mysky-reflection-mount */
  function renderControls(st, mount, lang, bodyWhere) {
    if (!mount) return;
    mount.textContent = "";
    if (!st) return;
    const S = global.SkyMySkySession;
    const MS = global.SkyMyStar;
    const A = global.Astronomy;
    const layers = st.layers || { astronomy: true, vietnamese: false, western: false };
    const topic = TOPICS.includes(st.topic) ? st.topic : "general";

    const lbl = document.createElement("p");
    lbl.className = "mysky-section-lbl";
    lbl.textContent = txt(lang, "Lớp ý nghĩa (độc lập với tọa độ trời)", "Meaning layers (independent of sky coordinates)");
    mount.appendChild(lbl);

    const toggleRow = document.createElement("div");
    toggleRow.className = "mysky-seg";
    const mkBtn = (label, active, fn, disabled) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mysky-btn" + (active ? " is-active" : "");
      b.textContent = label;
      b.setAttribute("aria-pressed", String(!!active));
      if (disabled) b.disabled = true;
      else b.addEventListener("click", fn);
      return b;
    };
    toggleRow.appendChild(mkBtn(txt(lang, "Thiên văn", "Astronomy"), true, () => {}, true));
    toggleRow.appendChild(mkBtn(txt(lang, "Dân gian VN", "Vietnamese"), !!layers.vietnamese, () => S && S.setLayer("vietnamese", !layers.vietnamese)));
    toggleRow.appendChild(mkBtn(txt(lang, "Phương Tây", "Western"), !!layers.western, () => S && S.setLayer("western", !layers.western)));
    mount.appendChild(toggleRow);

    // Optional Tet Cuu Dieu transition banner when birth context has dob + gender
    const bc = st.birthContext;
    if (MS && bc && Number.isFinite(bc.birthMs) && (bc.gender === "male" || bc.gender === "female")) {
      const tet = detectTetTransition(MS, bc.birthMs, bc.gender, st.capturedNowMs || Date.now(), st.cursorMs, lang);
      if (tet) {
        const tb = document.createElement("div");
        tb.className = "mysky-horizon-warn";
        tb.style.marginTop = "6px";
        const tp = document.createElement("span");
        tp.textContent = tet.message + " ";
        tb.appendChild(tp);
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "mysky-btn";
        sw.style.marginTop = "4px";
        sw.textContent = txt(lang, `Chuyển sang ${tet.toStar}`, `Switch to ${tet.toStar}`);
        sw.addEventListener("click", () => {
          if (S) S.patch({ bodyId: tet.toBody });
        });
        tb.appendChild(sw);
        mount.appendChild(tb);
      }
    }

    // Topic selector
    const tRow = document.createElement("div");
    tRow.className = "mysky-seg";
    tRow.style.marginTop = "6px";
    TOPICS.forEach((tk) => {
      const tl = isVi(lang) ? TOPIC_LABELS[tk].vi : TOPIC_LABELS[tk].en;
      tRow.appendChild(mkBtn(tl, topic === tk, () => S && S.patch({ topic: tk })));
    });
    mount.appendChild(tRow);

    const bodyLabel = MS && MS.bodyName ? MS.bodyName(st.bodyId, lang, false) : st.bodyId;
    let signName = "";
    if (A && MS && Number.isFinite(st.cursorMs)) {
      try {
        const lon = MS.eclLon(A, st.bodyId, st.cursorMs, false);
        const s = MS.SIGNS[Math.floor(((lon % 360) + 360) % 360 / 30)];
        signName = s ? `${s.sym} ${isVi(lang) ? s.vi : s.en}` : "";
      } catch (_) {}
    }

    const refl = buildEventReflection({
      lang,
      bodyId: st.bodyId,
      bodyLabel,
      kind: st.kind,
      event: st.selectedEvent,
      layers,
      topic,
      nowMs: st.capturedNowMs,
      cursorMs: st.cursorMs,
      bodyWhere,
      signName,
    });

    const card = document.createElement("div");
    card.className = "mysky-refl-card";
    card.style.marginTop = "6px";

    const addSec = (title, body) => {
      const h = document.createElement("h4");
      h.textContent = title;
      const p = document.createElement("p");
      p.style.margin = "0";
      p.textContent = body;
      card.appendChild(h);
      card.appendChild(p);
    };

    addSec(refl.skyTitle, refl.skyText);
    refl.traditions.forEach((tr) => addSec(tr.title, tr.text));
    addSec(refl.promptTitle, refl.promptText);

    const det = document.createElement("details");
    const sum = document.createElement("summary");
    sum.textContent = refl.whyLabel;
    sum.style.cssText = "cursor:pointer;color:#dfbc72;font-size:12px;min-height:36px;display:flex;align-items:center";
    det.appendChild(sum);
    refl.why.forEach((line) => {
      const wp = document.createElement("p");
      wp.style.cssText = "margin:2px 0;font-size:11px;font-family:'JetBrains Mono',monospace;color:#cbd2df";
      wp.textContent = line;
      det.appendChild(wp);
    });
    card.appendChild(det);

    const disc = document.createElement("p");
    disc.style.cssText = "margin:2px 0 0;font-size:11px;color:#aeb6c7;font-style:italic";
    disc.textContent = refl.disclaimer;
    card.appendChild(disc);

    mount.appendChild(card);
  }

  const api = {
    ASPECTS,
    TOPICS,
    DISCLAIMER,
    wrap180,
    computeAspects,
    detectTetTransition,
    buildEventReflection,
    renderControls,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyReflection = api;
})(typeof window !== "undefined" ? window : globalThis);
