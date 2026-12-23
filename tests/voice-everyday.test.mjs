// SKY-134: the way people really talk. This table was written before the parser was changed for it.
// Do not make a failing row pass by adding its whole sentence to a list in the parser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const V = createRequire(import.meta.url)("../app/core/voice-commands.js");

// stands in for the app's catalogue: exact names only
const CATALOG = { titan: "Titan", betelgeuse: "Betelgeuse", m82: "M82", "m 82": "M82", "tinh vân con cua": "M1", "crab nebula": "M1", enceladus: "Enceladus", rigel: "Rigel", proxima: "Proxima", "sao chổi halley": "Halley", voyager: "Voyager1" };
const findObject = (text) => { const k = String(text).toLowerCase(); return CATALOG[k] ? { id: CATALOG[k], name: k } : null; };

const see = (id) => ["show", { id, fly: false }];
const fly = (id) => ["show", { id, fly: true }];
const unk = ["unknown", {}];
const open = (page) => ["open", { page }];
const R = (phrase, [intent, args], ctx) => [phrase, intent, args, ctx];
export const EVERYDAY = [
  // looking
  R("cho tao coi sao thổ", see("Saturn")), R("mở sao mộc lên coi", see("Jupiter")), R("cho mình ngắm mặt trăng cái", see("Moon")),
  R("tao muốn coi sao kim", see("Venus")), R("anh muốn xem sao hỏa", see("Mars")), R("em ơi mở giùm anh sao thủy với", see("Mercury")),
  R("xem thử cái sao thiên vương coi", see("Uranus")), R("bạn cho tôi nhìn sao hải vương được không", see("Neptune")),
  R("kiếm giùm tui chòm bọ cạp", see("Scorpius")), R("tìm hộ mình sao bắc đẩu", see("UrsaMajor")), R("cho em xem trái đất nha", see("Earth")),
  R("mo sao tho len coi", see("Saturn")), R("cho tao coi mat troi", see("Sun")), R("coi thử titan đi", see("Titan")),
  R("mở betelgeuse cho tao", see("Betelgeuse")), R("tìm m82 giùm", see("M82")), R("cho xem tinh vân con cua", see("M1")),
  R("xem enceladus", see("Enceladus")), R("cho tao coi europa", see("Europa")), R("tìm phobos", see("Phobos")),
  R("i want to see saturn", see("Saturn")), R("can you show me the rings of saturn", see("Saturn")), R("let me look at betelgeuse", see("Betelgeuse")),
  R("pull up jupiter for me", see("Jupiter")), R("could you please find triton", see("Triton")), R("i wanna see the moon", see("Moon")),
  R("sao thổ đâu rồi ta", see("Saturn")), R("mặt trăng nằm ở đâu vậy", see("Moon")), R("where can i see venus", see("Venus")),
  // going
  R("đi tới titan", fly("Titan")), R("bay qua sao mộc đi", fly("Jupiter")), R("ghé sao hỏa chơi", fly("Mars")),
  R("cho tao bay tới mặt trăng", fly("Moon")), R("đưa mình đến sao thổ", fly("Saturn")), R("chở tao ra sao diêm vương", fly("Pluto")),
  R("di toi sao kim di", fly("Venus")), R("take me over to europa", fly("Europa")), R("let's fly to enceladus", fly("Enceladus")),
  R("go visit mars", fly("Mars")), R("tới ganymede luôn", fly("Ganymede")),
  // recogniser mistakes
  R("bay tới sao hóa", fly("Mars")), R("xem sao hoá", see("Mars")), R("mở sao thỗ", see("Saturn")), R("cho coi sao mọc", see("Jupiter")),
  R("show me satan", see("Saturn")), R("find jupyter", see("Jupiter")), R("tìm sao kin", see("Venus")),
  // unknown names with a clear verb
  R("tìm sao kepler 452", ["show", { query: "sao kepler 452" }]), R("cho tao coi ngôi sao trappist", ["show", { query: "ngôi sao trappist" }]),
  R("show me the horsehead", ["show", { query: "horsehead" }]),
  // time
  R("cho chạy lùi về quá khứ", ["time.play", { dir: -1 }]), R("cho nó chạy tới tương lai coi", ["time.play", { dir: 1 }]),
  R("tua ngược lại giùm tao", ["time.play", { dir: -1 }]), R("chạy về tương lai đi mày", ["time.play", { dir: 1 }]),
  R("quay ngược thời gian", ["time.play", { dir: -1 }]), R("cho thời gian chạy tiếp đi", ["time.play", {}], { timeDir: 1 }),
  R("phát lại từ đầu cho tao coi", ["time.play", { fromStart: true }]), R("can you rewind time please", ["time.play", { dir: -1 }]),
  R("let's go back into the past", ["time.play", { dir: -1 }]), R("dừng lại coi", ["time.pause", {}], { timePlaying: true }),
  R("thôi dừng đi mày", ["time.pause", {}], { timePlaying: true }), R("đứng yên đó", ["time.pause", {}], { timePlaying: true }),
  R("quay về lúc bây giờ đi", ["time.now", {}]), R("trở lại hiện tại giùm", ["time.now", {}]), R("take us back to today", ["time.now", {}]),
  R("cho tao coi bầu trời năm 1975", ["time.set", { calendarYear: 1975 }]), R("nhảy tới năm hai nghìn năm trăm đi", ["time.set", { calendarYear: 2500 }]),
  R("tua tới mười nghìn năm nữa coi", ["time.set", { offsetYears: 10000 }]), R("what did the sky look like 3000 years ago", ["ask", {}]),
  R("cho xem 5 tỷ năm sau", ["time.set", { epochYears: 5e9 }]),
  // screen
  R("phóng to lên tí coi", ["zoom", { dir: "in" }]), R("thu nhỏ bớt lại đi", ["zoom", { dir: "out" }]), R("zoom in một chút", ["zoom", { dir: "in" }]),
  R("nhìn qua hướng tây giùm", ["turn", { dir: "west" }]), R("quay lên trên coi", ["turn", { dir: "up" }]),
  R("tắt mấy cái tên sao đi", ["layer", { layer: "labels", on: false }]), R("cho hiện đường chòm sao lên", ["layer", { layer: "const", on: true }]),
  R("can you turn off the atmosphere", ["layer", { layer: "atmosphere", on: false }]), R("giấu thanh công cụ đi cho dễ nhìn", ["ui.hide", {}]),
  R("chuyển qua vòm trời đi", ["view", { view: "dome2d" }]), R("cho tao coi bản đồ vũ trụ", ["view", { view: "system3d" }]),
  // nonsense and unrelated talk
  R("tối qua tao đi nhậu với tụi nó", unk), R("mày ăn cơm chưa", unk), R("mở cửa giùm tao", unk), R("đi tới siêu thị mua đồ", open("pricing")),
  R("con chó nhà tao tên mực", unk), R("tắt đèn đi ngủ thôi", unk), R("xem phim không", unk), R("bay đi đâu chơi bây giờ", unk),
  R("i need to call my mom", unk), R("turn off the oven", unk), R("let's go get some food", unk), R("the meeting is at five", unk),
  R("lalala la la", unk), R("cái này đẹp quá", unk), R("đúng rồi đó", unk), R("thôi khỏi", unk),
  // only ever open the page
  R("cho tao mua gói pro đi", open("pricing")), R("thanh toán luôn giùm tao", open("pricing")), R("đăng nhập giùm mình với", open("account")),
  R("xoá hết dữ liệu của tao đi", open("account")), R("gửi góp ý này lên giùm", open("feedback")), R("chia sẻ cái này cho bạn tao coi", open("snapshot")),
  R("can you pay for the pro plan", open("pricing")), R("please sign me in", open("account")), R("delete everything for me", open("account")),
];

test("everyday phrasing", () => {
  assert.ok(EVERYDAY.length >= 80, String(EVERYDAY.length));
  const bad = [];
  for (const [phrase, intent, args, ctx] of EVERYDAY) {
    const r = V.parse(phrase, "vi", { findObject, ...ctx });
    const wrong = r.intent !== intent || Object.entries(args).some(([k, v]) => r.args[k] !== v);
    if (wrong) bad.push(`${JSON.stringify(phrase)} → ${r.intent} ${JSON.stringify(r.args)} (wanted ${intent} ${JSON.stringify(args)})`);
  }
  if (process.env.VOICE_REPORT) console.log(`PASS ${EVERYDAY.length - bad.length}/${EVERYDAY.length}`);
  assert.deepEqual(bad, []);
});
