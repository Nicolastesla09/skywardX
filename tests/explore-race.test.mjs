import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), w = {}; new Function("window", text("assets/explore/race.js"))(w); const { knock, Feel } = w.ExploreRace;

test("SKY-171: a knock is harder the straighter and faster it is, always leaves the ship moving and throws it back up", () => {
  const graze = knock(30, 900), dive = knock(500, 600), wall = knock(2000, 300); assert.ok(graze.k < 0.3 && dive.k > 0.6 && wall.k >= dive.k, JSON.stringify([graze, dive, wall]));
  for (let into = 0; into < 4000; into += 130) for (const v of [0, 40, 300, 2000, 12000]) { const q = knock(into, v); assert.ok(q.k >= 0 && q.k <= 1 && q.keep >= 0.2 && q.keep < 1 && q.up > 0 && q.up <= 260, into + " " + v + JSON.stringify(q)); }
  assert.ok(graze.keep > dive.keep && dive.keep >= wall.keep);
});
test("SKY-171: the picture shakes after a hit, calms down within two seconds, and never shakes for a person who asked for little motion", () => {
  const run = (calm) => { const f = new Feel(); f.hit(1); let top = 0, end = 0; for (let i = 0; i < 150; i++) { f.step(1 / 60, { boost: 0, low: 0, wind: 0, scrape: 0, brake: 0, gun: 0 }, calm); const a = Math.abs(f.x) + Math.abs(f.y) + Math.abs(f.z); if (i < 20) top = Math.max(top, a); if (i > 125) end = Math.max(end, a); } return [top, end]; };
  const [top, end] = run(false); assert.ok(top > 0.03 && top < 0.3 && end < 0.002, top + " " + end); assert.deepEqual(run(true), [0, 0]);
});
test("SKY-171: the phone page has the racing controls, and the Android app turns the screen itself", () => {
  const html = text("explore.html"), js = text("assets/explore/explore.js"), java = "mobile/android/app/src/main/java/app/skywardx/mobile/";
  for (const id of ["p-boost", "p-brake", "p-fire", "p-hop", "stick", "dial", "mini", "start", "menu"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.ok(html.indexOf("explore/post.js") > 0 && html.indexOf("explore/post.js") < html.indexOf("explore/explore.js")); assert.ok(html.indexOf("explore/race.js") < html.indexOf("explore/explore.js")); assert.match(js, /Race\.Screen\.wide\(\)/); assert.match(js, /Race\.Screen\.free\(\)/);
  assert.match(text(java + "MainActivity.java"), /registerPlugin\(SkywardScreenPlugin\.class\)/); assert.match(text(java + "SkywardScreenPlugin.java"), /name = "SkywardScreen"/);
});
