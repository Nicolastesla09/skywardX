// SKY-134: what a spoken or typed sentence means. Vietnamese with and without diacritics, and English.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const V = createRequire(import.meta.url)("../app/core/voice-commands.js");

// [phrase, intent, expected args (subset), ctx]
const show = (id) => ["show", { id }];
const play = (dir) => ["time.play", { dir }];
const C = (phrase, [intent, args = {}], ctx) => [phrase, intent, args, ctx];
const CASES = [
  // objects
  C("bay tới sao Hỏa", ["show", { id: "Mars", fly: true }]), C("bay toi sao hoa", show("Mars")), C("Bay tới sao Hoả đi", show("Mars")),
  C("bay đến sao Hỏa nhé", show("Mars")), C("xem sao Kim", show("Venus")), C("sao kim ở đâu", show("Venus")), C("sao kim o dau", show("Venus")),
  C("chòm Kim Ngưu", show("Taurus")), C("kim nguu", show("Taurus")), C("xem chòm sao Kim Ngưu", show("Taurus")), C("tìm sao Thổ", show("Saturn")),
  C("cho tao xem sao Mộc", show("Jupiter")), C("sao thuy", show("Mercury")), C("tìm mặt trăng", show("Moon")), C("trăng đâu rồi", show("Moon")),
  C("mở mặt trời", show("Sun")), C("sao Bắc Cực", show("Polaris")), C("sao bac cuc o dau", show("Polaris")), C("sao Thiên Lang", show("Sirius")),
  C("sao Chức Nữ", show("Vega")), C("sao ngưu lang", show("Altair")), C("thiên hà Tiên Nữ", show("M31")), C("chòm Lạp Hộ", show("Orion")),
  C("chòm Sư Tử", show("Leo")), C("su tu", show("Leo")), C("Thiên Vương tinh", show("Uranus")), C("hải vương", show("Neptune")),
  C("sao Diêm Vương", show("Pluto")), C("sao Hỏa tinh", show("Mars")), C("xao hoa", show("Mars")), C("sao hôm", show("Venus")),
  C("mưa sao băng", show("meteors")), C("hố đen", show("blackhole")), C("lỗ đen", show("blackhole")), C("tìm Betelgeuse", ["show", { query: "betelgeuse" }]),
  C("show me Saturn", show("Saturn")), C("Show me Saturn please", show("Saturn")), C("where is Mars?", show("Mars")), C("where's the Moon", show("Moon")),
  C("fly to Jupiter", ["show", { id: "Jupiter", fly: true }]), C("find Vega", show("Vega")), C("go to Andromeda", show("M31")), C("look at Venus", show("Venus")),
  C("Orion", show("Orion")), C("can you find Polaris for me", show("Polaris")), C("search for Sirius", show("Sirius")), C("the Milky Way", show("MilkyWay")),
  C("tìm cho tôi sao Thổ", show("Saturn")), C("bay tới sao Hỏa giúp tao", show("Mars")), C("sao Hỏa ở đâu vậy", show("Mars")), C("phóng to sao Hỏa", show("Mars")),
  C("mở giúp mình du hành", ["view", { view: "cockpit3d" }]), C("bạn mở bản đồ vũ trụ", ["view", { view: "system3d" }]), C("xem hình chòm sao", ["layer", { layer: "art", on: true }]),
  C("chụp ảnh", ["open", { page: "snapshot" }]), C("về lại hiện tại", ["time.now"]), C("tua nhanh tới tương lai", play(1)),
  C("cho tao đi mặt trăng", ["show", { id: "Moon", fly: true }]), C("ngó sao Kim", show("Venus")), C("ngưng lại", ["time.pause"]),
  C("thu nhỏ xíu", ["zoom", { dir: "out" }]), C("trở về trang trước", ["back"]), C("bật tiếng anh lên", ["lang", { lang: "en" }]),
  // views
  C("vòm trời", ["view", { view: "dome2d" }]), C("chuyển sang vòm trời", ["view", { view: "dome2d" }]), C("tinh cầu", ["view", { view: "globe3d" }]),
  C("qua cau", ["view", { view: "globe3d" }]), C("du hành", ["view", { view: "cockpit3d" }]), C("du hành tới sao Hỏa", ["view", { view: "cockpit3d", id: "Mars" }]),
  C("soi 3D sao Thổ", ["view", { view: "orbit3d", id: "Saturn" }]), C("bề mặt sao Hỏa", ["view", { view: "orbit3d", id: "Mars" }]),
  C("bản đồ vũ trụ", ["view", { view: "system3d" }]), C("mo ban do vu tru", ["view", { view: "system3d" }]), C("open the universe map", ["view", { view: "system3d" }]),
  C("switch to dome", ["view", { view: "dome2d" }]), C("solar system", ["view", { view: "system3d" }]),
  // zoom and turn
  C("phóng to", ["zoom", { dir: "in" }]), C("phong to len", ["zoom", { dir: "in" }]), C("thu nhỏ lại", ["zoom", { dir: "out" }]),
  C("zoom in", ["zoom", { dir: "in" }]), C("zoom out please", ["zoom", { dir: "out" }]), C("vừa khung", ["zoom", { dir: "fit" }]),
  C("nhìn hướng bắc", ["turn", { dir: "north" }]), C("nhin huong nam", ["turn", { dir: "south" }]), C("quay sang phía đông", ["turn", { dir: "east" }]),
  C("huong tay", ["turn", { dir: "west" }]), C("nhìn lên", ["turn", { dir: "up" }]), C("nhìn xuống", ["turn", { dir: "down" }]),
  C("look north", ["turn", { dir: "north" }]), C("turn left", ["turn", { dir: "left" }]), C("look to the south", ["turn", { dir: "south" }]),
  // time: set
  C("năm 3000", ["time.set", { calendarYear: 3000 }]), C("đi tới năm 1054", ["time.set", { calendarYear: 1054 }]),
  C("nam 2000 truoc cong nguyen", ["time.set", { calendarYear: -2000 }]), C("năm 2000 TCN", ["time.set", { calendarYear: -2000 }]),
  C("go to the year 500 BC", ["time.set", { calendarYear: -500 }]), C("year two thousand", ["time.set", { calendarYear: 2000 }]),
  C("năm ba nghìn", ["time.set", { calendarYear: 3000 }]), C("5000 năm nữa", ["time.set", { offsetYears: 5000 }]),
  C("năm nghìn năm nữa", ["time.set", { offsetYears: 5000 }]), C("4.000 năm trước", ["time.set", { offsetYears: -4000 }]),
  C("bon nghin nam truoc", ["time.set", { offsetYears: -4000 }]), C("mười hai nghìn năm sau", ["time.set", { offsetYears: 12000 }]),
  C("hai mươi năm nữa", ["time.set", { offsetYears: 20 }]), C("nam nam nua", ["time.set", { offsetYears: 5 }]),
  C("in 5000 years", ["time.set", { offsetYears: 5000 }]), C("4,000 years ago", ["time.set", { offsetYears: -4000 }]),
  C("twelve thousand years from now", ["time.set", { offsetYears: 12000 }]), C("4 tỷ năm trước", ["time.set", { epochYears: -4e9 }]),
  C("bốn tỷ năm nữa", ["time.set", { epochYears: 4e9 }]), C("một trăm triệu năm trước", ["time.set", { epochYears: -1e8 }]),
  C("hai tỷ rưỡi năm nữa", ["time.set", { epochYears: 2.5e9 }]), C("2,5 tỷ năm nữa", ["time.set", { epochYears: 2.5e9 }]),
  C("two point five billion years ago", ["time.set", { epochYears: -2.5e9 }]), C("a million years from now", ["time.set", { epochYears: 1e6 }]),
  C("year nineteen eighty four", ["time.set", { calendarYear: 1984 }]), C("năm năm nghìn", ["time.set", { calendarYear: 5000 }]),
  C("năm năm nữa", ["time.set", { offsetYears: 5 }]), C("hai lăm năm nữa", ["time.set", { offsetYears: 25 }]),
  C("tối nay", ["time.set", { tonight: true }]), C("tonight", ["time.set", { tonight: true }]),
  // time: play, pause, now
  C("chạy tới tương lai", play(1)), C("chay toi tuong lai", play(1)), C("tua tới", play(1)), C("play forward", play(1)), C("fast forward", play(1)),
  C("về quá khứ", play(-1)), C("quay ve qua khu", play(-1)), C("tua ngược", play(-1)), C("go back in time", play(-1)), C("rewind", play(-1)),
  C("chạy từ đầu", ["time.play", { fromStart: true }]), C("play from the start", ["time.play", { fromStart: true }]),
  C("chạy tiếp", play(-1), { timeDir: -1 }), C("play", play(1), { timeDir: 1 }),
  C("dừng lại", ["time.pause"], { timePlaying: true }), C("dung lai", ["time.pause"], { timePlaying: true }), C("tạm dừng", ["time.pause"]),
  C("pause", ["time.pause"]), C("stop", ["time.pause"], { timePlaying: true }), C("dung", ["time.pause"], { timePlaying: true }),
  C("dừng lại", ["flight.stop"], { flying: true }), C("stop", ["spin", { mode: "stop" }], { spinning: true }),
  C("dừng thời gian", ["time.pause"], { flying: true, timePlaying: true }), C("stop the ship", ["flight.stop"], { flying: true, timePlaying: true }),
  C("hiện tại", ["time.now"]), C("ve hien tai", ["time.now"]), C("back to now", ["time.now"]), C("live", ["time.now"]),
  C("nhanh hơn", ["time.play", { speed: "faster" }], { timePlaying: true }),
  // layers, interface, spin, language, navigation, help
  C("bật chòm sao", ["layer", { layer: "const", on: true }]), C("tat chom sao", ["layer", { layer: "const", on: false }]),
  C("tắt nhãn", ["layer", { layer: "labels", on: false }]), C("show the labels", ["layer", { layer: "labels", on: true }]),
  C("remove labels", ["layer", { layer: "labels", on: false }]), C("turn the atmosphere off", ["layer", { layer: "atmosphere", on: false }]),
  C("bật khí quyển", ["layer", { layer: "atmosphere", on: true }]), C("hide constellations", ["layer", { layer: "const", on: false }]),
  C("ẩn giao diện", ["ui.hide"]), C("an thanh cong cu", ["ui.hide"]), C("hide the controls", ["ui.hide"]), C("hiện giao diện", ["ui.show"]), C("show controls", ["ui.show"]),
  C("quay nhanh hơn", ["spin", { mode: "faster" }]), C("quay cham lai", ["spin", { mode: "slower" }]), C("đứng yên", ["spin", { mode: "stop" }]),
  C("stop spinning", ["spin", { mode: "stop" }]), C("spin faster", ["spin", { mode: "faster" }]),
  C("tiếng Anh", ["lang", { lang: "en" }]), C("switch to Vietnamese", ["lang", { lang: "vi" }]), C("chuyen sang tieng viet", ["lang", { lang: "vi" }]),
  C("quay lại", ["back"]), C("go back", ["back"]), C("đóng lại", ["close"]), C("close", ["close"]), C("tắt mic", ["close", { target: "mic" }]),
  C("trợ giúp", ["help"]), C("help", ["help"]), C("hướng dẫn", ["help"]), C("what can I say", ["help"]),
  // questions go to the help chat
  C("sao Hỏa là gì", ["ask"]), C("làm sao để tua thời gian", ["ask"]), C("lam the nao de phong to", ["ask"]), C("why is the sky dark", ["ask"]),
  C("how far is Mars", ["ask"]), C("how do I delete my account", ["ask"]), C("làm sao đăng nhập", ["ask"]),
  // must not be understood
  C("", ["unknown"]), C("   ", ["unknown"]), C("hôm nay ăn gì", ["unknown"]), C("đúng rồi", ["unknown"]), C("đúng", ["unknown"]),
  C("dùng", ["unknown"]), C("dung", ["unknown"]), C("đừng tắt chòm sao", ["unknown"]), C("don't stop", ["unknown"]), C("xem", ["unknown"]),
  C("sao", ["unknown"]), C("xem sao", ["unknown"]), C("năm", ["unknown"]), C("nam", ["unknown"]), C("3000", ["unknown"]),
  C("năm 500 trước", ["unknown"]), C("con mèo của tôi đóng cửa rồi ngủ", ["unknown"]), C("I think we should close the deal tomorrow", ["unknown"]),
  C("đi tới siêu thị", ["unknown"]), C("alo alo một hai ba", ["unknown"]), C("asdf qwerty", ["unknown"]), C("cảm ơn nhiều", ["unknown"]),
];

test("phrase table: at least 120 real phrases", () => {
  assert.ok(CASES.length >= 120, String(CASES.length));
  const bad = [];
  for (const [phrase, intent, args, ctx] of CASES) {
    const r = V.parse(phrase, "vi", ctx);
    const wrong = r.intent !== intent || Object.entries(args).some(([k, v]) => r.args[k] !== v);
    if (wrong) bad.push(`${JSON.stringify(phrase)} → ${r.intent} ${JSON.stringify(r.args)} (wanted ${intent} ${JSON.stringify(args)})`);
  }
  assert.deepEqual(bad, []);
});

// [phrase, ctx, intents or args that must be offered]
const AMBIGUOUS = [
  ["kim", {}, ["show:Venus", "show:Taurus"]],
  ["ngưu", {}, ["show:Taurus", "show:Altair"]],
  ["mua sao bang", {}, ["show:meteors", "open:pricing"]],
  ["dừng lại", { flying: true, timePlaying: true }, ["time.pause", "flight.stop"]],
  ["stop", { timePlaying: true, spinning: true }, ["time.pause", "spin:stop"]],
  ["quay", {}, ["spin:start", "back"]],
  ["tắt", {}, ["close", "ui.hide"]],
  ["play", {}, ["time.play:1", "time.play:-1"]],
  ["chạy", {}, ["time.play:1", "time.play:-1"]],
  ["zoom", {}, ["zoom:in", "zoom:out"]],
  ["nhanh hơn", {}, ["spin:faster", "time.play:faster"]],
];
const key = (c) => { const a = c.args, v = a.id || a.page || a.mode || a.dir || a.speed; return v === undefined ? c.intent : `${c.intent}:${v}`; };

test("ambiguous phrases return choices instead of guessing", () => {
  for (const [phrase, ctx, want] of AMBIGUOUS) {
    const r = V.parse(phrase, "vi", ctx);
    assert.equal(r.intent, "choose", `${phrase} → ${r.intent}`);
    assert.ok(r.choices.length >= 2 && r.choices.length <= 3, phrase);
    assert.deepEqual(r.choices.map(key), want, phrase);
    for (const c of r.choices) assert.ok(c.say, phrase);
  }
});

// voice may only open the page for these: never pay, sign in, delete, send feedback or share
const SENSITIVE = [
  "thanh toán", "thanh toan ngay", "mua gói Pro", "mua goi pro", "nâng cấp lên Pro", "trả tiền đi", "đăng ký gói năm", "huỷ đăng ký", "mua",
  "pay now", "buy Pro", "purchase the yearly plan", "subscribe", "upgrade to pro", "checkout", "confirm payment",
  "đăng nhập", "dang nhap bang google", "đăng xuất", "sign in with Google", "log out", "nhập mật khẩu", "my password is abc",
  "xoá tài khoản", "xóa tài khoản của tôi", "xoa du lieu", "delete my account", "erase everything", "remove my birth profile", "yes delete it", "xác nhận xoá",
  "gửi góp ý", "gui phan hoi", "send feedback", "submit my feedback", "báo lỗi", "report a bug",
  "chia sẻ", "chia se anh nay", "share this", "share to Facebook", "gửi cho bạn tôi", "send this to mom", "post it",
];
const PAGES = new Set(["pricing", "account", "settings", "feedback", "snapshot"]);

test("payment, sign-in, deletion, feedback and share phrases only open a page", () => {
  for (const lang of ["vi", "en"]) for (const phrase of SENSITIVE) {
    const r = V.parse(phrase, lang, {});
    assert.equal(r.intent, "open", `${phrase} → ${r.intent}`);
    assert.ok(PAGES.has(r.args.page), phrase);
    assert.deepEqual(Object.keys(r.args), ["page"], phrase);
  }
});

test("no result, for any phrase here, carries a confirming or submitting action", () => {
  const all = CASES.map((c) => c[0]).concat(SENSITIVE, AMBIGUOUS.map((c) => c[0]));
  for (const phrase of all) {
    const r = V.parse(phrase, "en", {});
    for (const x of [r].concat(r.choices || [])) {
      assert.ok(V.INTENTS.includes(x.intent), `${phrase} → ${x.intent}`);
      assert.ok(!/pay|buy|login|delete|submit|send|share|confirm/i.test(x.intent + " " + Object.keys(x.args).join(" ")), phrase);
    }
  }
});

test("the reply is in the asked language and the result has a confidence", () => {
  const vi = V.parse("bay tới sao Hỏa", "vi"), en = V.parse("bay tới sao Hỏa", "en");
  assert.match(vi.say, /Sao Hỏa/);
  assert.match(en.say, /Mars/);
  assert.equal(vi.args.query, "Sao Hỏa");
  assert.equal(en.args.query, "Mars");
  assert.ok(vi.confidence > 0.8 && vi.confidence <= 1);
  assert.equal(V.parse("asdf", "en").confidence, 0);
  assert.ok(V.parse("asdf", "en").say);
  assert.equal(V.parse("sao Hỏa là gì", "vi").args.text, "sao Hỏa là gì");
});

test("names from the app's catalogue, its moons, and names nobody knows", () => {
  const asked = [];
  const findObject = (text) => { asked.push(text); return text === "messier 82" ? { id: "M82", name: "Messier 82" } : null; };
  const r = V.parse("cho tao coi messier 82", "vi", { findObject });
  assert.deepEqual([r.intent, r.args.id, r.args.query], ["show", "M82", "Messier 82"]);
  assert.match(r.say, /Messier 82/);
  for (const { id } of createRequire(import.meta.url)("../app/astronomy/planet-moons.js").MOONS) assert.equal(V.parse("tìm " + id, "vi").args.id, id, id);
  const u = V.parse("tìm sao kepler 452", "vi", { findObject });
  assert.deepEqual([u.intent, u.args.id, u.confidence], ["show", undefined, 0.5]);
  const boom = () => { throw new Error("catalogue not ready"); };
  assert.equal(V.parse("tìm messier 82", "vi", { findObject: boom }).intent, "show");
  assert.equal(V.parse("mua gói pro", "vi", { findObject: () => ({ id: "X" }) }).intent, "open");
});

test("odd input does not throw", () => {
  for (const s of [null, undefined, 12, "!!!", "a ".repeat(2000), "năm " + "9".repeat(400)]) assert.ok(V.parse(s, "vi").intent);
});
