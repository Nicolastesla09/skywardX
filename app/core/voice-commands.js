/* SkyVoice (SKY-134): what one spoken (or typed) sentence means, Vietnamese or English. Pure: no DOM, no network.
   parse(text, lang, ctx) → { intent, args, confidence, say, choices? }. The app performs the intent; this file
   never does anything itself.
   ctx: { timePlaying, timeDir, flying, spinning } — only used to settle words like "dừng", "chạy", "nhanh hơn".
   Matching rule: a word heard WITH diacritics must match them ("đúng" is not "dừng"); a word without diacritics
   matches either way, and when that leaves two readings the result is intent "choose" with up to three choices.
   Safety: payment, sign-in, deletion, feedback and sharing only ever give intent "open" { page }.
   Needs norm() from app/ui/help-chat.js. module.exports under node, window.SkyVoice in the browser. */
(function (global) {
  "use strict";

  const isNode = typeof module !== "undefined" && module.exports;
  const helpNorm = isNode ? require("../ui/help-chat.js").norm : (s) => global.SkyHelp.norm(s);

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
  // words taken by the longest phrase at the start / end (0 = none)
  const head = (t, list) => { const ph = P(list).find((x) => at(t, 0, x)); return ph ? ph.length : 0; };
  const tail = (t, list) => { const ph = P(list).find((x) => at(t, t.length - x.length, x)); return ph ? ph.length : 0; };

  const LEAD = "ơi|này|làm ơn|vui lòng|hãy|giúp tao|giúp mình|giúp tôi|giúp tớ|cho tao|cho tôi|cho mình|cho tớ|tôi muốn|tao muốn|mình muốn|muốn|bạn|please|hey|ok|okay|can you|could you|i want to|id like to|help me";
  const TRAIL = "đi|nhé|nha|nào|ạ|với|ơi|vậy|giúp tao|giúp mình|giúp tôi|hộ tao|hộ mình|please|for me";
  const HELP = "help|help me|giúp|giúp đỡ|giúp tôi|giúp mình|giúp tao|trợ giúp|hướng dẫn|cách dùng|nói được gì|what can i say|what can you do";
  // "mở giúp mình …": the courtesy can also sit inside the sentence
  const INSIDE = "giúp tao|giúp mình|giúp tôi|cho tao|cho tôi|cho mình";
  function strip(t) {
    for (;;) {
      if (is(t, HELP)) return t;
      const mid = t.findIndex((_, i) => i > 0 && P(INSIDE).some((ph) => at(t, i, ph)));
      if (mid > 0) { t = t.slice(0, mid).concat(t.slice(mid + 2)); continue; }
      let n = head(t, LEAD);
      if (n && n < t.length) { t = t.slice(n); continue; }
      n = tail(t, TRAIL);
      if (n && n < t.length) { t = t.slice(0, -n); continue; }
      return t;
    }
  }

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
  const bodyById = (id) => BODIES.find((b) => b[0] === id);
  const PREFIX = "the|ngôi sao|sao|hành tinh|chòm sao|chòm|thiên hà|tinh vân|cái|con|planet|star|constellation|galaxy";
  const GENERIC = "sao|ngôi sao|star|stars|hành tinh|planet|chòm sao|chòm|constellation|thiên hà|galaxy|tinh vân|gì|đâu|it|this|that";
  function body(t) {
    for (;;) {
      const b = BODIES.find((x) => is(t, x[3]));
      if (b) return b;
      const n = head(t, PREFIX);
      if (!n || n >= t.length) return null;
      t = t.slice(n);
    }
  }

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
  const GO = "đi tới|đi đến|tới|đến|nhảy tới|nhảy đến|chuyển tới|chuyển sang|xem|sang|về|quay về|tua tới|tua đến|tua về|bay tới|bay đến|go to|go|jump to|take me to|travel to|show me|show|set|move to";
  const BC = "trước công nguyên|trước công lịch|tcn|bc|bce|b c|before christ";
  const AD = "sau công nguyên|công nguyên|ad|a d|ce";
  const FUTURE = "nữa|sau|tới|sau này|sắp tới|trong tương lai|về sau|later|from now|in the future|ahead";
  const PAST = "trước|về trước|trước đây|ago|in the past|before|earlier";
  function timeSet(t) {
    let n = head(t, GO);
    if (n) t = t.slice(n);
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
      case "view": { const v = VIEWS.find((x) => x[0] === a.view), b = a.id && bodyById(a.id); return v[en ? 2 : 1] + (b ? " · " + b[en ? 2 : 1] : ""); }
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
  const showHit = (b, en, fly) => hit("show", { id: b[0], query: b[en ? 2 : 1], fly: !!fly });

  const ASK = "là gì|là sao|thế nào|như thế nào|làm sao|cách nào|làm thế nào|tại sao|vì sao|bao nhiêu|bao xa|bao lâu|bao giờ|khi nào|có phải|được không|how|why|what|when|who|which";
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

  const ON = "bật|hiện|mở|xem|cho xem|cho hiện|show|turn on|enable|display", OFF = "tắt|ẩn|giấu|bỏ|hide|turn off|disable|remove";
  function layer(t) {
    let on = null, rest = t, n;
    if ((n = head(t, OFF))) { on = false; rest = t.slice(n); }
    else if ((n = head(t, ON))) { on = true; rest = t.slice(n); }
    else if (head(t, "turn") && (n = tail(t, "on|off"))) { on = is(t.slice(-1), "on"); rest = t.slice(1, -1); }
    if (on === null) return null;
    const x = LAYERS.find((y) => is(rest, y[3]));
    return x ? hit("layer", { layer: x[0], on }) : null;
  }

  const running = (ctx) => [
    ctx.timePlaying && hit("time.pause"), ctx.flying && hit("flight.stop"), ctx.spinning && hit("spin", { mode: "stop" })].filter(Boolean);

  function command(t, ctx) {
    const play = (dir) => hit("time.play", { dir });
    if (is(t, HELP)) return hit("help");
    if (is(t, "tiếng anh|nói tiếng anh|chuyển sang tiếng anh|đổi sang tiếng anh|english|switch to english|speak english")) return hit("lang", { lang: "en" });
    if (is(t, "tiếng việt|nói tiếng việt|chuyển sang tiếng việt|đổi sang tiếng việt|vietnamese|switch to vietnamese|speak vietnamese")) return hit("lang", { lang: "vi" });
    if (is(t, "hiện tại|bây giờ|hôm nay|về hiện tại|về lại hiện tại|đi tới hiện tại|đến hiện tại|quay về hiện tại|trở về hiện tại|quay lại hiện tại|về bây giờ|thời gian thực|giờ thực|live|go live|now|go to now|back to now|present|back to the present|real time|today")) return hit("time.now");
    if (is(t, "tối nay|đêm nay|xem tối nay|tonight")) return hit("time.set", { tonight: true });
    if (is(t, "tới tương lai|đến tương lai|chạy tới tương lai|tua tới tương lai|đi tới tương lai|bay tới tương lai|chạy tới|tua tới|tua nhanh|tua nhanh tới tương lai|về tương lai|chạy về tương lai|play forward|forward in time|go to the future|to the future|into the future|fast forward|run forward|play to the future")) return play(1);
    if (is(t, "về quá khứ|quay về quá khứ|chạy về quá khứ|tua về quá khứ|đi về quá khứ|trở về quá khứ|bay về quá khứ|chạy lùi|tua lùi|tua ngược|chạy ngược|play backward|play backwards|go back in time|back in time|to the past|into the past|go to the past|rewind|play in reverse|reverse")) return play(-1);
    if (is(t, "từ đầu|chạy từ đầu|phát từ đầu|chạy lại từ đầu|xem từ đầu|bắt đầu lại|from the start|play from the start|from the beginning|play from the beginning|start over|restart")) return hit("time.play", { dir: 1, fromStart: true });
    if (is(t, "chạy tiếp|phát tiếp|tiếp tục|resume|continue")) return play(ctx.timeDir === -1 ? -1 : 1);
    if (is(t, "chạy|phát|play|chạy thời gian|play time")) return ctx.timeDir ? play(ctx.timeDir) : pick([play(1), play(-1)]);
    if (is(t, "dừng thời gian|dừng tua|tạm dừng thời gian|pause time|stop time|stop the time")) return hit("time.pause");
    if (is(t, "dừng tàu|dừng bay|ngừng bay|stop the ship|stop flying|stop the flight")) return hit("flight.stop");
    if (is(t, "dừng quay|ngừng quay|đứng yên|stop spinning|stop rotating|stop the spin")) return hit("spin", { mode: "stop" });
    if (is(t, "tạm dừng|dừng|dừng lại|ngừng|ngừng lại|đứng lại|thôi|pause|stop|hold on|paws")) {
      const r = running(ctx);
      if (r.length) return pick(r);
      // a bare "dung" with nothing running may just as well be "đúng"
      return t.length === 1 && !t[0].acc && t[0].p === "dung" ? unknown() : hit("time.pause", {}, 0.6);
    }
    if (is(t, "nhanh hơn|chậm hơn|chậm lại|faster|slower|speed up|slow down")) {
      const s = is(t, "nhanh hơn|faster|speed up") ? "faster" : "slower";
      const a = hit("spin", { mode: s }), b = hit("time.play", { speed: s });
      return ctx.timePlaying && !ctx.spinning ? b : ctx.spinning && !ctx.timePlaying ? a : pick([a, b]);
    }
    if (is(t, "quay nhanh|quay nhanh hơn|xoay nhanh|xoay nhanh hơn|spin faster|rotate faster")) return hit("spin", { mode: "faster" });
    if (is(t, "quay chậm|quay chậm lại|quay chậm hơn|xoay chậm|xoay chậm lại|spin slower|rotate slower|slow down the spin")) return hit("spin", { mode: "slower" });
    if (is(t, "tự quay|cho quay|xoay|xoay vòng|spin|rotate|start spinning|auto rotate")) return hit("spin", { mode: "start" });
    if (is(t, "quay")) return pick([hit("spin", { mode: "start" }), hit("back")]);
    if (is(t, "phóng to|phóng to lên|to lên|lại gần|gần hơn|zoom in|closer|bigger")) return hit("zoom", { dir: "in" });
    if (is(t, "thu nhỏ|thu nhỏ lại|phóng nhỏ|ra xa|xa hơn|lùi ra|zoom out|soom out|smaller|farther")) return hit("zoom", { dir: "out" });
    if (is(t, "vừa khung|vừa màn hình|fit|fit to screen|reset zoom|zoom fit")) return hit("zoom", { dir: "fit" });
    if (is(t, "zoom")) return pick([hit("zoom", { dir: "in" }), hit("zoom", { dir: "out" })]);
    if (is(t, "ẩn giao diện|ẩn thanh công cụ|ẩn nút|ẩn hết|toàn màn hình|đắm chìm|chế độ đắm chìm|hide controls|hide the controls|hide interface|hide the interface|hide ui|hide toolbar|hide the toolbar|immersive mode|full screen")) return hit("ui.hide");
    if (is(t, "hiện giao diện|hiện thanh công cụ|hiện nút|hiện lại|show controls|show the controls|show interface|show the interface|show ui|show toolbar|show the toolbar|exit full screen")) return hit("ui.show");
    if (is(t, "quay lại|trở lại|quay về|lùi lại|go back|back")) return hit("back");
    if (is(t, "tắt mic|tắt micro|dừng nghe|ngừng nghe|stop listening|mic off")) return hit("close", { target: "mic" });
    if (is(t, "đóng|đóng lại|đóng cửa sổ|thoát|close|close it|close this|dismiss")) return hit("close");
    if (is(t, "cài đặt|mở cài đặt|settings|open settings")) return hit("open", { page: "settings" });
    if (is(t, "tắt")) return pick([hit("close"), hit("ui.hide")]);
    if (is(t, "chụp|chụp ảnh|chụp hình|take a photo|take a picture|snapshot|screenshot")) return hit("open", { page: "snapshot" });
    return null;
  }

  function turn(t) {
    let n = head(t, "nhìn về|nhìn sang|nhìn|quay sang|xoay sang|quay về|quay|look to the|look to|look|turn to the|turn to|turn|face");
    let rest = t.slice(n);
    const w = head(rest, "về hướng|hướng|về phía|phía|sang|bên|to the");
    if (w && w < rest.length) { rest = rest.slice(w); n += w; }
    if (!n) return null;
    const d = DIRS.find((x) => is(rest, x[1]));
    return d ? hit("turn", { dir: d[0] }) : null;
  }

  const OPENER = "mở|xem|cho xem|chuyển sang|chuyển tới|sang|vào|chế độ|open|show me|show|switch to|go to";
  function view(t, en) {
    for (let n = head(t, OPENER); n && n < t.length; n = head(t, OPENER)) t = t.slice(n);
    let n = head(t, "the"); if (n) t = t.slice(n);
    const whole = VIEWS.find((v) => is(t, v[3]));
    if (whole) return hit("view", { view: whole[0] });
    for (const v of VIEWS) {
      if (!(n = head(t, v[3]))) continue;
      const rest = t.slice(n), m = head(rest, "tới|đến|của|of|to");
      const b = body(rest.slice(m));
      if (b) return hit("view", { view: v[0], id: b[0], query: b[en ? 2 : 1] });
    }
    return null;
  }

  const WHERE = "ở đâu|đâu|đâu rồi|nằm đâu|ở chỗ nào|ở hướng nào";
  // [verbs, flies there, may carry a name this file does not know]
  const VERBS = [["bay tới|bay đến|bay về|bay sang|fly to", true, true], ["đi tới|đi đến|tới|đến|go to|take me to", true, false],
    ["phóng to|zoom to|zoom in on", false, false],
    ["tìm|tìm kiếm|search for|search|find|locate|where is", false, true],
    ["mở|xem|cho xem|ngắm|chỉ|chỉ cho|nhìn|show me|show|look at|open|point to|where", false, false]];
  function thing(t, en) {
    const w = tail(t, WHERE);
    if (w) t = t.slice(0, -w);
    let verb = null, n = 0;
    for (const v of VERBS) { const k = head(t, v[0]); if (k > n) { n = k; verb = v; } }
    let rest = t.slice(n);
    // "xem chỗ … " and "the …" are only wrapping
    const k = head(rest, "the"); if (k && k < rest.length) rest = rest.slice(k);
    if (!rest.length) return null;
    const b = body(rest);
    if (b) return showHit(b, en, verb && verb[1]);
    const half = HALF.find(([h]) => is(rest.slice(head(rest, "sao|chòm")), h));
    if (half) return pick(half[1].map((id) => showHit(bodyById(id), en, verb && verb[1])));
    if (verb && verb[2] && rest.length <= 4 && !is(rest, GENERIC)) return hit("show", { query: rest.map((x) => x.raw).join(" "), fly: verb[1] }, 0.5);
    return null;
  }

  function read(text, lang, ctx) {
    const en = lang === "en", all = tokens(text);
    if (!all.length) return unknown();
    const t = strip(all);
    // "đừng …" / "don't …" never runs the thing it names (only the accented word: "dung lại" means stop)
    if ((t[0].acc && is([t[0]], "đừng|chớ|không")) || head(t, "dont|do not|never")) return unknown();
    const plain = t.filter((x) => !is([x], "the|các|những"));
    const l = layer(plain);
    if (l) return l;
    const asks = !is(t, HELP) && has(all, ASK);
    const page = sensitive(all);
    if (page && !asks) {
      // unaccented "mua sao bang" is far more likely the meteor shower: offer both
      if (page === "pricing" && is(t, "mưa sao băng") && !t[0].acc) return pick([showHit(bodyById("meteors"), en), hit("open", { page })]);
      return hit("open", { page });
    }
    if (asks && is(t, "what can i say|what can you do")) return hit("help");
    if (asks) return hit("ask", { text: String(text).trim().slice(0, 160) }, 0.7);
    const c = command(t, ctx);
    if (c) return c;
    const d = turn(t);
    if (d) return d;
    const when = timeSet(t);
    if (when) return hit("time.set", when);
    return view(plain, en) || thing(t, en) || unknown();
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
