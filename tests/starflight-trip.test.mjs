// SKY-244. This trip as plain numbers, and the drawing's honesty: the road to scale, a magnified end where the ship
// cannot be told from the end, never "100%" before arrival, and no words outside the picture.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { places, settle } = await import("../assets/starflight/places.mjs");
const { Flight, KM_PER_LY } = await import("../assets/starflight/navigation.mjs");
const { tripState, drawTrip, drawIdle, drawSpeed, drawGoal, whereText, percent, magnify, roundSpan } = await import("../assets/starflight/trip.mjs");
const { fleet } = await import("../assets/starflight/mission.mjs");

const Astronomy = require("../assets/vendor/astronomy.browser.min.js");
const map = require("../assets/cosmic-map.js");
const win = {};
for (const file of ["near-stars", "galaxies"])
  new Function("window", readFileSync(new URL("../assets/catalog/" + file + ".js", import.meta.url), "utf8"))(win);
const T0 = Date.parse("2027-01-15T00:00:00Z");
const list = places({ stars: win.SkyNearStarsHYG, clouds: require("../assets/nebula/list.js").LIST, map,
  galaxies: win.SkyGalaxyData, astronomy: Astronomy, date: T0 });
const by = id => list.find(p => p.id === id);
const world = () => { settle(list, T0); const ship = new Flight(list); ship.craft = fleet[2]; return ship; };
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || "value"}: ${a} is not ${b} +- ${tol}`);

test("no course, no trip; the ship still says where it is", () => {
  const ship = world();
  assert.equal(tripState(ship), null);
  assert.match(whereText(ship, "vi"), /^Bạn ở đây, cách Trái Đất 20,\d nghìn km$/);
  assert.match(whereText(ship, "en"), /^You are here, 20.\d thousand km from Earth$/);
});

test("under way: from where, to where, how far done and left, both clocks and when it arrives", () => {
  const ship = world(), course = ship.sail(by("Moon"), { mode: "real", now: T0 });
  const at = T0 + course.seconds * 300;   // three tenths of the time
  ship.step(.1, {}, at);
  const s = tripState(ship, at);
  assert.equal(s.from.id, "earth");
  assert.equal(s.to.id, "Moon");
  close(s.x + s.left, s.length, s.length * 1e-9);
  close(s.share, s.x / s.length, 1e-12);
  close(s.timeShare, .3, 1e-9);
  assert.ok(s.share < .3, "accelerating, a third of the time is less than a third of the road");
  assert.equal(s.phase, "rise");
  close(s.arrive, T0 + course.seconds * 1000, 1);
  assert.equal(s.turn.done, false);
  close(s.turn.in, course.seconds * .2, .01);
  assert.equal(s.curve[0][0], 0);
  assert.equal(s.curve.at(-1)[0], 1);
  assert.ok(Math.abs(Math.max(...s.curve.map(p => p[1])) - s.top) < s.top * 1e-6, "the curve peaks at the top speed");
  assert.equal(s.magnify, null);
});

test("hurried, the arrival comes earlier by what was hurried", () => {
  const ship = world(), course = ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.hasten(100, 10, T0 + 10e3); ship.step(.1, {}, T0 + 10e3);
  const s = tripState(ship, T0 + 10e3, { pace: 100 });
  close(s.arrive, T0 + (course.seconds - 990) * 1000, 10);
  assert.equal(s.pace, 100);
});

test("the first seconds of a long road are shown on a magnified end, not at a wrong place", () => {
  const ship = world(), course = ship.sail(by("M31"), { mode: "real", now: T0 });
  ship.step(.1, {}, T0 + 60e3);
  const s = tripState(ship, T0 + 60e3);
  assert.equal(s.magnify.end, "start");
  assert.ok(s.x <= s.magnify.span, "the ship is inside the magnified stretch");
  close(s.magnify.share, s.x / s.magnify.span, 1e-12);
  close(s.magnify.times, course.length / s.magnify.span, 1e-3 * s.magnify.times);
  // and near the far end too
  const far = magnify(course.length - 1e-7, 1e-7, course.length);
  assert.equal(far.end, "end");
  assert.ok(far.share <= 1);
  assert.equal(magnify(course.length / 2, course.length / 2, course.length), null);
  for (const d of [1.2 / KM_PER_LY, 7300 / KM_PER_LY, .0031, 2.4e5]) {
    const r = roundSpan(d), unit = d < .001 ? r * KM_PER_LY : r, lead = unit / 10 ** Math.floor(Math.log10(unit) + 1e-9);
    assert.ok(r >= d * (1 - 1e-9) && r <= d * 2.5 + 1 / KM_PER_LY, "round span " + r + " for " + d);
    assert.ok([1, 2, 5, 10].some(k => Math.abs(lead - k) < 1e-6), "1, 2 or 5: " + lead);
  }
});

test("the share never says 100% before arrival, nor 0% after departure", () => {
  assert.equal(percent(0, "en"), "0%");
  assert.equal(percent(1e-9, "en"), "<0.01%");
  assert.equal(percent(.999999, "en"), ">99.99%");
  assert.equal(percent(1, "en"), "100%");
  assert.equal(percent(.45, "vi"), "45%");
  assert.equal(percent(.0512, "vi"), "5,1%");
});

test("the next thing on the road counts down", () => {
  const ship = world();
  ship.sail(by("Proxima Centauri"), { mode: "real", now: T0 });
  ship.step(.1, {}, T0 + 1000);
  const s = tripState(ship, T0 + 1000);
  assert.ok(s.next.mark && s.next.in > 0, JSON.stringify(s.next));
  assert.ok(s.marks.every(m => m.share > 0 && m.share <= 1));
  assert.ok(!s.marks.some(m => /^(aboard|earth|day):/.test(m.id)), "only places on the road are drawn");
});

// A canvas that records words and where they go; a letter is .55 of the type size wide.
function paper() {
  const texts = [], images = [];
  let size = 10;
  const ctx = new Proxy({ texts, images,
    measureText: t => ({ width: t.length * size * .55 }),
    fillText: (t, x, y) => texts.push({ t, x, y, size, w: t.length * size * .55 }),
    drawImage: (...a) => images.push(a),
  }, {
    get: (o, k) => k in o ? o[k] : () => {},
    set: (o, k, v) => { if (k === "font") size = parseFloat(String(v).split(" ")[1]); o[k] = v; return true; }
  });
  return ctx;
}
const inside = (ctx, w, h, least, what) => {
  assert.ok(ctx.texts.length, what);
  for (const t of ctx.texts) {
    assert.ok(t.x >= -.5 && t.x + t.w <= w + .5 && t.y > 0 && t.y <= h + 1, what + ": outside " + JSON.stringify(t));
    assert.ok(t.size >= least, what + ": small type " + JSON.stringify(t));
  }
};

test("every word of the drawing is inside it and readable, at phone, PC and screen sizes, both languages", () => {
  const cases = [["Moon", 30], ["Moon", 7000], ["M31", 60], ["Saturn", 1e6]];
  for (const [id, seconds] of cases) {
    const ship = world(), course = ship.sail(by(id), { mode: "real", now: T0 });
    ship.step(.1, {}, T0 + Math.min(seconds, course.seconds - 1) * 1000);
    const state = tripState(ship, T0 + seconds * 1000, { pace: seconds === 30 ? 100 : 1 });
    for (const [w, h, dense] of [[360, 300, false], [600, 420, false], [358, 230, false], [300, 190, true], [640, 360, true], [190, 120, true], [120, 90, true]])
      for (const lang of ["vi", "en"]) {
        const ctx = paper();
        drawTrip(ctx, w, h, state, { lang, dense });
        inside(ctx, w, h, 12, `${id} ${w}x${h} ${lang}`);
        const said = ctx.texts.map(t => t.t).join(" | ");
        if (state.magnify) assert.match(said, /phóng to|magnified|sát |at the start|at the end/, "says it is magnified: " + said);
        for (const t of ctx.texts) assert.ok(!/^[A-ZÀ-Ỹ ]{6,}$/.test(t.t), "no capital labels: " + t.t);
      }
  }
});

test("the two side screens keep their words inside", () => {
  const ship = world();
  for (const [w, h] of [[220, 240], [300, 200], [512, 512], [190, 120], [110, 90]]) for (const lang of ["vi", "en"]) {
    const left = paper();
    drawSpeed(left, w, h, { beta: .999999, clocks: { ship: 3.2e7, earth: 8.1e9 }, pace: 1e6 }, { lang });
    inside(left, w, h, 12, "speed " + w + "x" + h);
    const right = paper();
    drawGoal(right, w, h, { to: by("Moon"), distance: ship.position.distanceTo(by("Moon").pos), attitude: "Mũi tàu hướng tới đích" }, { lang });
    inside(right, w, h, 12, "goal " + w + "x" + h);
    const idle = paper();
    drawIdle(idle, w, h, { where: whereText(ship, lang), to: by("Moon"), distance: .1 }, { lang });
    inside(idle, w, h, 12, "idle " + w + "x" + h);
  }
});

const { lightOf, attitude, paintScreens } = await import("../assets/starflight/screens.mjs");

test("the light in the cockpit comes from where the Sun and the nearest world truly are", () => {
  const ship = world(), sun = by("Sun");
  const light = lightOf(ship);
  const back = light.sun.clone().applyQuaternion(ship.orientation);
  close(back.angleTo(sun.pos.clone().sub(ship.position)), 0, 1e-6, "Sun direction");
  assert.ok(light.sunK > .9 && light.sunK < 1.1, "at 1 au: " + light.sunK);
  assert.ok(light.planet.k > .02, "the Earth lights the deck: " + light.planet.k);
  close(light.planet.dir.clone().applyQuaternion(ship.orientation).angleTo(by("earth").pos.clone().sub(ship.position)), 0, 1e-6, "Earth direction");
  // behind the Earth the Sun is hidden
  ship.anchor = by("earth"); ship.local.copy(sun.pos).sub(by("earth").pos).normalize().multiplyScalar(-3 * by("earth").unit); ship.sync();
  assert.equal(lightOf(ship).sunK, 0);
  // far out it is only a star
  ship.anchor = by("Proxima Centauri"); ship.local.set(0, 0, by("Proxima Centauri").unit * 5); ship.sync();
  assert.ok(lightOf(ship).sunK < .01);
  assert.equal(lightOf(ship).planet.k, 0);
});

test("the three screens are painted under way and at rest, and marked to be shown", () => {
  const ship = world(), dirty = [];
  const screen = name => ({ ctx: Object.assign(paper(), {}), width: 200, height: 130, scale: 2, dirty: () => dirty.push(name) });
  const screens = { left: screen("left"), centre: screen("centre"), right: screen("right") };
  paintScreens(screens, ship, T0, { target: by("Moon"), rate: "0 km mỗi giây", lang: "vi" });
  assert.deepEqual(dirty.sort(), ["centre", "left", "right"]);
  assert.match(screens.centre.ctx.texts.map(t => t.t).join(" "), /Bạn ở đây/);
  ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.step(.1, {}, T0 + 100e3);
  for (const s of Object.values(screens)) s.ctx.texts.length = 0;
  paintScreens(screens, ship, T0 + 100e3, { target: by("Moon"), lang: "en" });
  assert.match(screens.centre.ctx.texts.map(t => t.t).join(" "), /To go/);
  assert.match(screens.left.ctx.texts.map(t => t.t).join(" "), /00:01:40/);
  assert.match(screens.right.ctx.texts.map(t => t.t).join(" "), /Moon/);
  assert.equal(attitude(ship, by("Moon"), "en").length > 0, true);
});

test("the compact route magnifies the departure and names the actual origin", () => {
  const ship = world();
  ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.step(.1, {}, T0 + 30000);
  const s = tripState(ship, T0 + 30000);
  for (const [lang, phrase] of [["vi", "Vừa rời Trái Đất"], ["en", "Just left Earth"]]) {
    const ctx = paper(), moves = [];
    ctx.moveTo = (x, y) => moves.push([x, y]);
    drawTrip(ctx, 190, 120, s, { lang, dense: true });
    assert.ok(ctx.texts.some(t => t.t === phrase), JSON.stringify(ctx.texts));
    const start = 11, end = 177;
    assert.ok(moves.some(([x]) => Math.abs(x - (start + (end - start) * s.magnify.share)) < .01));
    inside(ctx, 190, 120, 12, "departure");
  }
});

test("compact speed leaves space for both clocks and keeps the speed unit", () => {
  for (const lang of ["vi", "en"]) {
    const ctx = paper();
    drawSpeed(ctx, 105, 90, { beta: .000001, clocks: { ship: 30, earth: 31 } }, { lang });
    const said = ctx.texts.map(t => t.t).join(" ");
    assert.match(said, /km\/s/);
    assert.match(said, /00:00:30/);
    assert.match(said, /00:00:31/);
    inside(ctx, 105, 90, 12, "compact clocks");
  }
});

test("SKY-244: both deck displays use orbital height, even while the saved ship is moored", () => {
  const ship = world(), target = by("Moon");
  for (const height of [130, 230]) {
    const screen = () => ({ ctx: paper(), width: 200, height, dirty() {} });
    const screens = { centre: screen(), right: screen() };
    const lowOrbitFacts = { place: "Miệng hố Tycho", height: "100 km" };
    paintScreens(screens, ship, T0, { target, lowOrbitFacts, lang: "vi" });
    for (const s of Object.values(screens)) {
      const text = s.ctx.texts.map(t => t.t).join(" ");
      assert.match(text, /100 km/);
      assert.doesNotMatch(text, /Trái Đất|Mũi tàu|Đang ngắm/);
    }
    assert.match(screens.centre.ctx.texts.map(t => t.t).join(" "), /Tycho/);
  }
});
