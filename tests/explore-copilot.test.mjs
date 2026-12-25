import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), m = { exports: {} }; new Function("module", "window", text("assets/explore/copilot.js"))(m, undefined); const { Brain, Line, hazard, MORE, metres } = m.exports;
const base = { t: 0, up: 3000, vs: 0, speed: 500, auto: false, ttc: Infinity, crash: 0, hull: 100, wx: null, el: 20, heat: 0.2, places: [] }, run = (b, list) => list.flatMap((o) => b.step(Object.assign({}, base, o)));
test("SKY-175: the ship calls heights on the way down, once each, and stays quiet in level flight", () => {
  const b = new Brain(); b.last.status = 0; const said = []; for (let i = 0; i <= 120; i++) said.push(...b.step(Object.assign({}, base, { t: i * 0.25, up: 3000 - i * 24, vs: -96 }))); assert.deepEqual(said.map((x) => x.en), ["Altitude 2000 metres.", "Altitude 1000 metres.", "Altitude 500 metres.", "Altitude 200 metres."]);
  const c = new Brain(); c.last.status = 0; assert.equal(run(c, Array.from({ length: 200 }, (_, i) => ({ t: i * 0.25 }))).length, 0); assert.match(run(c, [{ t: 80 }])[0].vi, /^Độ cao 3000 mét\. Tốc độ 1800 ki-lô-mét giờ\.$/); assert.equal(metres(12400, true), "12 ki-lô-mét");
});
test("SKY-175: ground ahead brings a caution, then PULL UP, and never while the autopilot flies", () => {
  const wall = { head: 0, turn: 0, speed: 300, alt: 500, vs: 0, ground: (x, y) => (y > 1500 ? 2000 : 0) }; const s = hazard(wall); assert.ok(s > 4.4 && s < 6, "seconds " + s); assert.equal(hazard(Object.assign({}, wall, { ground: () => 0 })), Infinity); assert.ok(hazard(Object.assign({}, wall, { vs: -200, ground: () => 0 })) <= 3);
  const b = new Brain(); assert.equal(run(b, [{ t: 1, ttc: 6 }])[0].key, "ahead"); const p = run(b, [{ t: 2, ttc: 2 }])[0]; assert.equal(p.pri, 3); assert.match(p.vi, /Kéo lên/); { const q = new Brain(); q.last.status = 0; assert.equal(run(q, [{ t: 1, ttc: 2, auto: true }]).length, 0); } assert.equal(run(b, [{ t: 9, crash: 0.6, hull: 96 }])[0].key, "crash");
});
test("SKY-175: a place is announced once on the way and once below, with its distance", () => {
  const b = new Brain(), P = (km) => [{ id: "x", n: { vi: "Hố Gale", en: "Gale crater" }, km, off: 0.1 }]; b.last.status = 0; const all = []; for (let i = 0; i < 80; i++) all.push(...b.step(Object.assign({}, base, { t: i, places: P(Math.max(2, 40 - i * 0.5)) }))); const k = all.filter((x) => x.key !== "status"); assert.deepEqual(k.map((x) => x.key), ["near", "over"]); assert.match(k[0].vi, /^Sắp tới Hố Gale, còn \d+ ki-lô-mét\.$/); assert.equal(b.next.id, "x");
});
test("SKY-175: danger cuts in, other words wait their turn, stale words are dropped", () => {
  const said = [], l = new Line((m) => said.push(m.key)), w = (key, pri) => ({ key, pri, vi: "một hai ba bốn năm", en: "one two three four five" }); l.say(w("a", 1), 0); l.say(w("b", 1), 0.5); assert.deepEqual(said, ["a"]); l.say(w("c", 3), 1); assert.deepEqual(said, ["a", "c"]); l.step(5); assert.deepEqual(said, ["a", "c"]); l.say(w("d", 1), 5); l.say(w("e", 1), 5.2); l.done(6); l.step(6.4); assert.deepEqual(said, ["a", "c", "d", "e"]);
});
test("SKY-175: the voice exists on Android too, places are on the globe, and the page loads the parts in order", () => {
  for (const l of Object.values(MORE)) for (const [la, lo, n] of l) { assert.ok(Math.abs(la) <= 90 && Math.abs(lo) <= 180 && n.vi && n.en); }
  const html = text("explore.html"), java = "mobile/android/app/src/main/java/app/skywardx/mobile/"; assert.ok(html.indexOf("story-player.js") > 0 && html.indexOf("story-player.js") < html.indexOf("explore/copilot.js") && html.indexOf("explore/copilot.js") < html.indexOf("explore/explore.js")); assert.match(text(java + "MainActivity.java"), /registerPlugin\(SkywardVoicePlugin\.class\)/); assert.match(text(java + "SkywardVoicePlugin.java"), /name = "SkywardVoice"/); assert.match(text("mobile/android/app/src/main/AndroidManifest.xml"), /TTS_SERVICE/);
});
