// SKY-231: the client side of voyage sync, without a browser: clocks, merging, and the rounds against a small
// server that keeps one row by the rules of worker/src/voyage.js.
import test from "node:test";
import assert from "node:assert/strict";
import { shift, skewOf, merge, mark, has, syncer } from "../assets/starflight/sync.mjs";

const T = 1_800_000_000_000;
const note = (text, at) => ({ type: "note", at, text });
const course = (began = T, extra = {}) => ({ mode: "real", began, seconds: 1000, t: 0, target: { id: "Mars" }, passed: [], counted: { ship: 0, earth: 0 }, aboard: 0, ...extra });
const journey = (extra = {}) => ({ v: 1, id: "a", rev: 1, updated: T, craft: "c", anchor: "Earth", at: [0, 0, 0], local: [1, 2, 3], q: [0, 0, 0, 1],
  target: "Earth", course: null, visited: [], log: [], clocks: { ship: 0, earth: 0, real: 0 }, ...extra });

test("shift moves every time of day and nothing else", () => {
  const j = journey({ course: course(), log: [note("x", T)] });
  const moved = shift(j, 5000);
  assert.deepEqual([moved.updated, moved.course.began, moved.log[0].at, moved.course.seconds], [T + 5000, T + 5000, T + 5000, 1000]);
  assert.equal(j.course.began, T);
});

test("a clock off by less than five seconds counts as right, and a kept skew holds still", () => {
  assert.equal(skewOf(T + 4999, T), 0);
  assert.equal(skewOf(T + 1_200_000, T), 1_200_000);
  assert.equal(skewOf(T + 1_200_700, T, 1_200_000), 1_200_000);
  assert.equal(skewOf(T, T, 1_200_000), 0);
});

test("a journey opened for the first time gives way to a running one, both ways round", () => {
  const running = journey({ id: "b", course: course(), log: [{ type: "depart", at: T, id: "Mars" }] });
  assert.equal(merge(journey(), running, "mine").id, "b");
  assert.equal(merge(running, journey(), "theirs").id, "b");
  assert.equal(has(journey()), false);
});

test("two journeys that both hold something are not merged: the person is asked", () => {
  assert.equal(merge(journey({ log: [note("x", T)] }), journey({ id: "b", course: course() }), "mine"), "ask");
});

test("the helm decides the course; notes, visited places and the clocks of both are kept once", () => {
  const depart = { type: "depart", at: T, id: "Mars" };
  const mine = journey({ visited: ["Moon"], clocks: { ship: 5, earth: 9, real: 5 }, log: [depart, note("phone", T + 1000)] });
  const theirs = journey({ craft: "d", course: course(), visited: ["Mars", "Moon"], clocks: { ship: 7, earth: 8, real: 7 }, log: [depart, note("pc", T + 2000)] });
  const out = merge(mine, theirs, "theirs");
  assert.equal(out.craft, "d");
  assert.equal(out.course.target.id, "Mars");
  assert.deepEqual(out.visited.sort(), ["Mars", "Moon"]);
  assert.deepEqual(out.log.map(e => e.text || e.type), ["depart", "phone", "pc"]);
  assert.deepEqual(out.clocks, { ship: 7, earth: 9, real: 7 });
  assert.equal(merge(mine, theirs, "mine").course, null);
  assert.deepEqual(merge(out, theirs, "theirs").log, out.log);
});

test("the same words written twice on one device stay twice", () => {
  const both = journey({ log: [note("ok", T), note("ok", T + 1000)] });
  assert.equal(merge(both, both, "mine").log.length, 2);
});

test("marks passed and road counted on either side are not passed or counted again", () => {
  const mine = journey({ course: course(T, { passed: ["a"], counted: { ship: 100, earth: 101 } }), clocks: { ship: 100, earth: 101, real: 100 } });
  const theirs = journey({ course: course(T + 10, { passed: ["b"], counted: { ship: 80, earth: 81 } }), clocks: { ship: 80, earth: 81, real: 80 } });
  const out = merge(mine, theirs, "theirs");
  assert.deepEqual(out.course.passed.sort(), ["a", "b"]);
  assert.deepEqual(out.course.counted, { ship: 100, earth: 101 });
  assert.equal(out.clocks.ship, 100);
});

test("one passing noticed at different moments on two devices is one line, and a second voyage is another", () => {
  const trip = (start, noticed) => [{ type: "depart", at: start, id: "Mars" }, { type: "event", at: noticed, id: "orbit:Mars" }];
  const out = merge(journey({ log: trip(T, T + 1000) }), journey({ log: trip(T, T + 900_000) }), "mine");
  assert.equal(out.log.length, 2);
  const twice = merge(journey({ log: trip(T, T + 1000) }), journey({ log: [...trip(T, T + 1000), ...trip(T + 5_000_000, T + 5_001_000)] }), "mine");
  assert.equal(twice.log.length, 4);
});

test("a voyage that has arrived on one side stays arrived, whoever holds the helm", () => {
  const depart = { type: "depart", at: T, id: "Mars" };
  const done = journey({ anchor: "Mars", log: [depart, { type: "arrive", at: T + 1_000_000, id: "Mars" }] });
  const behind = journey({ course: course(), log: [depart] });
  for (const out of [merge(done, behind, "theirs"), merge(behind, done, "mine")]) {
    assert.equal(out.course, null);
    assert.equal(out.anchor, "Mars");
  }
});

test("the mark changes with decisions, not with the frames of a voyage", () => {
  const j = journey({ course: course() });
  assert.equal(mark(j), mark({ ...j, local: [9, 9, 9], updated: T + 1, clocks: { ship: 3, earth: 3, real: 3 }, course: { ...j.course, t: 40 } }));
  assert.notEqual(mark(j), mark({ ...j, course: null }));
  assert.notEqual(mark(j), mark({ ...j, log: [note("x", T)] }));
  assert.notEqual(mark(journey()), mark(journey({ anchor: "Mars" })));
});

// ---------------------------------------------------------------- rounds against a server
function server() {
  const s = { row: null, posts: 0, user: "u1", down: false };
  s.request = skew => async (path, body) => {
    if (s.down) return { ok: false, error: "network" };
    const now = T + (s.elapsed || 0);
    if (path === "session") return { ok: true, authenticated: !!s.user, user: s.user ? { id: s.user } : null, now };
    if (!s.user) return { ok: false, error: "unauthorized", status: 401, now };
    if (path === "voyage" && !body) return { ok: true, voyage: structuredClone(s.row), now };
    s.posts++;
    const ok = s.row ? body.base === s.row.rev && (body.device === s.row.helm || body.take === true) : body.base === 0;
    if (!ok) return { ok: true, accepted: false, voyage: structuredClone(s.row), now };
    s.row = { rev: (s.row?.rev || 0) + 1, helm: body.device, body: structuredClone(body.body) };
    return { ok: true, accepted: true, rev: s.row.rev, now };
  };
  return s;
}
function device(srv, name, data, { skew = 0, pick = null, send = true } = {}) {
  const kept = new Map(), d = { data, backup: null, asked: [], watching: false, state: "" };
  d.sync = syncer({
    request: srv.request(skew), device: name, now: () => T - skew,
    storage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) },
    prepare: () => structuredClone(d.data), peek: () => structuredClone(d.data), clean: structuredClone,
    apply: (next, { backup } = {}) => { if (backup) d.backup = backup; d.data = structuredClone(next); return true; },
    keep: other => { d.backup = other; },
    choose: { journeys: async () => { d.asked.push("journeys"); return pick; }, account: async () => { d.asked.push("account"); return send; } },
    onChange: (state, watching) => { d.state = state; d.watching = watching; },
  });
  return d;
}
const running = (at = T, id = "a") => journey({ id, course: course(at), log: [{ type: "depart", at, id: "Mars" }] });

test("a new phone takes the running voyage and watches; the helm stays", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running()), phone = device(srv, "phone-001", journey({ id: "new" }));
  await pc.sync.run();
  await phone.sync.run();
  assert.equal(phone.data.id, "a");
  assert.equal(phone.watching, true);
  assert.equal(srv.row.helm, "pc-000001");
  assert.equal(srv.row.body.id, "a");
  assert.equal(srv.posts, 1);
});

test("a clock 20 minutes or a year wrong shows the same place on the road", async () => {
  for (const wrong of [1_200_000, 365 * 86400_000]) {
    const srv = server();
    // this device's clock is `wrong` behind the server: it wrote its own times that much early
    const pc = device(srv, "pc-000001", running(T - wrong), { skew: wrong }), phone = device(srv, "phone-001", journey({ id: "new" }));
    await pc.sync.run();
    assert.equal(srv.row.body.course.began, T);
    await phone.sync.run();
    assert.equal(phone.data.course.began, T);
    await pc.sync.run();
    assert.equal(pc.data.course.began, T - wrong);
    assert.equal(pc.data.log.length, 1);
  }
});

test("a watcher's note reaches the helm, and neither note is lost when both write", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running()), phone = device(srv, "phone-001", journey({ id: "new" }));
  await pc.sync.run();
  await phone.sync.run();
  phone.data.log.push(note("from the phone", T + 1000));
  pc.data.log.push(note("from the pc", T + 2000));
  await Promise.all([phone.sync.run(), pc.sync.run()]);
  await phone.sync.run();
  await pc.sync.run();
  for (const j of [srv.row.body, pc.data, phone.data])
    assert.deepEqual(j.log.filter(e => e.type === "note").map(e => e.text), ["from the phone", "from the pc"]);
  assert.equal(srv.row.helm, "pc-000001");
});

test("two devices writing at once: one wins, the other merges, and it stops there", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running()), phone = device(srv, "phone-001", journey({ id: "new" }));
  await pc.sync.run();
  await phone.sync.run();
  pc.data.log.push(note("one", T + 1));
  phone.data.log.push(note("two", T + 2));
  const before = srv.posts;
  await Promise.all([pc.sync.run(), phone.sync.run()]);
  assert.ok(srv.posts - before <= 4, "posts " + (srv.posts - before));
  assert.equal(srv.row.body.log.length, 3);
});

test("taking the helm moves it, and the other device turns to watching", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running()), phone = device(srv, "phone-001", journey({ id: "new" }));
  await pc.sync.run();
  await phone.sync.run();
  pc.data.log.push(note("late", T + 5));
  await pc.sync.run();
  await phone.sync.run({ take: true });
  assert.equal(srv.row.helm, "phone-001");
  assert.equal(phone.watching, false);
  assert.equal(phone.data.log.length, 2);
  await pc.sync.run();
  assert.equal(pc.watching, true);
});

test("two running voyages: the person chooses, and the other is kept", async () => {
  for (const pick of ["theirs", "mine", null]) {
    const srv = server(), pc = device(srv, "pc-000001", running(T, "a")), phone = device(srv, "phone-001", running(T + 60_000, "b"), { pick });
    await pc.sync.run();
    await phone.sync.run();
    assert.deepEqual(phone.asked, ["journeys"]);
    assert.equal(srv.row.body.id, pick === "mine" ? "b" : "a");
    assert.equal(phone.data.id, pick === "theirs" ? "a" : "b");
    assert.equal(phone.backup?.id ?? null, pick === "theirs" ? "b" : pick === "mine" ? "a" : null);
    assert.equal(phone.watching, pick === "theirs");
  }
});

test("another account is asked about before anything is sent to it", async () => {
  for (const send of [false, true]) {
    const srv = server(), pc = device(srv, "pc-000001", running(), { send });
    await pc.sync.run();
    srv.user = "u2";
    srv.row = null;   // the first account was deleted, or this is another one
    const posts = srv.posts;
    await pc.sync.run();
    assert.deepEqual(pc.asked, ["account"]);
    assert.equal(srv.posts - posts, send ? 1 : 0);
    assert.equal(pc.data.id, "a");
    await pc.sync.run();
    assert.deepEqual(pc.asked, ["account"], "asked once");
  }
});

test("a row that is gone is written again from base 0; no server, signed out and a bad copy leave the device alone", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running());
  await pc.sync.run();
  srv.row = null;
  await pc.sync.run();
  assert.equal(srv.row.rev, 1);
  srv.down = true;
  await pc.sync.run();
  assert.equal(pc.state, "unreachable");
  srv.down = false; srv.user = null;
  await pc.sync.run();
  assert.equal(pc.state, "out");
  assert.equal(pc.data.id, "a");
});

test("a course set out of reach gives way to the new helm but is put aside", async () => {
  const srv = server(), pc = device(srv, "pc-000001", running()), phone = device(srv, "phone-001", journey({ id: "new" }));
  await pc.sync.run();
  await phone.sync.run();
  await phone.sync.run({ take: true });
  // the phone sets another course; the computer, offline, one of its own
  phone.data.course = { ...course(T + 60000), target: { ...course().target, id: "Jupiter" } };
  await phone.sync.run();
  pc.data.course = { ...course(T + 90000), target: { ...course().target, id: "Saturn" } };
  await pc.sync.run();
  assert.equal(pc.data.course.target.id, "Jupiter");
  assert.equal(pc.backup?.course.target.id, "Saturn");
  // an ordinary change by the helm puts nothing aside
  pc.backup = null;
  phone.data.course = { ...course(T + 120000), target: { ...course().target, id: "Neptune" } };
  await phone.sync.run();
  await pc.sync.run();
  assert.equal(pc.data.course.target.id, "Neptune");
  assert.equal(pc.backup, null);
});

test("a server from before the voyage offers nothing, a signed-out one still does", async () => {
  const state = [];
  const make = status => syncer({ request: async path => path === "session" ? { ok: true, authenticated: false } : { ok: false, status },
    device: "pc-000001", storage: { getItem: () => null, setItem() {} }, prepare: () => journey(), peek: () => journey(),
    clean: structuredClone, apply: () => true, keep() {}, choose: {}, onChange: s => state.push(s) });
  await make(404).run();
  await make(401).run();
  assert.deepEqual(state, ["absent", "out"]);
});
