/* Generated spoken stories for objects that have no hand-written story (UMD: module.exports under node, window.SkyStoryT in the browser).
 * build(desc, lang) -> {sentences:[...], secs:[[index, name], ...]}: a sentence is skipped when one of its inputs is missing, so an object
 * with little data gets a short story and never an invented one. Numbers come only from desc fields or from the constant tables below:
 *   SPECT_T   [R] surface temperature ranges of the Morgan-Keenan classes O..M, in kelvin (textbook values, used as ranges)
 *   VN_ERAS   [R] Vietnamese dynasties by year; the boundaries are approximate and marked `uncertain` (used only strictly inside a range)
 *   EARTH_ERAS[R] eras of life on Earth by look-back time; the sentences contain no digits
 * Shared formatting helpers (fmtNum, roundDist, lookbackYear, distText, lumClass, CLS, COL) come from story-player.js (window.SkyStory). */
(function (global) {
  "use strict";
  const SS = () => global.SkyStory || (typeof require === "function" ? require("./story-player.js") : null);
  const ok = (x) => x != null && x !== "" && !(typeof x === "number" && !isFinite(x));
  const num = (x) => typeof x === "number" && isFinite(x);

  const SPECT_T = { O: [30000, 50000], B: [10000, 30000], A: [7500, 10000], F: [6000, 7500], G: [5200, 6000], K: [3700, 5200], M: [2400, 3700] };
  const VN_ERAS = [   // [from, to, vi, en]; `uncertain`: the ranges are approximate
    [-111, 938, "thời Bắc thuộc", "the period of Chinese rule"],
    [939, 1009, "các triều Ngô, Đinh, Tiền Lê", "the Ngô, Đinh and Early Lê dynasties"],
    [1009, 1225, "nhà Lý", "the Lý dynasty"],
    [1225, 1400, "nhà Trần", "the Trần dynasty"],
    [1400, 1407, "nhà Hồ", "the Hồ dynasty"],
    [1428, 1527, "nhà Lê sơ", "the Early Lê dynasty"],
    [1527, 1592, "thời nhà Mạc và Lê – Mạc phân tranh", "the Mạc dynasty and the Lê–Mạc wars"],
    [1593, 1786, "thời Lê trung hưng, chúa Trịnh – chúa Nguyễn", "the Restored Lê, under the Trịnh and Nguyễn lords"],
    [1786, 1802, "nhà Tây Sơn", "the Tây Sơn dynasty"],
    [1802, 1945, "nhà Nguyễn", "the Nguyễn dynasty"],
  ];
  const EARTH_ERAS = [   // [look-back limit in years (exclusive), vi, en]
    [3e5, "khi loài người hiện đại có lẽ đã xuất hiện", "when modern humans had probably already appeared"],
    [2.5e6, "khi tổ tiên loài người đang tiến hóa ở châu Phi", "when our human ancestors were evolving in Africa"],
    [66e6, "sau khi khủng long đã tuyệt chủng", "after the dinosaurs had died out"],
    [252e6, "khi khủng long còn sống trên Trái Đất", "when dinosaurs still roamed the Earth"],
    [541e6, "khi sự sống phức tạp vừa bùng nổ trong đại dương", "when complex life had just burst out in the oceans"],
    [4.6e9, "khi Trái Đất chỉ có sự sống đơn giản", "when Earth had only simple life"],
    [Infinity, "trước cả khi Mặt Trời và Trái Đất ra đời", "before the Sun and Earth were even born"],
  ];
  const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const GREEK = { "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta", "η": "eta", "θ": "theta", "ι": "iota", "κ": "kappa", "λ": "lambda", "μ": "mu", "ν": "nu", "ξ": "xi", "ο": "omicron", "π": "pi", "ρ": "rho", "σ": "sigma", "τ": "tau", "υ": "upsilon", "φ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega" };
  const GREEK_VI = { alpha: "An-pha", beta: "Bê-ta", gamma: "Gam-ma", delta: "Đen-ta", epsilon: "Ép-xi-lon", zeta: "Dê-ta", eta: "Ê-ta", theta: "Tê-ta", iota: "I-ô-ta", kappa: "Káp-pa", lambda: "Lam-đa", mu: "Muy", nu: "Nuy", xi: "Xi", omicron: "Ô-mi-crôn", pi: "Pi", rho: "Rô", sigma: "Xích-ma", tau: "Tau", upsilon: "Úp-xi-lon", phi: "Phi", chi: "Khi", psi: "Psi", omega: "Ô-mê-ga" };
  const LV_TYPE = { UFD: ["thiên hà lùn siêu mờ", "ultra-faint dwarf galaxy"], dSph: ["thiên hà lùn hình cầu", "dwarf spheroidal galaxy"], dIrr: ["thiên hà lùn không đều", "dwarf irregular galaxy"] };
  const HOSTS = { MilkyWay: ["Dải Ngân Hà", "the Milky Way"], MW: ["Dải Ngân Hà", "the Milky Way"], M31: ["thiên hà Tiên Nữ", "Andromeda"], LMC: ["Đám Mây Magellan Lớn", "the Large Magellanic Cloud"] };
  const WHAT = {
    oc: ["Cụm sao mở là một gia đình gồm hàng trăm ngôi sao trẻ cùng sinh ra từ một đám mây khí; theo thời gian chúng sẽ tản dần ra.", "An open cluster is a family of hundreds of young stars born from one gas cloud; over time they drift apart."],
    gc: ["Cụm sao cầu là một quả cầu dày đặc gồm hàng trăm nghìn ngôi sao rất già, bay quanh tâm Ngân Hà.", "A globular cluster is a dense ball of hundreds of thousands of very old stars orbiting the centre of the Galaxy."],
    pn: ["Tinh vân hành tinh là lớp khí mà một ngôi sao giống Mặt Trời thổi ra khi về già; cái tên có từ thời kính thiên văn còn nhỏ và chẳng liên quan gì đến hành tinh.", "A planetary nebula is the gas a Sun-like star puffs off in old age; the name dates from small early telescopes and has nothing to do with planets."],
    en: ["Tinh vân phát xạ là đám mây hydro được những ngôi sao trẻ, rất nóng bên trong thắp sáng; đó là nơi sao mới đang ra đời.", "An emission nebula is a hydrogen cloud lit up by hot young stars inside it; new stars are being born there."],
    rn: ["Tinh vân phản xạ là đám bụi phản chiếu ánh sáng của các ngôi sao gần đó, nên thường có màu xanh.", "A reflection nebula is dust reflecting the light of nearby stars, which is why it often looks blue."],
    dn: ["Tinh vân tối là đám bụi dày che khuất ánh sáng phía sau nó.", "A dark nebula is a thick dust cloud blocking the light behind it."],
    snr: ["Tàn tích siêu tân tinh là lớp vỏ khí đang giãn nở sau vụ nổ của một ngôi sao.", "A supernova remnant is the expanding shell left by an exploding star."],
    gx: ["Thiên hà là một hệ khổng lồ gồm hàng tỉ ngôi sao, khí và bụi, giống như Dải Ngân Hà của chúng ta.", "A galaxy is a vast system of billions of stars, gas and dust, like our own Milky Way."],
  };
  WHAT.cn = WHAT.en;
  const FOOT = { vi: "Thông tin được tổng hợp tự động từ dữ liệu danh mục.", en: "This story was compiled from catalogue data." };
  const N88 = 88;   // [V] the number of IAU constellations (assets/catalog/constellations-88)

  function fnv(s) { let h = 2166136261; s = String(s || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  const A = (s) => (/^[aeiou]/i.test(s) ? "an " : "a ") + s;
  const pick = (list, seed, salt) => list[(seed + (salt || 0)) % list.length];

  /* months after 21 March at which the object transits at about 21:00 (local), as two month numbers 1..12 */
  function seasonMonths(raDeg) {
    if (!num(raDeg)) return null;
    const k = ((((raDeg / 15) - 9) % 24 + 24) % 24) / 2;
    const m1 = ((3 + Math.floor(k + 0.67) - 1) % 12) + 1;
    return [m1, (m1 % 12) + 1];
  }
  function eraVn(year) {
    for (let i = 0; i < VN_ERAS.length; i++) if (year > VN_ERAS[i][0] && year < VN_ERAS[i][1]) return VN_ERAS[i];
    return null;
  }
  function eraEarth(ly) { for (let i = 0; i < EARTH_ERAS.length; i++) if (ly < EARTH_ERAS[i][0]) return EARTH_ERAS[i]; return EARTH_ERAS[EARTH_ERAS.length - 1]; }

  function build(d, lang) {
    const S = SS(), vi = lang !== "en";
    const sentences = [], secs = [];
    if (!d || !ok(d.name)) return { sentences, secs };
    const seed = d.id ? fnv(d.id) : 0;
    let secOpen = null;
    const sec = (n) => { secOpen = n; };
    const push = (s) => { if (!s) return; if (secOpen) { secs.push([sentences.length, secOpen]); secOpen = null; } sentences.push(s); };
    const L = (a) => a[vi ? 0 : 1];
    const name = d.name;
    const con = vi ? d.conVi : d.conEn;                 // the name used in running text
    const conLa = d.conEn || d.conLa || d.conVi;        // the Latin / English name, for English text
    const inConVi = ok(d.conVi) ? " trong chòm sao " + d.conVi : "";
    const inConEn = ok(conLa) ? " in " + conLa : "";
    const kind = d.kind || "star";

    /* ---- shared sentence builders ---- */
    const magTier = (it) => {
      if (!num(d.mag)) return "";
      const m = d.mag, bright = kind === "star";
      if (m <= 1.5 && bright) return vi ? "Đây là một trong những ngôi sao sáng nhất bầu trời, dễ thấy ngay cả giữa thành phố." : "It is one of the brightest stars in the sky, easy to see even from a city.";
      if (m <= 3.5) return vi ? "Bạn có thể thấy nó bằng mắt thường, kể cả ở vùng ngoại ô." : "You can see it with the naked eye, even from the suburbs.";
      if (m <= 6) return vi ? "Bạn có thể thấy nó bằng mắt thường ở nơi trời tối, xa ánh đèn thành phố." : "You can see it with the naked eye from a dark site, away from city lights.";
      if (m <= 9) return vi ? "Nó quá mờ để thấy bằng mắt thường, nhưng một chiếc ống nhòm sẽ cho bạn thấy nó." : "It is too faint for the naked eye, but binoculars will show it.";
      return vi ? "Nó rất mờ; bạn cần một kính thiên văn để thấy nó." : "It is very faint; you need a telescope to see it.";
    };
    const altitude = () => {
      if (!(num(d.lat) && num(d.decDeg) && ok(d.city))) return;
      const a = 90 - Math.abs(d.lat - d.decDeg), south = d.decDeg < d.lat;
      if (a <= 0) push(vi ? "Từ " + d.city + ", nó không bao giờ mọc lên khỏi đường chân trời; bạn phải đi xa hơn về phía " + (south ? "Bắc" : "Nam") + " mới thấy được." : "From " + d.city + " it never rises; you would have to travel further " + (south ? "north" : "south") + " to see it.");
      else if (d.decDeg >= 90 - d.lat) push(vi ? "Từ " + d.city + ", nó không bao giờ lặn." : "From " + d.city + " it never sets.");
      else push(vi ? "Từ " + d.city + ", nó lên cao nhất khoảng " + Math.round(a) + " độ trên bầu trời phía " + (south ? "Nam" : "Bắc") + "." : "From " + d.city + " it climbs to about " + Math.round(a) + " degrees above the " + (south ? "southern" : "northern") + " horizon.");
    };
    const season = () => {
      const m = seasonMonths(d.ra); if (!m) return;
      push(vi ? "Thời điểm đẹp nhất để ngắm nó là các buổi tối tháng " + m[0] + " và tháng " + m[1] + ", khi nó lên cao nhất vào khoảng chín giờ tối."
        : "The best time to see it is on evenings in " + MONTH_EN[m[0] - 1] + " and " + MONTH_EN[m[1] - 1] + ", when it is highest at about nine o'clock.");
    };
    const findBlock = (withMag) => {
      sec("find");
      push(magTier());
      if (withMag && num(d.mag)) push(vi ? "Cấp sáng biểu kiến của nó là " + S.fmtNum(Math.round(d.mag * 10) / 10, lang) + "." : "Its apparent magnitude is " + S.fmtNum(Math.round(d.mag * 10) / 10, lang) + ".");
      altitude(); season();
    };
    /* distance + context. The look-back year sits in the distance sentence unless a Vietnamese era replaces it. */
    const distBlock = (opt) => {
      opt = opt || {};
      if (!(num(d.distLy) && d.distLy > 0)) return;
      let era = null;
      if (num(d.year) && d.distLy >= 81 && d.distLy < 2200 && opt.era !== false) { const e = eraVn(d.year - d.distLy); if (e) era = e; }
      const yr = opt.year === false || era ? null : d.year;
      const src = opt.src || "";
      push((vi ? "Nó " : "It lies ") + S.distText(d.distLy, lang, ok(yr) && d.distLy < 15000 ? yr : null) + src + ".");
      return era;
    };
    const contextBlock = (era) => {
      if (!(num(d.distLy) && d.distLy > 0)) return;
      if (era && num(d.year)) {
        sec("context");
        push(vi ? "Ánh sáng bạn thấy tối nay đã rời nó vào khoảng năm " + S.lookbackYear(d.year, d.distLy, lang) + ", thời " + era[2].replace(/^thời /, "") + " ở Việt Nam." : "The light you see tonight left it around " + S.lookbackYear(d.year, d.distLy, lang) + ", in the time of " + era[3] + " in Vietnam.");
      } else if (d.distLy >= 2200) {
        const e = eraEarth(d.distLy);
        sec("context");
        push(vi ? "Ánh sáng ấy đã lên đường " + e[1] + "." : "That light set out " + e[2] + ".");
      }
    };
    const close = () => {
      sec("close");
      push(pick(vi ? ["Lần tới khi ngắm sao, hãy thử tìm " + name + " nhé.", "Mỗi lần nhìn " + name + ", bạn đang đọc một lá thư ánh sáng gửi từ quá khứ.", "Hãy chạm vào " + name + " trên bầu trời của ứng dụng để biết nó đang ở đâu ngay lúc này."]
        : ["Next time you are under the stars, try to find " + name + ".", "Each time you look at " + name + ", you are reading a letter of light from the past.", "Tap " + name + " in the app's sky to see where it is right now."], seed, 7));
      push(FOOT[vi ? "vi" : "en"]);
    };
    const bayerName = () => {
      const b = d.bayer; if (!b) return;
      const g = GREEK[b.greek] || String(b.greek || "").toLowerCase();
      if (!GREEK_VI[g]) return;
      const cap = g.charAt(0).toUpperCase() + g.slice(1);
      if (vi) { if (ok(b.conLa || conLa)) push("Theo cách đặt tên của Bayer, nó là sao " + GREEK_VI[g] + " của chòm " + (b.conLa || conLa) + "."); }
      else if (ok(b.gen)) push("In Bayer's system it is " + cap + " " + b.gen + ".");
    };

    /* ================= STAR ================= */
    if (kind === "star") {
      const lc = S.lumClass(d.spect), cls = S.CLS[lc][vi ? 0 : 1];
      const cc = S.COL[String(d.spect || "").trim().charAt(0)];
      const col = cc && lc !== "D" ? cc[vi ? 0 : 1] : "";
      sec("hook");
      if (vi) {
        const c = cls + (col ? " " + col : "");
        push(pick(["{n} là một " + c + "{con}.", "{n2}có một " + c + " mang tên " + name + ".", "Hãy cùng ghé thăm " + name + ", một " + c + "{con2}."], seed, 0)
          .replace("{n}", name).replace("{con}", inConVi).replace("{con2}", ok(d.conVi) ? " thuộc chòm sao " + d.conVi : "")
          .replace("{n2}", ok(d.conVi) ? "Trong chòm sao " + d.conVi + " " : name + " "));
        if (!ok(d.conVi) && sentences[0].indexOf(name + " có một") === 0) sentences[0] = name + " là một " + c + ".";
      } else {
        const c = (col ? col + " " : "") + cls, an = /^[aeiou]/i.test(c) ? "an " : "a ";
        push(pick([name + " is " + an + c + inConEn + ".", ok(conLa) ? "In the constellation " + conLa + " shines " + name + ", " + an + c + "." : name + " is " + an + c + ".", "Let us visit " + name + ", " + an + c + inConEn + "."], seed, 0));
      }
      findBlock(true);
      sec("facts");
      const era = distBlock();
      const T = SPECT_T[String(d.spect || "").trim().charAt(0)];
      if (T) {
        const L0 = String(d.spect).trim().charAt(0);
        push(vi ? "Quang phổ lớp " + L0 + " cho biết bề mặt của nó nóng khoảng " + S.fmtNum(T[0], lang) + " đến " + S.fmtNum(T[1], lang) + " kenvin." : "Its spectral class, " + L0 + ", means a surface of roughly " + S.fmtNum(T[0], lang) + " to " + S.fmtNum(T[1], lang) + " kelvin.");
        if (L0 !== "G") push(vi ? "Mặt Trời của chúng ta thuộc lớp G." : "Our Sun is a G star.");
      }
      if (num(d.absmag) && num(d.distLy) && d.distLy < 1500) {
        const Lm = Math.pow(10, 0.4 * (4.83 - d.absmag));
        if (Lm >= 2) push(vi ? "Nó sáng gấp khoảng " + S.fmtNum(sig(Lm), lang) + " lần Mặt Trời trong ánh sáng nhìn thấy." : "It shines about " + S.fmtNum(sig(Lm), lang) + " times brighter than the Sun in visible light.");
        else if (Lm <= 0.5) push(vi ? "Nó chỉ sáng bằng khoảng một phần " + S.fmtNum(sig(1 / Lm), lang) + " Mặt Trời." : "It gives out only about one " + S.fmtNum(sig(1 / Lm), lang) + "th of the Sun's light.");
        else push(vi ? "Nó sáng gần bằng Mặt Trời." : "It shines about as brightly as the Sun.");
      }
      const LC = { V: ["Giống Mặt Trời, nó vẫn đang đốt hydro trong lõi.", "Like the Sun, it is still burning hydrogen in its core."], III: ["Nó đã đốt hết hydro ở lõi và phình to thành một sao khổng lồ.", "It has used up the hydrogen in its core and swollen into a giant."],
        I: ["Đây là một sao siêu khổng lồ: rất nặng, và sẽ sống ngắn hơn Mặt Trời rất nhiều.", "It is a supergiant: very massive, and it will live far shorter than the Sun."], D: ["Sao lùn trắng là phần lõi còn lại của một ngôi sao đã tắt, nhỏ cỡ Trái Đất nhưng đặc vô cùng.", "A white dwarf is the leftover core of a dead star, about the size of Earth but incredibly dense."] }[lc];
      if (LC) push(L(LC));
      if (num(d.rv) && Math.abs(d.rv) >= 1) {
        const v = S.fmtNum(Math.round(Math.abs(d.rv)), lang);
        push(d.rv < 0 ? (vi ? "Nó đang tiến lại gần Mặt Trời với vận tốc khoảng " + v + " ki-lô-mét mỗi giây." : "It is moving towards the Sun at about " + v + " kilometres per second.")
          : (vi ? "Nó đang rời xa Mặt Trời với vận tốc khoảng " + v + " ki-lô-mét mỗi giây." : "It is moving away from the Sun at about " + v + " kilometres per second."));
      }
      if (num(d.tMin) && num(d.dMin) && d.tMin > 0 && d.tMin < 100000 && d.dMin < 10) {
        push(vi ? "Khoảng " + S.fmtNum(sig(d.tMin), lang) + " năm nữa nó đến gần Mặt Trời nhất, cách chừng " + S.fmtNum(Math.round(d.dMin * 10) / 10, lang) + " năm ánh sáng."
          : "In about " + S.fmtNum(sig(d.tMin), lang) + " years it comes closest to the Sun, at about " + S.fmtNum(Math.round(d.dMin * 10) / 10, lang) + " light-years.");
      }
      sec("name");
      if (ok(d.trad)) push(vi ? "Trong thiên văn cổ phương Đông, người ta gọi nó là sao " + d.trad + "." : "In traditional East Asian astronomy it is called " + d.trad + " in Sino-Vietnamese.");
      bayerName();
      if (ok(d.hip) && !d.bayer && !ok(d.trad)) push(vi ? "Trong danh mục Hipparcos, nó mang số hiệu " + d.hip + "." : "In the Hipparcos catalogue it is number " + d.hip + ".");
      contextBlock(era);
      close();
      return { sentences, secs };
    }

    /* ================= DSO ================= */
    if (kind === "dso") {
      const sub = d.sub, ty = (vi ? d.subVi || d.typeVi : d.subEn || d.typeEn);
      sec("hook");
      if (ok(ty)) push(vi ? pick(["{n} là một " + ty + inConVi + ".", ok(d.conVi) ? "Trong chòm sao " + d.conVi + " có " + ty + " mang tên " + name + "." : name + " là một " + ty + "."], seed, 0).replace("{n}", name)
        : pick([name + " is " + A(ty) + inConEn + ".", ok(conLa) ? "In " + conLa + " lies " + name + ", " + A(ty) + "." : name + " is " + A(ty) + "."], seed, 0));
      else push(vi ? name + " là một thiên thể bầu trời sâu" + inConVi + "." : name + " is a deep-sky object" + inConEn + ".");
      if (WHAT[sub]) {
        sec("what"); push(L(WHAT[sub]));
        if (sub === "gx" && ok(d.hubble)) push(vi ? "Hình dạng của nó được xếp loại " + d.hubble + " theo hệ Hubble." : "Its shape is classed " + d.hubble + " in Hubble's scheme.");
      }
      findBlock(false);
      sec("facts");
      if (num(d.majAx) && d.majAx > 0) {
        const k = d.majAx / 31;   // [R] the full Moon is about 31 arcminutes across
        if (k >= 1.5) push(vi ? "Trên bầu trời nó rộng gấp khoảng " + S.fmtNum(k < 10 ? Math.round(k * 10) / 10 : Math.round(k), lang) + " lần Mặt Trăng tròn." : "On the sky it is about " + S.fmtNum(k < 10 ? Math.round(k * 10) / 10 : Math.round(k), lang) + " times wider than the full Moon.");
        else if (k <= 1 / 1.5) { const q = Math.round(1 / k); push(vi ? "Trên bầu trời nó nhỏ hơn Mặt Trăng tròn khoảng " + S.fmtNum(q, lang) + " lần." : "On the sky it is about " + S.fmtNum(q, lang) + " times smaller than the full Moon."); }
        else push(vi ? "Trên bầu trời nó có cỡ gần bằng Mặt Trăng tròn." : "On the sky it is about as wide as the full Moon.");
        if (num(d.distLy) && d.distLy > 0) {
          const s = d.distLy * d.majAx * Math.PI / 10800;
          push(vi ? "Bề ngang thực của nó khoảng " + S.fmtNum(s < 10 ? Math.round(s * 10) / 10 : sig(s), lang) + " năm ánh sáng." : "Its true width is about " + S.fmtNum(s < 10 ? Math.round(s * 10) / 10 : sig(s), lang) + " light-years.");
        }
      }
      const era = distBlock();
      sec("name");
      if (Array.isArray(d.ids) && d.ids.length) {
        const list = d.ids.slice(0, 4).join(", "), mes = d.ids.some((x) => /^M\s?\d+$/.test(x));
        push(vi ? "Nó còn có tên " + list + (mes ? ", trong đó M là danh mục của Charles Messier" : "") + "." : "It is also listed as " + list + ".");
      }
      contextBlock(era);
      close();
      return { sentences, secs };
    }

    /* ================= GALAXY ================= */
    if (kind === "galaxy") {
      const lv = d.lvType && LV_TYPE[d.lvType];
      const ty = lv ? lv[vi ? 0 : 1] : (vi ? d.gtypeVi : d.gtypeEn);
      sec("hook");
      push(ok(ty) ? (vi ? name + " là một " + ty + "." : name + " is " + A(ty) + ".") : (vi ? name + " là một thiên hà." : name + " is a galaxy."));
      if (d.host && HOSTS[d.host]) push(vi ? "Nó là một thiên hà vệ tinh quay quanh " + HOSTS[d.host][0] + "." : "It is a satellite galaxy orbiting " + HOSTS[d.host][1] + ".");
      sec("facts");
      if (num(d.mv)) { const Lm = Math.pow(10, 0.4 * (4.83 - d.mv)); push(vi ? "Cả thiên hà chỉ sáng bằng khoảng " + S.fmtNum(sig(Lm), lang) + " Mặt Trời cộng lại." : "The whole galaxy shines only as brightly as about " + S.fmtNum(sig(Lm), lang) + " Suns combined."); }
      if (num(d.rPc) && d.rPc > 0) { const r = 2 * d.rPc * 3.26; push(vi ? "Phần chứa một nửa ánh sáng của nó rộng khoảng " + S.fmtNum(sig(r), lang) + " năm ánh sáng." : "The part holding half its light is about " + S.fmtNum(sig(r), lang) + " light-years across."); }
      const srcN = { lvdb: [" (khoảng cách đo trực tiếp)", " (a directly measured distance)"], z: [" (ước tính từ dịch chuyển đỏ, sai số lớn)", " (estimated from redshift, with a large error)"], zu: [" (ước tính từ dịch chuyển đỏ, sai số lớn)", " (estimated from redshift, with a large error)"], cluster: [ok(d.cluster) ? " (lấy theo đám " + d.cluster + ")" : "", ok(d.cluster) ? " (taken from the " + d.cluster + " cluster)" : ""] }[d.dSrc];
      distBlock({ era: false, year: false, src: srcN ? srcN[vi ? 0 : 1] : "" });
      if (num(d.cz) && d.cz > 1000) push(vi ? "Nó đang lùi xa với vận tốc biểu kiến khoảng " + S.fmtNum(sig(d.cz), lang) + " ki-lô-mét mỗi giây, phần lớn do vũ trụ giãn nở." : "It is receding at an apparent speed of about " + S.fmtNum(sig(d.cz), lang) + " kilometres per second, mostly because the universe is expanding.");
      if (ok(d.cluster)) push(vi ? "Nó thuộc đám " + d.cluster + "." : "It belongs to the " + d.cluster + " cluster.");
      contextBlock(null);
      close();
      return { sentences, secs };
    }

    /* ================= CONSTELLATION ================= */
    if (kind === "constellation") {
      sec("hook");
      if (vi) push(name + " là một trong " + N88 + " chòm sao chính thức" + (ok(d.la) ? "; tên La-tinh của nó là " + d.la : "") + ".");
      else push(name + " is one of the " + N88 + " official constellations" + (ok(d.mean) ? "; its Latin name means “" + d.mean + "”" : (ok(d.la) ? "; its Latin name is " + d.la : "")) + ".");
      const fig = vi ? d.figureVi : d.figureEn;
      if (ok(fig)) push(/[.!?]$/.test(fig) ? fig : fig + ".");
      const myth = vi ? d.mythVi : d.mythEn;
      if (ok(myth)) S.splitSentences(myth).slice(0, 3).forEach(push);
      findBlock(false);
      sec("stars");
      if (d.brightest && ok(d.brightest.name)) push(vi ? "Ngôi sao sáng nhất trong chòm là " + d.brightest.name + (num(d.brightest.mag) ? ", cấp sáng " + S.fmtNum(Math.round(d.brightest.mag * 10) / 10, lang) : "") + "."
        : "Its brightest star is " + d.brightest.name + (num(d.brightest.mag) ? ", magnitude " + S.fmtNum(Math.round(d.brightest.mag * 10) / 10, lang) : "") + ".");
      if (num(d.nNamed) && d.nNamed > 0) push(vi ? "Ứng dụng có " + d.nNamed + " ngôi sao có tên trong chòm này." : "The app lists " + d.nNamed + " named stars in it.");
      if (Array.isArray(d.dsos) && d.dsos.length) { sec("dsos"); const list = d.dsos.slice(0, 4).join(", "); push(vi ? "Trong chòm còn có " + list + "; hãy chạm vào từng cái để nghe chuyện của chúng." : "It also holds " + list + "; tap each one to hear its story."); }
      close();
      return { sentences, secs };
    }

    /* ================= SPACECRAFT ================= */
    if (kind === "craft") {
      sec("hook");
      const role = vi ? d.roleVi : d.roleEn, ag = vi ? d.agencyVi : d.agencyEn, ln = d.launch;
      let lt = "";
      if (ln && num(ln.y)) lt = vi ? ", được phóng ngày " + ln.d + " tháng " + ln.m + " năm " + ln.y : ", launched on " + ln.d + " " + MONTH_EN[ln.m - 1] + " " + ln.y;
      push(ok(role) && ok(ag) ? (vi ? name + " là " + role + " của " + ag + lt + "." : name + " is a " + role + " built by " + ag + lt + ".") : (ok(role) ? (vi ? name + " là " + role + lt + "." : name + " is a " + role + lt + ".") : (vi ? name + " là một tàu vũ trụ" + lt + "." : name + " is a spacecraft" + lt + ".")));
      const st = vi ? d.statusVi : d.statusEn; if (ok(st)) push(vi ? "Hiện nay: " + st + "." : "Status: " + st + ".");
      sec("facts");
      const fx = vi ? d.factsVi : d.factsEn; (Array.isArray(fx) ? fx : (ok(fx) ? [fx] : [])).forEach((x) => push(/[.!?]$/.test(x) ? x : x + "."));
      if (ok(d.liveDist) && ok(d.lightTime)) { sec("live"); push(vi ? "Ngay lúc này, nó cách Trái Đất khoảng " + d.liveDist + ", và tín hiệu radio mất " + d.lightTime + " để về tới nhà." : "Right now it is about " + d.liveDist + " from Earth, and its radio signal takes " + d.lightTime + " to reach home."); }
      close();
      return { sentences, secs };
    }

    /* ================= EXOPLANET / BLACK HOLE ================= */
    if (kind === "exoplanet" || kind === "blackhole") {
      sec("hook");
      const ds = vi ? d.descVi : d.descEn;
      push(vi ? name + (kind === "exoplanet" ? " là một ngoại hành tinh" : " là một hố đen") + (ok(d.hostStar) && kind === "exoplanet" ? " quay quanh " + d.hostStar : "") + inConVi + "." : name + (kind === "exoplanet" ? " is an exoplanet" : " is a black hole") + (ok(d.hostStar) && kind === "exoplanet" ? " orbiting " + d.hostStar : "") + inConEn + ".");
      if (ok(ds)) S.splitSentences(ds).slice(0, 3).forEach(push);
      sec("facts");
      if (kind === "exoplanet") {
        if (num(d.esi)) push(vi ? "Chỉ số giống Trái Đất ESI của nó là " + S.fmtNum(Math.round(d.esi * 100) / 100, lang) + "; càng gần 1 càng giống Trái Đất." : "Its Earth Similarity Index, ESI, is " + S.fmtNum(Math.round(d.esi * 100) / 100, lang) + "; the closer to 1, the more Earth-like.");
        if (ok(d.tempK)) push(vi ? "Nhiệt độ của nó: " + d.tempK + "." : "Its temperature: " + d.tempK + ".");
        const dy = vi ? d.dayOrbitVi : d.dayOrbitEn; if (ok(dy)) push(/[.!?]$/.test(dy) ? dy : dy + ".");
      } else {
        const mn = vi ? d.massNoteVi : d.massNoteEn; if (ok(mn)) push(/[.!?]$/.test(mn) ? mn : mn + ".");
        const cr = vi ? d.coreVi : d.coreEn; if (ok(cr)) push(/[.!?]$/.test(cr) ? cr : cr + ".");
      }
      const era = distBlock();
      contextBlock(era);
      close();
      return { sentences, secs };
    }

    /* ================= STRUCTURE: cluster, group, supercluster, arm, region ================= */
    sec("hook");
    const ty = vi ? d.typeVi : d.typeEn;
    push(ok(ty) ? (vi ? name + " là " + ty + "." : name + " is " + ty + ".") : (vi ? name + "." : name + "."));
    if (d.arm) push(vi ? "Dải Ngân Hà có hình xoắn ốc với những nhánh sao trẻ và khí; Mặt Trời nằm trong Nhánh Lạp Hộ, một nhánh phụ giữa hai nhánh lớn." : "The Milky Way is a spiral with arms of young stars and gas; the Sun sits in the Orion Spur, a minor branch between two major arms.");
    sec("facts");
    if (num(d.members) && d.members > 0) push(vi ? "Bản đồ này có " + S.fmtNum(d.members, lang) + " thiên hà thật thuộc " + name + "." : "This map holds " + S.fmtNum(d.members, lang) + " real galaxies belonging to " + name + ".");
    distBlock({ era: false, year: false });
    if (d.illustrative || (!num(d.members) && !d.arm)) push(vi ? "Đường ranh giới trên bản đồ chỉ là minh họa; các nhà khoa học vẫn đang đo đạc nó." : "Its outline on the map is illustrative; scientists are still measuring it.");
    contextBlock(null);
    close();
    return { sentences, secs };
  }
  function sig(x) { if (!(x > 0)) return 0; const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; }

  const api = { build, seasonMonths, SPECT_T, VN_ERAS, EARTH_ERAS, FOOT, fnv, eraVn, eraEarth };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyStoryT = api;
})(typeof window !== "undefined" ? window : globalThis);
