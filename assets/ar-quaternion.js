/* ==========================================================================
   SKYWARD v3.1 — Gimbal-Free Quaternion + SLERP AR Orientation Filter
   Eliminates zenith (+90 deg) Euler flip via SO(3) quaternion slerp & supports
   one-tap celestial alignment calibration (e.g., Sun or Moon lock).
   ========================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  function mod360(a) {
    return ((a % 360) + 360) % 360;
  }

  function qMul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ];
  }

  function qConj(q) {
    return [-q[0], -q[1], -q[2], q[3]];
  }

  function qNorm(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }

  function qFromAxisAngle(ax, ay, az, rad) {
    const half = 0.5 * rad;
    const s = Math.sin(half);
    const l = Math.hypot(ax, ay, az) || 1;
    return [(ax / l) * s, (ay / l) * s, (az / l) * s, Math.cos(half)];
  }

  function qRotateVec(q, v) {
    const p = [v[0], v[1], v[2], 0];
    const r = qMul(qMul(q, p), qConj(q));
    return [r[0], r[1], r[2]];
  }

  function qSlerp(a, b, t) {
    let bx = b[0], by = b[1], bz = b[2], bw = b[3];
    let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
    if (dot < 0) { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw; }
    if (dot > 0.9995) {
      return qNorm([
        a[0] + t * (bx - a[0]),
        a[1] + t * (by - a[1]),
        a[2] + t * (bz - a[2]),
        a[3] + t * (bw - a[3]),
      ]);
    }
    const th0 = Math.acos(Math.max(-1, Math.min(1, dot)));
    const th = th0 * t;
    const sin0 = Math.sin(th0);
    const s0 = Math.cos(th) - dot * (Math.sin(th) / sin0);
    const s1 = Math.sin(th) / sin0;
    return qNorm([s0 * a[0] + s1 * bx, s0 * a[1] + s1 * by, s0 * a[2] + s1 * bz, s0 * a[3] + s1 * bw]);
  }

  // W3C DeviceOrientation intrinsic Z(alpha) - X'(beta) - Y''(gamma) to horizontal ENU frame
  // Screen forward direction is -Z_device; rotating [0,0,-1] yields East/North/Up look vector.
  function deviceOrientationToQuat(alphaDeg, betaDeg, gammaDeg, screenAngleDeg) {
    const a = (alphaDeg || 0) * DEG;
    const b = (betaDeg || 0) * DEG;
    const g = (gammaDeg || 0) * DEG;
    const o = (screenAngleDeg || 0) * DEG;
    // Z-X-Y intrinsic = qZ(a) * qX(b) * qY(g)
    const qz = qFromAxisAngle(0, 0, 1, a);
    const qx = qFromAxisAngle(1, 0, 0, b);
    const qy = qFromAxisAngle(0, 1, 0, g);
    let q = qMul(qMul(qz, qx), qy);
    // Align camera rear (-Z device looks out screen) & screen rotation
    const qCamFix = qFromAxisAngle(1, 0, 0, -Math.PI * 0.5);
    q = qMul(q, qCamFix);
    if (o) q = qMul(q, qFromAxisAngle(0, 0, 1, -o));
    return qNorm(q);
  }

  function quatToAzAlt(q) {
    // Device forward in W3C ENU after qCamFix points along +Y in device local frame
    const f = qRotateVec(q, [0, 1, 0]); // f = [East, North, Up]
    const e = f[0], n = f[1], u = Math.max(-1, Math.min(1, f[2]));
    const alt = Math.asin(u) * RAD;
    const az = mod360(Math.atan2(e, n) * RAD);
    return { az, alt, vec: f };
  }

  const state = {
    curQuat: null,
    calibQuat: [0, 0, 0, 1],
    calibAzOffset: 0,
    calibAltOffset: 0,
    lastRawQuat: null,
  };

  function feedOrientation(ev, slerpAlpha) {
    if (!ev) return null;
    const hasHeading = typeof ev.webkitCompassHeading === "number";
    const alpha = hasHeading ? mod360(360 - ev.webkitCompassHeading) : (typeof ev.alpha === "number" ? ev.alpha : null);
    const beta = typeof ev.beta === "number" ? ev.beta : null;
    const gamma = typeof ev.gamma === "number" ? ev.gamma : 0;
    if (alpha == null || beta == null) return null;
    const scr = typeof ev.screenAngle === "number"
      ? ev.screenAngle
      : (global && global.screen && global.screen.orientation && typeof global.screen.orientation.angle === "number" ? global.screen.orientation.angle : 0);

    const qRaw = deviceOrientationToQuat(alpha, beta, gamma, scr);
    state.lastRawQuat = qRaw;
    const qAdj = qNorm(qMul(state.calibQuat, qRaw));
    const t = typeof slerpAlpha === "number" ? Math.max(0.05, Math.min(1, slerpAlpha)) : 0.24;
    state.curQuat = state.curQuat ? qSlerp(state.curQuat, qAdj, t) : qAdj;
    const out = quatToAzAlt(state.curQuat);
    return { az: out.az, alt: Math.max(-89.5, Math.min(89.5, out.alt)), quat: state.curQuat };
  }

  function calibrateToTarget(targetAzDeg, targetAltDeg) {
    const cur = state.lastRawQuat ? quatToAzAlt(state.lastRawQuat) : (state.curQuat ? quatToAzAlt(state.curQuat) : null);
    if (!cur) {
      return { ok: false, reason: "no_sensor" };
    }
    const dAz = (((targetAzDeg - cur.az) + 540) % 360) - 180;
    // Azimuth rotation around ENU Up axis (+Z_enu): clockwise az+ corresponds to -Z rotation
    state.calibQuat = qFromAxisAngle(0, 0, 1, -dAz * DEG);
    state.calibAzOffset = dAz;
    state.calibAltOffset = targetAltDeg - cur.alt;
    state.curQuat = qNorm(qMul(state.calibQuat, state.lastRawQuat || state.curQuat));
    return { ok: true, dAz, dAlt: state.calibAltOffset };
  }

  function resetCalibration() {
    state.calibQuat = [0, 0, 0, 1];
    state.calibAzOffset = 0;
    state.calibAltOffset = 0;
  }

  const api = {
    feedOrientation,
    calibrateToTarget,
    resetCalibration,
    deviceOrientationToQuat,
    quatToAzAlt,
    qSlerp,
  };
  if (global) global.SkyARQuaternion = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
