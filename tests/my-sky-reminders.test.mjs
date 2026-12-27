import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const REM = require("../assets/my-sky/reminders.js");

function makeMemoryStorage(failOnSet = false) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      if (failOnSet) throw new Error("QuotaExceededError");
      m.set(k, v);
    },
    removeItem: (k) => m.delete(k),
  };
}

test("SKY-211: Explorer vs Pro entitlement matrix gates future reminders (>7d) unless free preview", () => {
  const prevLic = globalThis.SkyLicense;
  const st = makeMemoryStorage();
  const now = Date.UTC(2026, 11, 27, 0, 0, 0);
  const farEv = { id: "mars-ing-1", kind: "ingress", at: now + 20 * 86400e3 };
  try {
    globalThis.SkyLicense = { can: (f) => f === "my_star_forecast" ? false : false };
    const blocked = REM.upsert({ personId: "pa", bodyId: "Mars", event: farEv, nowMs: now, isFreePreview: false }, st);
    assert.equal(blocked.ok, false);
    assert.equal(blocked.reason, "locked");
    assert.equal(REM.list("pa", st).length, 0);

    // Free next-event preview (>7d) is explicitly allowed even on Explorer
    const freePrev = REM.upsert({ personId: "pa", bodyId: "Mars", event: farEv, nowMs: now, isFreePreview: true }, st);
    assert.equal(freePrev.ok, true);

    // Pro can save locked future events
    globalThis.SkyLicense = { can: (f) => f === "my_star_forecast" };
    const farEv2 = { id: "sat-conj-2", kind: "conj", at: now + 45 * 86400e3 };
    const proSaved = REM.upsert({ personId: "pa", bodyId: "Saturn", event: farEv2, nowMs: now, isFreePreview: false }, st);
    assert.equal(proSaved.ok, true);
    assert.equal(REM.list("pa", st).length, 2);
  } finally {
    globalThis.SkyLicense = prevLic;
  }
});

test("SKY-211: deduplication by (personId, eventId) and cascade deleteForPerson", () => {
  const prevLic = globalThis.SkyLicense;
  const st = makeMemoryStorage();
  const now = Date.UTC(2026, 11, 27, 0, 0, 0);
  const ev = { id: "ven-st-1", kind: "station", at: now + 2 * 86400e3 };
  try {
    globalThis.SkyLicense = { can: () => true };
    const r1 = REM.upsert({ personId: "pa", bodyId: "Venus", event: ev, leadMs: 3600e3, nowMs: now }, st);
    const r2 = REM.upsert({ personId: "pa", bodyId: "Venus", event: ev, leadMs: 86400e3, nowMs: now }, st);
    assert.equal(r1.deduplicated, false);
    assert.equal(r2.deduplicated, true);
    assert.equal(REM.list("pa", st).length, 1);
    assert.equal(REM.list("pa", st)[0].leadMs, 86400e3);

    REM.upsert({ personId: "pb", bodyId: "Venus", event: ev, nowMs: now }, st);
    const delCount = REM.deleteForPerson("pa", st);
    assert.equal(delCount, 1);
    assert.equal(REM.list("pa", st).length, 0);
    assert.equal(REM.list("pb", st).length, 1, "deleting A must not affect B");
  } finally {
    globalThis.SkyLicense = prevLic;
  }
});

test("SKY-211: buildIcs produces strict UTC event with stable UID and zero PII/location/coords", () => {
  const ev = { id: "mer-2027-01", kind: "station", at: Date.UTC(2027, 0, 7, 8, 48, 0) };
  const ics = REM.buildIcs(ev, "Mercury", 3600e3);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /UID:skywardx-Mercury-mer-2027-01@skywardx\.local/);
  assert.match(ics, /DTSTART:20270107T084800Z/);
  assert.match(ics, /DTEND:20270107T094800Z/);
  assert.match(ics, /SUMMARY:SkywardX: Mercury Station/);
  assert.match(ics, /TRIGGER:-PT60M/);
  assert.doesNotMatch(ics, /Ho Chi Minh|10\.8231|Sample A|location/i);
});

test("SKY-211: storage quota error falls back safely to in-memory without throwing", () => {
  const st = makeMemoryStorage(true);
  const now = Date.UTC(2026, 11, 27, 0, 0, 0);
  const ev = { id: "q-1", kind: "ingress", at: now + 86400e3 };
  const r = REM.upsert({ personId: "pq", bodyId: "Moon", event: ev, nowMs: now, isFreePreview: true }, st);
  assert.equal(r.ok, true);
  assert.equal(r.persisted, false);
  assert.equal(REM.list("pq", st).length, 1);
});
