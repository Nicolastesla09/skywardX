// SKY-053: 💬 Hỏi đáp — the offline help chat answers what people actually type (with or without accents,
// small typos, English), points at real features with working buttons, and says "in development" for the rest.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const H = require("../app/ui/help-chat.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const voice = readFileSync(new URL("../app/ui/voice-control.js", import.meta.url), "utf8");

const CASES = [
  ["làm sao xem sao hỏa", "search"],
  ["xem hố đen", "blackhole"],
  ["tôi lỡ mất mưa sao băng rồi", "replay"],
  ["xem lại nhật thực hôm trước", "replay"],
  ["I missed the meteor shower", "replay"],
  ["how do I find a galaxy", "deepsky"],
  ["xem tinh vân", "deepsky"],
  ["how do I see black holes", "blackhole"],
  ["sao mai là sao gì", "search"],
  ["tiểu hành tinh", "belt"],
  ["thiên thạch rơi", "meteor"],
  ["mặt trời mọc lúc mấy giờ", "tonight"],
  ["hoàng hôn", "tonight"],
  ["pha mặt trăng", "tonight"],
  ["nữ 1990 năm nay sao gì", "mystar"],
  ["sao Hỏa ở đâu", "search"],
  ["tim vega", "search"],
  ["where is Jupiter", "search"],
  ["app này dùng để làm gì", "what"],
  ["tôi mới dùng, không biết bắt đầu từ đâu", "start"],
  ["tua thời gian về quá khứ", "time"],
  ["muốn xem bầu trời năm 1990", "time"],
  ["làm sao cho vũ trụ chạy nhanh hơn", "motion"],
  ["nhập ngày sinh của tôi để xem bầu trời lúc đó", "custom"],
  ["sao chiếu mệnh năm nay của tôi là gì", "mystar"],
  ["sao chieu menh", "mystar"],
  ["la hầu là gì", "mystar"],
  ["xem lá số tử vi", "tuvi"],
  ["không thấy tab tử vi đâu", "eastern"],
  ["tối nay xem được hành tinh nào", "tonight"],
  ["khi nào có nhật thực", "events"],
  ["mưa sao băng", "meteor"],
  ["hố đen là gì", "blackhole"],
  ["lỗ đen", "blackhole"],
  ["thuyết tương đối", "relativity"],
  ["bay tới sao hỏa", "cockpit"],
  ["xem bề mặt sao hỏa", "surface"],
  ["trục trái đất", "axes"],
  ["bản đồ vũ trụ", "system"],
  ["gói pro bao nhiêu tiền", "pro"],
  ["thanh toan bang chuyen khoan", "pay"],
  ["đăng nhập google", "account"],
  ["máy nóng quá", "slow"],
  ["app bị lag", "slow"],
  ["la bàn bị lệch", "arfix"],
  ["đổi sang tiếng anh", "lang"],
  ["chiếu lên trần nhà", "ceiling"],
  ["vòng đời ngôi sao", "starlife"],
  ["sao betelgeuse khi nao no", "starlife"],
  ["dữ liệu của tôi có bị gửi đi không", "privacy"],
  ["thông báo", "news"],
  ["chào", "hello"],
  ["cảm ơn nhé", "thanks"],
  ["nghich hanh la gi", "retro"],
  ["how much is pro", "pro"],
  ["black hole", "blackhole"],
  ["tắt nhãn", "layers"],
  ["thiên hà andromeda ở đâu", "search"],
  ["xoay dien thoai de nhin", "gyro"],
  ["phòng vật lý", "lab"],
  ["ra lệnh bằng giọng nói", "voice"],
  ["voice control", "voice"],
  ["làm sao cho hành tinh quay chậm lại", "spin"],
  ["ẩn giao diện", "fullscreen"],
  ["gửi link cho bạn", "link"],
];

test("the questions people type land on the right feature", () => {
  const bad = [];
  for (const [q, id] of CASES) {
    const r = H.answer(q, "vi");
    if (r.id !== id) bad.push(`${q} → ${r.id} (want ${id})`);
  }
  assert.deepEqual(bad, []);
});

test("small typos and missing accents still match", () => {
  assert.equal(H.answer("sao chiue menh", "vi").id, "mystar");
  assert.equal(H.answer("thuyet tuong doii", "vi").id, "relativity");
  assert.equal(H.answer("Lá Số Tử Vi", "vi").id, H.answer("la so tu vi", "vi").id);
});

test("things the app does not have: 'not yet, in development' (never a made-up answer)", () => {
  for (const q of ["xem trái đất 200 triệu năm trước lúc lục địa trôi", "có bản cho iphone không", "điều khiển kính thiên văn được không", "có widget màn hình chính không", "có gói trọn đời không", "dự báo thời tiết mây che", "có thể nhắn tin với bạn bè trong app không", "app có cho đặt pizza không", "sao chổi halley khi nào quay lại"]) {
    const r = H.answer(q, "vi");
    assert.equal(r.kind, "dev", q + " → " + r.id);
    assert.match(r.text, /chưa có .* đang trong quá trình phát triển/);
  }
  assert.match(H.answer("is there an iOS version", "en").text, /in development/);
});

test("nonsense gets an honest 'didn't get that' with topic chips", () => {
  const r = H.answer("asdkjh", "vi");
  assert.equal(r.kind, "unknown");
  assert.ok(r.suggest.length >= 3);
  assert.equal(H.answer("", "vi").kind, "empty");
});

test("search terms are pulled from the question", () => {
  assert.equal(H.searchTerm("tìm Vega"), "Vega");
  assert.equal(H.searchTerm("sao Hỏa ở đâu?"), "sao Hỏa");
  assert.equal(H.searchTerm("where is the Andromeda galaxy"), "Andromeda galaxy");
  assert.equal(H.searchTerm("sao chiếu mệnh của tôi ở đâu"), "");
  const r = H.answer("tìm HD 209458", "vi");
  assert.deepEqual(r.actions, [{ label: "🔍 Tìm “HD 209458”", act: "search:HD 209458" }]);
  assert.deepEqual(H.answer("sao mai là sao gì", "vi").actions.map((x) => x.act), ["search:sao mai"]);
});

test("every answer has text in both languages and every button points at something that exists", () => {
  const TABS = ["sky", "via", "tuvi", "profile", "news", "settings"];
  for (const e of H.KB) {
    assert.ok(e.a.vi.length > 10 && e.a.en.length > 10, e.id);
    assert.doesNotMatch(e.a.vi, /lỗ đen/, "UI says hố đen");
    for (const x of e.act || []) {
      assert.ok(x.vi && x.en, e.id);
      const [kind, arg] = x.act.split(/:(.*)/s);
      if (kind === "click") assert.ok(html.includes(`id="${arg}"`) || voice.includes(`"${arg}"`), `${e.id}: no #${arg}`);   // the microphones are made by voice-control.js
      else if (kind === "tab") assert.ok(TABS.includes(arg), e.id);
      else if (kind === "lab") assert.ok(html.includes(`id="pl-tab-${arg}"`), e.id);
      else if (kind === "mode") assert.ok(["eastern", "astro", "ceiling"].includes(arg), e.id);
      else assert.ok(["search", "sys", "sysTime", "sysCustom", "pricing", "mystar", "life", "guide"].includes(kind), e.id + " " + x.act);
    }
  }
  // the KB is big enough to cover the app
  assert.ok(H.KB.length >= 60, "topics: " + H.KB.length);
});

test("byId answers a topic chip directly, welcome text is bilingual", () => {
  const r = H.byId("mystar", "vi");
  assert.equal(r.id, "mystar"); assert.equal(r.kind, "answer");
  assert.ok(r.actions.some((a) => a.act === "mystar"));
  assert.equal(H.byId("nope", "vi").kind, "unknown");
  assert.match(H.welcome("vi"), /Hỏi/); assert.match(H.welcome("en"), /Ask/);
  for (const id of H.QUICK) assert.notEqual(H.topicLabel(id, "vi"), id);
});

test("SKY-056: planetary moons have their own answer, apart from artificial satellites", () => {
  assert.equal(H.answer("vệ tinh sao mộc đâu", "vi").id, "moons");
  assert.equal(H.answer("moons of Saturn", "en").id, "moons");
  assert.equal(H.answer("trục tuế sai là gì", "vi").id, "axes");
  assert.notEqual(H.answer("vệ tinh ISS", "vi").id, "moons");
});

test("SKY-057: the axes across the millennia have their own answer", () => {
  assert.equal(H.answer("ngàn năm sau sao bắc cực có đổi không", "vi").id, "ltp");
  assert.equal(H.answer("does the pole star change over thousands of years", "en").id, "ltp");
  assert.equal(H.answer("trục tuế sai là gì", "vi").id, "axes");
});
