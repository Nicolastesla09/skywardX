import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const BT = require("../assets/my-sky/birth.js");
const Comfort = require("../app/core/comfort.js");

test("B1: Profile A (2000-01-10 10:30 Asia/Ho_Chi_Minh) resolves strictly to 2000-01-10T03:30:00Z", () => {
  const r = BT.resolveBirthInstant({ dob: "2000-01-10", birthTime: "10:30", birthTz: "Asia/Ho_Chi_Minh" });
  assert.equal(r.ok, true);
  assert.equal(r.status, "exact");
  assert.equal(new Date(r.utcMs).toISOString(), "2000-01-10T03:30:00.000Z");
  assert.equal(r.offsetMin, 420);
});

test("B1: DST ambiguous fall-back (America/New_York 2024-11-03 01:30) returns both 05:30Z and 06:30Z", () => {
  const r = BT.resolveBirthInstant({ dob: "2024-11-03", birthTime: "01:30", birthTz: "America/New_York" });
  assert.equal(r.ok, true);
  assert.equal(r.status, "ambiguous");
  assert.equal(r.needsChoice, true);
  assert.equal(r.candidates.length, 2);
  assert.deepEqual(r.candidates.map((c) => new Date(c.utcMs).toISOString()), [
    "2024-11-03T05:30:00.000Z",
    "2024-11-03T06:30:00.000Z",
  ]);
  const r2 = BT.resolveBirthInstant({ dob: "2024-11-03", birthTime: "01:30", birthTz: "America/New_York", birthDstChoice: 1 });
  assert.equal(new Date(r2.utcMs).toISOString(), "2024-11-03T06:30:00.000Z");
  assert.equal(r2.needsChoice, false);
});

test("B1: DST spring-forward nonexistent time (America/New_York 2024-03-10 02:30) fails cleanly without jumping", () => {
  const r = BT.resolveBirthInstant({ dob: "2024-03-10", birthTime: "02:30", birthTz: "America/New_York" });
  assert.equal(r.ok, false);
  assert.equal(r.status, "nonexistent");
  assert.equal(r.utcMs, null);
});

test("B1: hourChi estimated (midnight crossing Tý) and date-only illustrative status never pretend exactness", () => {
  const ty = BT.resolveBirthInstant({ dob: "2000-01-10", hourChi: 0, birthTz: "Asia/Ho_Chi_Minh" });
  assert.equal(ty.ok, true);
  assert.equal(ty.status, "estimated");
  assert.equal(ty.rangeEndMs - ty.rangeStartMs, 2 * 3600e3);
  assert.ok(ty.rangeStartMs < Date.UTC(2000, 0, 9, 17, 0)); // 23:00 on Jan 9 in +7 = 16:00Z

  const ill = BT.resolveBirthInstant({ dob: "2000-01-10", birthTz: "Asia/Ho_Chi_Minh" });
  assert.equal(ill.ok, true);
  assert.equal(ill.status, "illustrative");
  assert.equal(ill.illustrativeHour, 12);

  const missing = BT.resolveBirthInstant({ dob: "2000-01-10", birthTime: "10:30" });
  assert.equal(missing.ok, false);
  assert.equal(missing.status, "missing_tz");
});

test("B1: sanitizeBirthContext preserves zero coords, birthSouth is untouched, cleanPerson round-trips optional context", () => {
  const ctx = BT.sanitizeBirthContext({ birthPlace: "Equador", birthLat: 0, birthLon: 0, birthTz: "UTC" });
  assert.equal(ctx.birthCtxVersion, 1);
  assert.equal(ctx.birthLat, 0);
  assert.equal(ctx.birthLon, 0);

  // birthSouth must NEVER be double-subtracted by resolveBirthInstant
  const r1 = BT.resolveBirthInstant({ dob: "2000-01-10", birthTime: "10:30", birthTz: "Asia/Ho_Chi_Minh", birthSouth: false });
  const r2 = BT.resolveBirthInstant({ dob: "2000-01-10", birthTime: "10:30", birthTz: "Asia/Ho_Chi_Minh", birthSouth: true });
  assert.equal(r1.utcMs, r2.utcMs);

  // Leap-day anniversary snaps Feb 29 -> Feb 28 in non-leap year
  const leapBirth = Date.UTC(2000, 1, 29, 3, 30);
  const snapped = BT.snapYearMs(Date.UTC(2001, 5, 1), { birthMs: leapBirth, tz: "Asia/Ho_Chi_Minh" });
  const parts = BT.civilPartsAt(snapped, "Asia/Ho_Chi_Minh");
  assert.equal(parts.year, 2001);
  assert.equal(parts.month, 2);
  assert.equal(parts.day, 28);
  assert.equal(parts.hour, 10);
  assert.equal(parts.minute, 30);

  // SkyComfort backup round-trip preserves versioned birth context via public importData API
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) || null, setItem: (k, v) => mem.set(k, String(v)) };
  const backup = {
    app: "skywardx",
    v: 1,
    data: {
      SKYWARD_PEOPLE_V1: JSON.stringify({
        activeId: "syn_a",
        people: [{
          id: "syn_a", name: "Minh Test", relation: "self", dob: "2000-01-10", birthTime: "10:30",
          hourChi: 5, birthSouth: false, gender: "male", occupationGroup: "", occupationDetail: "",
          birthCtxVersion: 1, birthPlace: "Ho Chi Minh City", birthLat: 10.8231, birthLon: 106.6297, birthTz: "Asia/Ho_Chi_Minh",
        }],
      }),
    },
  };
  const res = Comfort.importData(store, backup);
  assert.equal(res.ok, true);
  const parsed = JSON.parse(mem.get("SKYWARD_PEOPLE_V1"));
  assert.equal(parsed.people[0].birthCtxVersion, 1);
  assert.equal(parsed.people[0].birthTz, "Asia/Ho_Chi_Minh");
  assert.equal(parsed.people[0].birthLat, 10.8231);
});
