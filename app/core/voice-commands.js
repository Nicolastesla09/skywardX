/* SkyVoice (SKY-134): what one spoken (or typed) sentence means, Vietnamese or English. Pure: no DOM, no network.
   It does not match whole sentences. Particles and pronouns are ignored wherever they are, and the sentence is read
   as slots: action words, an object, a direction, a number. A command is accepted only when every word is accounted
   for, so unrelated talk stays "unknown".
   parse(text, lang, ctx) → { intent, args, confidence, say, choices? }. The app performs the intent; this file
   never does anything itself.
   ctx: { timePlaying, timeDir, flying, spinning } — only used to settle words like "dừng", "chạy", "nhanh hơn".
        ctx.findObject(text) → { id, name } | null — the app's catalogue. It must answer only to an exact name or
        alias of one object (never a fuzzy search): it is asked about parts of the sentence.
   Matching rule: a word heard WITH diacritics must match them ("đúng" is not "dừng"); a word without diacritics
   matches either way, and when that leaves two readings the result is intent "choose" with up to three choices.
   Safety: payment, sign-in, deletion, feedback and sharing only ever give intent "open" { page }.
   Needs norm() from app/ui/help-chat.js and, for the moon names, app/astronomy/planet-moons.js.
   module.exports under node, window.SkyVoice in the browser. */
(function (global) {
  "use strict";

  const isNode = typeof module !== "undefined" && module.exports;
  const helpNorm = isNode ? require("../ui/help-chat.js").norm : (s) => global.SkyHelp.norm(s);
  const moons = () => (isNode ? require("../astronomy/planet-moons.js") : global.SkyMoons) || { MOONS: [] };

  const INTENTS = Object.freeze(["show", "view", "zoom", "turn", "time.set", "time.play", "time.pause", "time.now",
    "flight.stop", "layer", "ui.hide", "ui.show", "spin", "lang", "back", "close", "help", "ask", "open", "choose", "unknown"]);

  /* ---- words ---- */
  const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
  // tone moved to the end of the syllable, so "hoả" and "hỏa" are the same word
  const toneKey = (w) => { const d = w.normalize("NFD"); return d.replace(TONES, "").normalize("NFC") + (d.match(TONES) || []).join(""); };
  function word(raw) {
    const acc = raw !== raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
    let p = /^\d/.test(raw) ? raw : helpNorm(raw);
    if (p === "xao") p = "sao";   // s / x sound the same to many speakers
    return { raw, p, acc, m: toneKey(raw) };
  }
  function tokens(text) {
    let s = String(text == null ? "" : text).slice(0, 300).normalize("NFC").toLowerCase()
      .replace(/(where|what|how|it)['’]s\b/g, "$1 is").replace(/['’]/g, "");
    for (let prev = ""; prev !== s;) { prev = s; s = s.replace(/(\d)[.,](?=\d{3}(?!\d))/g, "$1"); }
    s = s.replace(/(\d),(?=\d)/g, "$1.");
    return (s.match(/3d\b|\d+(?:\.\d+)?|\p{L}+/gu) || []).map(word);
  }
  const same = (t, k) => (t.acc ? t.m === k.m : t.p === k.p);
  const cache = new Map();
  // "a b|c" → [[a, b], [c]], longest first
  function P(list) {
    let v = cache.get(list);
    if (!v) { v = list.split("|").map((x) => x.split(" ").map(word)).sort((a, b) => b.length - a.length); cache.set(list, v); }
    return v;
  }
  const at = (t, i, phrase) => i >= 0 && i + phrase.length <= t.length && phrase.every((k, j) => same(t[i + j], k));
  const is = (t, list) => P(list).some((ph) => ph.length === t.length && at(t, 0, ph));
  const has = (t, list) => P(list).some((ph) => t.some((_, i) => at(t, i, ph)));
  // words taken by the longest phrase at the start (0 = none)
  const head = (t, list) => { const ph = P(list).find((x) => at(t, 0, x)); return ph ? ph.length : 0; };

  /* ---- names of things in the sky: [id, Vietnamese, English, phrases] ---- */
  const BODIES = [
    ["Mercury", "Sao Thủy", "Mercury", "sao thủy|thủy tinh|mercury"],
    ["Venus", "Sao Kim", "Venus", "sao kim|kim tinh|sao mai|sao hôm|venus"],
    ["Earth", "Trái Đất", "Earth", "trái đất|earth"],
    ["Mars", "Sao Hỏa", "Mars", "sao hỏa|hỏa tinh|sao hỏa tinh|sao hoà|mars"],
    ["Jupiter", "Sao Mộc", "Jupiter", "sao mộc|mộc tinh|jupiter"],
    ["Saturn", "Sao Thổ", "Saturn", "sao thổ|thổ tinh|saturn"],
    ["Uranus", "Sao Thiên Vương", "Uranus", "sao thiên vương|thiên vương|thiên vương tinh|uranus"],
    ["Neptune", "Sao Hải Vương", "Neptune", "sao hải vương|hải vương|hải vương tinh|neptune"],
    ["Pluto", "Sao Diêm Vương", "Pluto", "sao diêm vương|diêm vương|diêm vương tinh|pluto"],
    ["Moon", "Mặt Trăng", "Moon", "mặt trăng|trăng|ông trăng|moon"],
    ["Sun", "Mặt Trời", "Sun", "mặt trời|ông mặt trời|sun"],
    ["Polaris", "Sao Bắc Cực", "Polaris", "sao bắc cực|bắc cực tinh|polaris|north star|pole star"],
    ["Sirius", "Sao Thiên Lang", "Sirius", "sao thiên lang|thiên lang|sirius"],
    ["Vega", "Sao Chức Nữ", "Vega", "sao chức nữ|chức nữ|vega"],
    ["Altair", "Sao Ngưu Lang", "Altair", "sao ngưu lang|ngưu lang|altair"],
    ["M31", "Thiên hà Tiên Nữ", "Andromeda", "tiên nữ|thiên hà tiên nữ|andromeda|m 31"],
    ["M42", "Tinh vân Lạp Hộ", "Orion Nebula", "tinh vân lạp hộ|tinh vân orion|orion nebula|m 42"],
    ["M45", "Tua Rua", "Pleiades", "tua rua|pleiades|m 45"],
    ["MilkyWay", "Ngân Hà", "Milky Way", "ngân hà|dải ngân hà|milky way"],
    ["Orion", "Chòm Lạp Hộ", "Orion", "lạp hộ|chòm lạp hộ|orion"],
    ["UrsaMajor", "Chòm Đại Hùng", "Ursa Major", "đại hùng|bắc đẩu|sao bắc đẩu|big dipper|ursa major"],
    ["Aries", "Bạch Dương", "Aries", "bạch dương|aries"],
    ["Taurus", "Kim Ngưu", "Taurus", "kim ngưu|sao kim ngưu|taurus"],
    ["Gemini", "Song Tử", "Gemini", "song tử|gemini"],
    ["Cancer", "Cự Giải", "Cancer", "cự giải|cancer"],
    ["Leo", "Sư Tử", "Leo", "sư tử|leo"],
    ["Virgo", "Xử Nữ", "Virgo", "xử nữ|virgo"],
    ["Libra", "Thiên Bình", "Libra", "thiên bình|libra"],
    ["Scorpius", "Bọ Cạp", "Scorpius", "bọ cạp|thiên yết|hổ cáp|scorpio|scorpius"],
    ["Sagittarius", "Nhân Mã", "Sagittarius", "nhân mã|sagittarius"],
    ["Capricornus", "Ma Kết", "Capricorn", "ma kết|capricorn|capricornus"],
    ["Aquarius", "Bảo Bình", "Aquarius", "bảo bình|aquarius"],
    ["Pisces", "Song Ngư", "Pisces", "song ngư|pisces"],
    ["meteors", "Mưa sao băng", "Meteor showers", "sao băng|mưa sao băng|meteor|meteors|meteor shower|meteor showers|shooting stars"],
    ["comets", "Sao chổi", "Comets", "sao chổi|comet|comets"],
    // the second alias is how many people say it (escaped: the UI itself always writes "hố đen")
    ["blackhole", "Hố đen", "Black hole", "hố đen|l\u1ed7 \u0111en|black hole|black holes"],
  ];
  // half a name that fits two things
  const HALF = [["kim", ["Venus", "Taurus"]], ["ngưu", ["Taurus", "Altair"]]];
  let all = null;
  function bodies() {
    if (!all) all = BODIES.concat(moons().MOONS.map((m) => [m.id, m.id, m.id, m.id.toLowerCase()]));
    return all;
  }
  const bodyById = (id) => bodies().find((b) => b[0] === id);
  const GENERIC = "sao|ngôi sao|star|stars|hành tinh|planet|chòm sao|chòm|constellation|thiên hà|galaxy|tinh vân|nebula|vệ tinh|trời|bầu trời|gì|đâu|it|this|that";

  /* A recogniser often gets the tone or the last consonant of a planet wrong. Only right after "sao" (tones and
     final m/n/ng, c/t ignored), or for a long English planet name that starts right and is nearly spelled. */
  const ending = (w) => w.replace(/(ng|n|m)$/, "N").replace(/[ct]$/, "T");
  const SAO = { thuy: "Mercury", kim: "Venus", hoa: "Mars", moc: "Jupiter", tho: "Saturn" };
  const ENGLISH = ["mercury", "venus", "jupiter", "saturn", "uranus", "neptune"];
  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  function misheard(t) {
    if (t.length === 2 && t[0].p === "sao") {
      const k = Object.keys(SAO).find((x) => ending(x) === ending(t[1].p));
      return k ? bodyById(SAO[k]) : null;
    }
    if (t.length !== 1 || t[0].acc || t[0].p.length < 5) return null;
    const w = t[0].p, name = ENGLISH.find((n) => n.slice(0, 3) === w.slice(0, 3) && distance(n, w) <= 2);
    return name ? bodies().find((b) => b[2].toLowerCase() === name) : null;
  }

  /* ---- the words that carry meaning ---- */
  const LEX = {
    // particles, pronouns and politeness: allowed anywhere, mean nothing
    P: "tao|mày|mình|tớ|tui|tôi|em|anh|chị|bạn|ta|nó|tụi|giùm|giúp|hộ|giúp tao|đi|với|nha|nhé|nhá|nè|ơi|ạ|vậy|thế|cái|mấy|các|những|chút|chút xíu|xíu|tí|một chút|một tí|thử|luôn|chơi|đó|đấy|kia|này|cho|muốn|hãy|làm ơn|vui lòng|được không|dễ nhìn|cho dễ|cho rõ|thôi|the|please|can|could|would|you|i|we|me|us|lets|let|want|wanna|like|id|hey|ok|okay|just|some|then",
    GLUE: "for|về|vào|sang|qua|trên|dưới|bên|của|ở|ra|lại|tiếp|thêm|bớt|hơn|lên|to|of|at|into|in|on|over|it|this|that|lúc|rings|vành đai|cửa sổ|window",
    SEE: "xem|coi|ngó|ngắm|nhìn|see|show|look|look at|check|watch",
    SEARCH: "tìm|kiếm|tìm kiếm|find|search|search for|locate",
    OPEN: "mở|open|pull up|bring up|chỉ|point|chọn|chuyển|đổi|switch",
    GO: "đi tới|đi đến|đi qua|đi thăm|tới|đến|bay|ghé|thăm|đưa|chở|go|go to|visit|fly|travel|take|jump|nhảy|move",
    WHERE: "đâu|ở đâu|đâu rồi|nằm đâu|nằm ở đâu|ở chỗ nào|ở hướng nào|where|where is",
    SKY: "sao|ngôi sao|hành tinh|chòm sao|chòm|thiên hà|tinh vân|vệ tinh|sao chổi|star|planet|constellation|galaxy|nebula|comet",
    NEG: "đừng|chớ|không|dont|do not|never",
    HELP: "help|giúp|giúp đỡ|trợ giúp|hướng dẫn|cách dùng",
    ON: "bật|hiện|turn on|enable|display|on|hiện lại",
    OFF: "tắt|ẩn|giấu|bỏ|hide|turn off|disable|remove|off",
    UI: "giao diện|thanh công cụ|nút|controls|toolbar|interface|ui|buttons|hết|everything",
    IMMERSE: "toàn màn hình|đắm chìm|chế độ đắm chìm|immersive|immersive mode|full screen",
    EXIT: "thoát|exit|leave",
    PLAY: "chạy|tua|phát|play|run",
    CONT: "tiếp|tiếp tục|resume|continue",
    PAST: "quá khứ|past",
    REV: "lùi|ngược|tua ngược|rewind|backward|backwards|reverse|back in time|go back in time|in reverse",
    FWD: "tương lai|future|forward|fast forward",
    START: "từ đầu|from the start|from the beginning|start over|restart|bắt đầu lại",
    TIME: "thời gian|time",
    NOW: "hiện tại|bây giờ|now|present|today|live|hôm nay|real time|thời gian thực|giờ thực",
    TONIGHT: "tối nay|đêm nay|tonight",
    ZIN: "phóng to|phóng lớn|to lên|lại gần|gần hơn|zoom in|closer|bigger",
    ZOUT: "thu nhỏ|phóng nhỏ|nhỏ lại|ra xa|xa hơn|lùi ra|zoom out|soom out|smaller|farther",
    FIT: "vừa khung|vừa màn hình|fit|fit to screen|reset zoom|zoom fit",
    ZOOM: "zoom",
    TURN: "nhìn|ngó|quay|xoay|quay về|look|turn|face",
    DIRW: "hướng|phía",
    SPIN: "quay|xoay|spin|rotate|tự quay|auto rotate|spinning|rotating",
    QUAY: "quay",
    FAST: "nhanh|faster|speed up|nhanh hơn",
    SLOW: "chậm|slower|slow down|chậm hơn|chậm lại",
    STOP: "dừng|ngừng|ngưng|ngưng lại|khoan|khoan đã|khoan dừng|tạm dừng|dừng lại|ngừng lại|đứng lại|stop|pause|hold on|paws|freeze|thôi",
    STILL: "đứng yên",
    SHIP: "tàu|bay|ship|flying|flight",
    BACK: "quay lại|trở lại|trở về|lùi lại|quay về|trang trước|go back|back",
    CLOSE: "đóng|close|dismiss|thoát",
    MIC: "tắt mic|tắt micro|dừng nghe|ngừng nghe|stop listening|mic off",
    EN: "tiếng anh|english",
    VI: "tiếng việt|vietnamese",
    SPEAK: "nói|speak",
    SETTINGS: "cài đặt|settings",
    SNAP: "chụp|chụp ảnh|chụp hình|take a photo|take a picture|snapshot|screenshot",
  };
  let lex = null;
  /* longest known phrase first; a word without diacritics can carry the tags of several words */
  function segment(t) {
    if (!lex) lex = Object.keys(LEX).flatMap((tag) => P(LEX[tag]).map((ph) => ({ ph, tag })));
    const out = [];
    for (let i = 0; i < t.length;) {
      let len = 0, found = [];
      for (const { ph, tag } of lex) {
        if (ph.length < len || !at(t, i, ph)) continue;
        if (ph.length > len) { len = ph.length; found = []; }
        found.push({ tag, exact: ph.every((k, j) => t[i + j].m === k.m) });
      }
      // a word that is already right as it stands is not another word missing its marks ("cho" is not "chở")
      const exact = found.filter((f) => f.exact);
      let tags = (exact.length ? exact : found).map((f) => f.tag);
      // "cho toi …" is "cho tôi", not "tới"
      if (len === 1 && !t[i].acc && t[i].p === "toi" && i > 0 && t[i - 1].p === "cho") tags = ["P"];
      const words = t.slice(i, i + (len || 1));
      out.push({ tags: new Set(tags), words, from: i });
      i += words.length;
    }
    return out;
  }
  const tagged = (g, ...tags) => g.some((x) => tags.some((k) => x.tags.has(k)));
  // every segment must be a particle or one of the allowed kinds
  const only = (g, allowed) => { const ok = ("P " + allowed).split(" "); return g.every((x) => ok.some((k) => x.tags.has(k))); };
  const core = (g) => g.filter((x) => !(x.tags.size === 1 && x.tags.has("P"))).flatMap((x) => x.words);

  /* ---- numbers ---- */
  const UNITS = [["không|zero", 0], ["một|mốt|one", 1], ["hai|two", 2], ["ba|three", 3], ["bốn|tư|four", 4], ["năm|lăm|five", 5],
    ["sáu|six", 6], ["bảy|seven", 7], ["tám|eight", 8], ["chín|nine", 9], ["mười|ten", 10], ["eleven", 11], ["twelve", 12],
    ["thirteen", 13], ["fourteen", 14], ["fifteen", 15], ["sixteen", 16], ["seventeen", 17], ["eighteen", 18], ["nineteen", 19],
    ["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50], ["sixty", 60], ["seventy", 70], ["eighty", 80], ["ninety", 90]];
  const MAGS = [["nghìn|ngàn|thousand", 1e3], ["triệu|million|millions", 1e6], ["tỷ|tỉ|billion|billions", 1e9]];
  const YEAR = "năm|year|years";
  const digit = (t, i) => { const u = UNITS.find(([w]) => is([t[i]], w)); return u ? u[1] : null; };
  const mag = (t, i) => { const m = t[i] && MAGS.find(([w]) => is([t[i]], w)); return m ? m[1] : 0; };
  const big = (t, i) => !!t[i] && (mag(t, i) > 0 || is([t[i]], "trăm|mươi|hundred"));
  /* "mười hai nghìn", "two point five billion", "2.5 tỷ", "hai tỷ rưỡi" → { value, end } or null */
  function number(t, i) {
    let total = 0, cur = 0, last = 0, j = i, prev = "";
    for (; j < t.length; j++) {
      const w = [t[j]], d = digit(t, j);
      if (/^\d/.test(t[j].p)) { if (prev) break; cur = Number(t[j].p); prev = "digits"; }
      else if (is(w, "mươi")) { if (prev !== "unit") break; cur = cur - (cur % 10) + (cur % 10) * 10; prev = "tens"; }
      else if (is(w, "trăm|hundred")) { cur = (cur || 1) * 100; prev = "hundred"; }
      else if (mag(t, j)) { last = mag(t, j); total += (cur || 1) * last; cur = 0; prev = "mag"; }
      else if (is(w, "a") && !prev && big(t, j + 1)) continue;
      else if (is(w, "linh|lẻ|and") && prev) continue;
      else if (prev && (is(w, "rưỡi") || (is(w, "half") && is([t[j - 1]], "a")))) { if (last) total += last / 2; else cur += 0.5; prev = "half"; }
      else if (is(w, "a") && prev && t[j + 1] && is([t[j + 1]], "half")) continue;
      else if (prev && is(w, "phẩy|point") && t[j + 1] && (digit(t, j + 1) !== null || /^\d+$/.test(t[j + 1].p))) {
        const f = /^\d/.test(t[j + 1].p) ? t[j + 1].p : String(digit(t, j + 1));
        cur += Number("0." + f); j++; prev = "digits";
      } else if (d !== null) {
        if (is(w, "năm")) {
          // "năm" is five only before a magnitude or before the word for years; otherwise it is the word "year"
          const next = t[j + 1];
          const five = prev !== "tens" && next && (big(t, j + 1) || (is([next], YEAR) && !(j === i && big(t, j + 2))));
          if (!five) break;
        }
        if (is(w, "không") && !prev) break;
        if (is(w, "tư") && prev !== "tens") break;
        if (prev === "digits") break;
        // "hai lăm" = 25, "nineteen eighty four" = 1984, "mười hai" = 12
        if (prev === "unit" && cur < 10) cur = cur * 10 + d;
        else if (prev === "unit" && d >= 20 && cur < 100) cur = cur * 100 + d;
        else cur += d;
        prev = "unit";
      } else break;
    }
    return prev ? { value: total + cur, end: j } : null;
  }

  /* ---- time ---- */
  const BC = "trước công nguyên|trước công lịch|tcn|bc|bce|b c|before christ";
  const AD = "sau công nguyên|công nguyên|ad|a d|ce";
  const FUTURE = "nữa|sau|tới|sau này|sắp tới|trong tương lai|về sau|later|from now|in the future|ahead";
  const PAST = "trước|về trước|trước đây|ago|in the past|before|earlier";
  function timeSet(g) {
    // skip the verbs in front ("cho coi bầu trời …", "go to …")
    let i = 0;
    const lead = (x) => (tagged([x], "GO", "SEE", "OPEN", "PLAY", "TIME", "BACK", "SEARCH") || is(x.words, "bầu trời|sky|về|sang|to")) && !is(x.words, "in|sau");
    while (i < g.length && (lead(g[i]) || (g[i].tags.size === 1 && g[i].tags.has("P")))) i++;
    let j = g.length;
    while (j > i && tagged([g[j - 1]], "SEE", "OPEN", "SKY", "P")) j--;   // "… coi sao"
    let t = core(g.slice(i, j)), n;
    n = head(t, "bầu trời|the sky|sky"); if (n) t = t.slice(n);
    let sign = 0;
    n = head(t, "in|sau|after"); if (n) { sign = 1; t = t.slice(n); }
    n = head(t, "cách đây"); if (n) { sign = -1; t = t.slice(n); }
    let yearWord = false;
    n = head(t, "the year|year|năm");
    // "năm nghìn năm nữa" and "năm năm nữa" start with the number five; "năm 3000" and "năm năm nghìn" with the word
    const five = n === 1 && is([t[0]], "năm") && (big(t, 1) || (!!t[1] && is([t[1]], YEAR) && !big(t, 2)));
    if (n && !five) { yearWord = true; t = t.slice(n); }
    const num = number(t, 0);
    if (!num) return null;
    let rest = t.slice(num.end);
    const v = num.value;
    if (!Number.isFinite(v)) return null;
    const unit = rest.length && is([rest[0]], YEAR);
    if (unit) rest = rest.slice(1);
    const offset = (y) => (Math.abs(y) > 100000 ? { epochYears: y } : { offsetYears: Math.round(y) });
    if (unit) {
      if (!rest.length) return sign ? offset(sign * v) : null;
      if (!sign && is(rest, FUTURE)) return offset(v);
      if (!sign && is(rest, PAST)) return offset(-v);
      return null;
    }
    if (sign || v > 100000) return null;
    if (is(rest, BC)) return { calendarYear: -Math.round(v) };
    if (yearWord && (!rest.length || is(rest, AD))) return { calendarYear: Math.round(v) };
    return null;
  }

  /* ---- replies ---- */
  const DIRS = [["north", "bắc|north", "Bắc"], ["south", "nam|south", "Nam"], ["east", "đông|east", "Đông"], ["west", "tây|west", "Tây"],
    ["up", "lên|lên trên|up", "lên"], ["down", "xuống|xuống dưới|down", "xuống"], ["left", "trái|bên trái|left", "trái"], ["right", "phải|bên phải|right", "phải"]];
  const VIEWS = [["dome2d", "Vòm Trời", "Sky dome", "vòm trời|bầu trời|dome|sky dome|sky view|the sky"],
    ["globe3d", "Tinh Cầu", "Globe", "tinh cầu|quả cầu|thiên cầu|globe|celestial globe"],
    ["cockpit3d", "Du hành", "Cockpit", "du hành|buồng lái|cockpit|spaceship"],
    ["orbit3d", "Bề Mặt", "Surface", "bề mặt|soi 3d|soi|3d|surface|planet view|orbit view"],
    ["system3d", "Bản đồ vũ trụ", "Universe map", "bản đồ vũ trụ|vũ trụ|hệ mặt trời|universe map|universe|solar system|solar system map"]];
  const LAYERS = [["const", "đường chòm sao", "constellation lines", "chòm sao|đường chòm sao|constellations|constellation|constellation lines"],
    ["art", "hình chòm sao", "constellation art", "hình chòm sao|hình vẽ chòm sao|constellation art|constellation pictures"],
    ["labels", "nhãn tên", "labels", "nhãn|nhãn tên|tên sao|tên|labels|label|names|star names"],
    ["atmosphere", "khí quyển", "atmosphere", "khí quyển|bầu khí quyển|atmosphere"],
    ["ecliptic", "đường hoàng đạo", "ecliptic", "hoàng đạo|đường hoàng đạo|ecliptic"],
    ["xray", "nhìn xuyên đất", "see through the ground", "xuyên đất|nhìn xuyên đất|x ray|xray"]];
  const PAGES = { pricing: ["Mở trang gói Pro", "Open the Pro page"], account: ["Mở trang tài khoản", "Open the account page"],
    settings: ["Mở Cài đặt", "Open Settings"], feedback: ["Mở trang góp ý", "Open the feedback page"], snapshot: ["Mở khung chụp ảnh", "Open the snapshot panel"] };
  const fmt = (v, en) => v.toLocaleString(en ? "en-US" : "vi-VN", { maximumFractionDigits: 2 });
  function sayFor(intent, a, en) {
    const L = (vi, e) => (en ? e : vi);
    switch (intent) {
      case "show": { const b = a.id && bodyById(a.id), nm = b ? b[en ? 2 : 1] : a.query; return a.fly ? L("Bay tới " + nm, "Fly to " + nm) : L("Tìm " + nm, "Find " + nm); }
      case "view": { const v = VIEWS.find((x) => x[0] === a.view), b = a.id && bodyById(a.id), nm = b ? b[en ? 2 : 1] : a.query; return v[en ? 2 : 1] + (nm ? " · " + nm : ""); }
      case "zoom": return a.dir === "in" ? L("Phóng to", "Zoom in") : a.dir === "out" ? L("Thu nhỏ", "Zoom out") : L("Vừa khung", "Fit to screen");
      case "turn": { const d = DIRS.find((x) => x[0] === a.dir); return L("Nhìn " + d[2], "Look " + a.dir); }
      case "time.set":
        if (a.tonight) return L("21:00 tối nay", "Tonight at 21:00");
        if (a.calendarYear !== undefined) { const y = a.calendarYear; return y < 0 ? L("Năm " + -y + " TCN", "Year " + -y + " BCE") : L("Năm " + y, "Year " + y); }
        { const y = a.offsetYears !== undefined ? a.offsetYears : a.epochYears, n = fmt(Math.abs(y), en);
          return y < 0 ? L(n + " năm trước", n + " years ago") : L(n + " năm nữa", n + " years from now"); }
      case "time.play":
        if (a.fromStart) return L("Chạy từ đầu", "Play from the start");
        if (a.speed) return a.speed === "faster" ? L("Tua nhanh hơn", "Play faster") : L("Tua chậm hơn", "Play slower");
        return a.dir > 0 ? L("Tới tương lai", "Play forward") : L("Về quá khứ", "Play into the past");
      case "time.pause": return L("Tạm dừng thời gian", "Pause time");
      case "time.now": return L("Về hiện tại", "Back to now");
      case "flight.stop": return L("Dừng tàu", "Stop the ship");
      case "layer": { const x = LAYERS.find((y) => y[0] === a.layer); return (a.on ? L("Bật ", "Show ") : L("Tắt ", "Hide ")) + x[en ? 2 : 1]; }
      case "ui.hide": return L("Ẩn giao diện", "Hide the controls");
      case "ui.show": return L("Hiện giao diện", "Show the controls");
      case "spin": return { faster: L("Quay nhanh hơn", "Spin faster"), slower: L("Quay chậm lại", "Spin slower"), stop: L("Ngừng quay", "Stop spinning"), start: L("Cho quay", "Start spinning") }[a.mode];
      case "lang": return a.lang === "en" ? L("Chuyển sang tiếng Anh", "Switch to English") : L("Chuyển sang tiếng Việt", "Switch to Vietnamese");
      case "back": return L("Quay lại", "Go back");
      case "close": return a.target === "mic" ? L("Tắt micro", "Turn the mic off") : L("Đóng", "Close");
      case "help": return L("Trợ giúp", "Help");
      case "ask": return L("Trả lời câu hỏi", "Answer the question");
      case "open": return PAGES[a.page][en ? 1 : 0];
      case "choose": return L("Bạn muốn điều nào?", "Which one do you mean?");
      default: return L("Chưa hiểu, thử nói lại", "Not understood, try again");
    }
  }

  /* ---- the sentence ---- */
  const hit = (intent, args, confidence) => ({ intent, args: args || {}, confidence: confidence === undefined ? 0.9 : confidence });
  const pick = (list) => (list.length === 1 ? list[0] : { intent: "choose", args: {}, confidence: 0.4, choices: list.slice(0, 3) });
  const unknown = () => hit("unknown", {}, 0);
  const showHit = (b, en, fly, confidence) => hit("show", { id: b[0], query: b[en ? 2 : 1], fly: !!fly }, confidence);

  const ASK = "là gì|là sao|thế nào|như thế nào|làm sao|cách nào|làm thế nào|tại sao|vì sao|bao nhiêu|bao xa|bao lâu|bao giờ|khi nào|có phải|how|why|what|when|who|which";
  const PAY = "thanh toán|trả tiền|hoàn tiền|mua|mua gói|mua pro|gói pro|đăng ký gói|đăng ký pro|hủy gói|hủy đăng ký|nâng cấp|bảng giá|pay|payment|buy|purchase|checkout|check out|subscribe|unsubscribe|subscription|upgrade|pricing|refund";
  const ACCOUNT = "đăng nhập|đăng xuất|đăng ký|tài khoản|mật khẩu|log in|login|log out|logout|sign in|sign out|sign up|signin|account|password";
  const DELETE = "xóa|delete|remove|erase";
  const FEEDBACK = "góp ý|phản hồi|báo lỗi|đánh giá app|feedback|report a bug|bug report|review the app";
  const SHARE = "chia sẻ|đăng lên|gửi|share|send|post";
  function sensitive(t) {
    if (has(t, DELETE)) return has(t, ACCOUNT + "|dữ liệu|data|hồ sơ|profile|it|everything") ? "account" : "settings";
    if (has(t, FEEDBACK)) return "feedback";
    if (has(t, SHARE)) return "snapshot";
    if (has(t, PAY)) return "pricing";
    if (has(t, ACCOUNT)) return "account";
    return "";
  }

  const running = (ctx) => [
    ctx.timePlaying && hit("time.pause"), ctx.flying && hit("flight.stop"), ctx.spinning && hit("spin", { mode: "stop" })].filter(Boolean);

  function layer(g) {
    for (let i = 0; i < g.length; i++) for (let n = Math.min(3, g.length - i); n > 0; n--) {
      const words = g.slice(i, i + n).flatMap((x) => x.words);
      const x = LAYERS.find((y) => is(words, y[3]));
      if (!x) continue;
      const rest = g.slice(0, i).concat(g.slice(i + n));
      const off = tagged(rest, "OFF"), on = tagged(rest, "ON", "SEE", "OPEN");
      if ((off || on) && only(rest, "OFF ON SEE OPEN TURN GLUE")) return hit("layer", { layer: x[0], on: !off });
    }
    return null;
  }

  /* commands without an object: each one accepts its own words only */
  function command(g, t, ctx) {
    const play = (dir) => hit("time.play", { dir });
    const fits = (allowed) => only(g, allowed);
    if (tagged(g, "MIC") && fits("MIC GLUE")) return hit("close", { target: "mic" });
    if (tagged(g, "EN", "VI") && fits("EN VI SPEAK OPEN ON GLUE") && !(tagged(g, "EN") && tagged(g, "VI"))) return hit("lang", { lang: tagged(g, "EN") ? "en" : "vi" });
    if (tagged(g, "SETTINGS") && fits("SETTINGS OPEN SEE GO GLUE")) return hit("open", { page: "settings" });
    if (tagged(g, "SNAP") && fits("SNAP OPEN GLUE")) return hit("open", { page: "snapshot" });
    if (tagged(g, "TONIGHT") && fits("TONIGHT SEE GO SKY GLUE")) return hit("time.set", { tonight: true });
    if (tagged(g, "IMMERSE") && fits("IMMERSE ON OFF OPEN SEE GO EXIT GLUE")) return hit(tagged(g, "EXIT", "OFF") ? "ui.show" : "ui.hide");
    if (tagged(g, "UI") && tagged(g, "OFF", "ON", "SEE") && fits("UI OFF ON SEE OPEN TURN GLUE")) return hit(tagged(g, "OFF") ? "ui.hide" : "ui.show");

    // time
    const past = tagged(g, "PAST", "REV"), future = tagged(g, "FWD"), fromStart = tagged(g, "START");
    if (past || future || fromStart) {
      if (!fits("PAST REV FWD START PLAY CONT GO BACK TIME SPIN FAST SLOW SEE OPEN GLUE")) return null;
      if (fromStart) return hit("time.play", { dir: 1, fromStart: true });
      return past && future ? pick([play(1), play(-1)]) : play(past ? -1 : 1);
    }
    if (tagged(g, "NOW") && fits("NOW BACK GO TIME SEE OPEN GLUE")) return hit("time.now");

    // stopping
    if (tagged(g, "STOP", "STILL") && fits("STOP STILL SPIN SHIP TIME PLAY GLUE SEE")) {
      if (tagged(g, "SPIN")) return hit("spin", { mode: "stop" });
      if (tagged(g, "SHIP")) return hit("flight.stop");
      if (tagged(g, "TIME", "PLAY")) return hit("time.pause");
      const r = running(ctx);
      if (r.length) return pick(r);
      if (tagged(g, "STILL")) return hit("spin", { mode: "stop" }, 0.6);
      // a bare "dung" with nothing running may just as well be "đúng"
      return t.length === 1 && !t[0].acc && t[0].p === "dung" ? unknown() : hit("time.pause", {}, 0.6);
    }

    // zoom
    const zin = tagged(g, "ZIN"), zout = tagged(g, "ZOUT"), fit = tagged(g, "FIT");
    if ((zin || zout || fit) && fits("ZIN ZOUT FIT ZOOM GLUE SEE OPEN")) return hit("zoom", { dir: fit ? "fit" : zin ? "in" : "out" });
    if (tagged(g, "ZOOM") && fits("ZOOM GLUE")) return pick([hit("zoom", { dir: "in" }), hit("zoom", { dir: "out" })]);

    // looking somewhere: one direction, and a looking verb or the word "hướng"
    if (tagged(g, "TURN", "DIRW")) {
      let found = DIRS.filter((d) => g.some((x) => is(x.words, d[1])));
      if (found.length > 1) found = found.filter((d) => d[0] !== "up" && d[0] !== "down");   // "quay lên hướng bắc"
      const isDir = (x) => found.some((d) => is(x.words, d[1]));
      if (found.length === 1 && only(g.filter((x) => !isDir(x)), "TURN DIRW GLUE SEE GO BACK")) return hit("turn", { dir: found[0][0] });
    }

    // speed and spinning
    const fast = tagged(g, "FAST"), slow = tagged(g, "SLOW");
    if ((fast || slow) && fits("FAST SLOW SPIN PLAY TIME OPEN SEE GLUE")) {
      const mode = fast ? "faster" : "slower";
      if (tagged(g, "SPIN")) return hit("spin", { mode });
      if (tagged(g, "PLAY") && fast && !has(t, "nhanh hơn|faster")) return play(1);
      const a = hit("spin", { mode }), b = hit("time.play", { speed: mode });
      return tagged(g, "PLAY", "TIME") || (ctx.timePlaying && !ctx.spinning) ? b : ctx.spinning && !ctx.timePlaying ? a : pick([a, b]);
    }
    if (tagged(g, "PLAY", "CONT") && fits("PLAY CONT TIME GO SEE OPEN GLUE")) {
      if (tagged(g, "GO")) return play(1);   // "chạy tới", "tua tới"
      if (tagged(g, "CONT")) return play(ctx.timeDir === -1 ? -1 : 1);
      return ctx.timeDir ? play(ctx.timeDir) : pick([play(1), play(-1)]);
    }
    if (tagged(g, "BACK") && fits("BACK GLUE")) return hit("back");
    if (tagged(g, "SPIN") && fits("SPIN ON OPEN GLUE")) return tagged(g, "QUAY") ? pick([hit("spin", { mode: "start" }), hit("back")]) : hit("spin", { mode: "start" });
    if (tagged(g, "CLOSE") && fits("CLOSE GLUE")) return hit("close");
    if (tagged(g, "OFF") && fits("OFF GLUE") && g.some((x) => is(x.words, "tắt"))) return pick([hit("close"), hit("ui.hide")]);
    return null;
  }

  /* the longest stretch of the sentence that names something: built in, in the app's catalogue, or nearly right */
  function object(t, ctx, en) {
    const list = t.slice(0, 12);
    const lookup = (words) => {
      if (!ctx.findObject || is(words, GENERIC)) return null;
      try {
        const o = ctx.findObject(words.map((x) => x.raw).join(" "));
        return o && o.id ? o : null;
      } catch (e) { return null; }
    };
    for (let n = Math.min(5, list.length); n > 0; n--) for (let i = 0; i + n <= list.length; i++) {
      const words = list.slice(i, i + n);
      let r = null;
      const b = bodies().find((x) => is(words, x[3]));
      if (b) r = (fly) => showHit(b, en, fly);
      else if (only(segment(words), "SKY") || !only(segment(words), "SEE SEARCH OPEN GO WHERE GLUE")) {
        const o = lookup(words);
        if (o) r = (fly) => hit("show", { id: o.id, query: o.name || words.map((x) => x.raw).join(" "), fly: !!fly }, 0.85);
      }
      if (r) return { make: r, before: t.slice(0, i), after: t.slice(i + n), exact: true };
    }
    for (let n = 2; n > 0; n--) for (let i = 0; i + n <= list.length; i++) {
      const m = misheard(list.slice(i, i + n));
      if (m) return { make: (fly) => showHit(m, en, fly, 0.6), before: t.slice(0, i), after: t.slice(i + n), exact: false };
    }
    return null;
  }
  const LOOKING = "SEE SEARCH OPEN GO WHERE SKY GLUE TURN ZIN BACK NOW";

  function view(t, ctx, en) {
    for (let n = Math.min(4, t.length); n > 0; n--) for (let i = 0; i + n <= t.length; i++) {
      const v = VIEWS.find((x) => is(t.slice(i, i + n), x[3]));
      if (!v) continue;
      const rest = t.slice(0, i).concat(t.slice(i + n));
      if (only(segment(rest), "SEE OPEN GO GLUE")) return hit("view", { view: v[0] });
      const o = object(rest, ctx, en);
      if (o && only(segment(o.before), LOOKING) && only(segment(o.after), LOOKING)) {
        const a = o.make(false).args;
        return hit("view", { view: v[0], id: a.id, query: a.query });
      }
    }
    return null;
  }

  function thing(g, t, spoken, ctx, en) {
    let fly = tagged(g, "GO");
    const rest = segment(t).filter((x) => !tagged([x], "SEE", "SEARCH", "OPEN", "GO", "WHERE", "SKY", "GLUE"));
    const bare = t.filter((x) => !is([x], "sao|chòm"));
    const o = object(spoken, ctx, en);
    if (o && only(segment(o.before), LOOKING) && only(segment(o.after), LOOKING)) {
      // "cho tao đi mặt trăng": "đi" is a particle everywhere except right before the thing to go to
      fly = fly || (o.before.length > 0 && is(o.before.slice(-1), "đi"));
      return o.make(fly);
    }
    const half = HALF.find(([h]) => rest.length && is(core(rest).filter((x) => !is([x], "sao|chòm")), h));
    return half && bare.length ? pick(half[1].map((id) => showHit(bodyById(id), en, fly))) : null;
  }

  /* a clear looking verb and a name nobody here knows: let the app search for it */
  function search(g) {
    const clear = tagged(g, "SEE", "SEARCH", "WHERE");
    if (!clear && !tagged(g, "OPEN", "GO")) return null;
    const edge = (x) => tagged([x], "SEE", "SEARCH", "OPEN", "GO", "WHERE", "GLUE") || (x.tags.size === 1 && x.tags.has("P"));
    let i = 0, j = g.length;
    while (i < j && edge(g[i])) i++;
    while (j > i && edge(g[j - 1])) j--;
    const inner = g.slice(i, j), words = core(inner);
    if (!words.length || words.length > 4 || is(words, GENERIC) || inner.every((x) => x.tags.has("SKY"))) return null;
    if (tagged(inner, "NEG", "OFF", "ON", "STOP", "PLAY", "NOW", "CLOSE", "UI", "SPIN")) return null;
    // "mở cửa", "đi tới siêu thị": opening and going need a word that says it is in the sky
    if (!clear && !tagged(inner, "SKY")) return null;
    return hit("show", { query: words.map((x) => x.raw).join(" "), fly: tagged(g, "GO") }, 0.5);
  }

  function read(text, lang, ctx) {
    const en = lang === "en", spoken = tokens(text);
    if (!spoken.length) return unknown();
    const g = segment(spoken);
    if (tagged(g, "HELP") && only(g, "HELP GLUE")) return hit("help");
    if (is(spoken, "what can i say|what can you do|nói được gì")) return hit("help");
    const t = core(g);
    if (!t.length) return unknown();
    // "đừng …" / "don't …" never runs the thing it names (only the accented word: "dung lại" means stop)
    const first = g.find((x) => !(x.tags.size === 1 && x.tags.has("P")));
    if (first.tags.has("NEG") && (first.words[0].acc || is(first.words, "dont|do not|never"))) return unknown();
    const l = layer(g);
    if (l) return l;
    // "… trông ra sao" asks; "chở tao ra sao diêm vương" does not, so only at the end
    const asks = has(spoken, ASK) || is(spoken.slice(-2), "ra sao");
    const page = sensitive(spoken) || sensitive(t);
    if (page && !asks) {
      // unaccented "mua sao bang" is far more likely the meteor shower: offer both
      if (page === "pricing" && is(t, "mưa sao băng") && !t[0].acc) return pick([showHit(bodyById("meteors"), en), hit("open", { page })]);
      return hit("open", { page });
    }
    if (asks) return hit("ask", { text: String(text).trim().slice(0, 160) }, 0.7);
    const when = timeSet(g);
    if (when) return hit("time.set", when);
    return view(spoken, ctx, en) || command(g, t, ctx) || thing(g, t, spoken, ctx, en) || search(g) || unknown();
  }

  function parse(text, lang, ctx) {
    const en = lang === "en";
    const r = read(text, lang, ctx || {});
    for (const x of [r].concat(r.choices || [])) x.say = sayFor(x.intent, x.args, en);
    return r;
  }

  const api = { parse, INTENTS };
  if (isNode) module.exports = api;
  else global.SkyVoice = api;
})(typeof window !== "undefined" ? window : globalThis);
