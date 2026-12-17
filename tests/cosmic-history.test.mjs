import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const C = createRequire(import.meta.url)("../app/astronomy/cosmic-history.js");

const YR = 365.25 * 86400;

test("flat ΛCDM (Planck 2018) gives the published age and epochs", () => {
  assert.ok(Math.abs(C.ageGyr() - 13.787) < 0.03, "age " + C.ageGyr());
  const tCmb = C.tOfZ(1089.9) / YR;                        // Planck 2018: t* ≈ 373 kyr
  assert.ok(tCmb > 365e3 && tCmb < 385e3, "CMB at " + tCmb);
  const zEq = C.zEq();                                     // Planck 2018: z_eq = 3387 ± 21
  assert.ok(zEq > 3330 && zEq < 3450, "z_eq " + zEq);
  const tEq = C.tOfZ(zEq) / YR;
  assert.ok(tEq > 45e3 && tEq < 56e3, "t_eq " + tEq);
  assert.ok(Math.abs(C.zAccel() - 0.63) < 0.05, "acceleration from z " + C.zAccel());
  assert.ok(Math.abs(C.zLambdaEq() - 0.30) < 0.03, "dark energy dominates from z " + C.zLambdaEq());
});

test("a(t) inverts t(a); temperature and redshift follow", () => {
  for (const a of [1e-9, 1e-6, 1e-3, 0.1, 0.5, 1, 3]) {
    const t = C.tOfA(a), back = Math.exp(C.lnAOfT(t));
    assert.ok(Math.abs(back / a - 1) < 2e-3, a + " -> " + back);
  }
  assert.ok(Math.abs(C.tempK(C.tOfZ(1089.9)) - 2.7255 * 1090.9) < 15, "CMB temperature ~2970 K");
  assert.ok(Math.abs(C.tempK(C.NOW_S) - 2.7255) < 0.01, "today 2.7255 K");
  const t1 = C.tempK(1);                                     // ~10^10 K one second in
  assert.ok(t1 > 5e9 && t1 < 2e10, "T(1 s) " + t1);
  assert.ok(C.tempK(1e-6) > C.tempK(1e-3) && C.tempK(1e-3) > C.tempK(1), "hotter earlier");
  // far future: de Sitter growth, no overflow
  const lnA = C.lnAOfT(1e14 * YR);
  assert.ok(Number.isFinite(lnA) && lnA > 1000, "ln a at 1e14 yr " + lnA);
});

test("slider maps the whole history monotonically and round-trips", () => {
  let prev = -Infinity;
  for (let u = 0; u <= C.U_MAX; u += 5) {
    const t = C.tOfU(u);
    assert.ok(t > prev, "monotone at " + u);
    prev = t;
    assert.ok(Math.abs(C.uOfT(t) - u) < 1e-6 * C.U_MAX + 1e-6, "round trip at " + u);
  }
  assert.ok(Math.abs(C.tOfU(C.U_NOW) - C.NOW_S) / C.NOW_S < 1e-9, "now sits at U_NOW");
  assert.ok(C.tOfU(0) <= 1e-43 * 1.0001, "starts at the Planck time");
  assert.ok(C.tOfU(C.U_MAX) >= 1e14 * YR * 0.999, "ends at 10^14 yr");
});

test("epochs: sorted, both languages, a source each, the CMB and the Sun where they belong", () => {
  const E = C.EPOCHS;
  assert.ok(E.length >= 25);
  for (let i = 0; i < E.length; i++) {
    const e = E[i];
    assert.ok(e.id && e.vi && e.en && e.vi.name && e.vi.desc && e.en.name && e.en.desc, e.id);
    assert.ok(e.src && e.src.length > 3, e.id + " has a source");
    if (i) assert.ok(e.t > E[i - 1].t, e.id + " after " + E[i - 1].id);
  }
  const by = (id) => E.find((e) => e.id === id);
  assert.ok(Math.abs(by("cmb").t / YR - 373e3) < 15e3);
  assert.ok(Math.abs((C.NOW_S - by("sun").t) / YR / 1e9 - 4.567) < 0.01, "Sun 4.567 Gyr ago");
  assert.equal(by("now").t, C.NOW_S);
  assert.ok(by("inflation").hypo && by("firststars").approx, "hypotheses and estimates are flagged");
  assert.equal(C.epochAt(by("cmb").t + 1).id, "cmb");
  assert.equal(C.epochAt(0).id, E[0].id);
  // future events are marked uncertain where the literature is
  assert.ok(by("andromeda").approx && /50/.test(by("andromeda").vi.desc), "Andromeda merger is ~50 % (Sawala 2025)");
});

test("fmtTime reads naturally in both languages", () => {
  assert.equal(C.fmtTime(1e-36, "vi"), "10⁻³⁶ giây");
  assert.equal(C.fmtTime(180, "vi"), "3 phút");
  assert.equal(C.fmtTime(380e3 * YR, "vi"), "380 nghìn năm");
  assert.equal(C.fmtTime(13.787e9 * YR, "en"), "13.79 billion years");
  assert.equal(C.fmtTime(1e14 * YR, "vi"), "10¹⁴ năm");
});
