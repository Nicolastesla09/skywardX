// SKY-240. Low orbit on the page: the way down and up, the pose of the ship while it goes round, the small panel.
// The ship itself is never moved for good: each frame it lends its place and heading to the picture and takes them
// back, so the saved voyage (skyward_voyage_v1) stands where it stood, at the stop above the world.
import { WORLDS, FACTORS, DOWN_SECONDS, circular, plane, at, latLon, theta, seconds, paced, restoreState, daylight, arrival, lunarApproach, nameAt, lookDown, lookingDown, descent } from "./orbit.mjs";
import { Ground, FINE } from "./ground.mjs";
import { KM_PER_LY } from "./navigation.mjs";
import { smoothstep } from "./heavens.mjs";
import { span } from "./map.mjs";

export const KEY = "skyward_voyage_orbit_v1";
const rad = Math.PI / 180;

export function lowOrbit({ view, ship, list, lang, t, store, calm, warn, shared }) {
  const T = window.THREE, $ = id => document.getElementById(id);
  const { worlds, film } = view;
  const sun = list.find(p => p.id === "Sun");
  const ground = new Ground({ T, K: window.FilmKit, tier: view.tier, scene: worlds.scene,
    load: path => window.SkyPacks.fetch(path), warn, touched: () => window.FilmKit.touch?.() });
  // state: the orbit as saved; way: 0 at the stop, 1 in orbit; to: where it is heading
  let state = null, way = 0, to = 0, last = 0, lastGround = 0, cover = 0, expo = 1, folded = false, foldAt = 0;
  // on a phone the panel covers the ground: it folds itself after a few seconds, unless it has been folded or opened by hand
  const small = window.matchMedia("(max-width:600px), (max-height:500px)");
  const basis = new T.Matrix3(), inverse = new T.Matrix3(), kept = { local: new T.Vector3(), q: new T.Quaternion() };
  const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), m4 = new T.Matrix4(), look = new T.Quaternion();
  const origin = new T.Vector3();
  let pose = null, lent = false;
  const body = () => list.find(p => p.id === state?.body);
  const write = () => { if (shared) return; if (state && to) store(KEY, JSON.stringify(state)); else { try { localStorage.removeItem(KEY); } catch {} } };

  // The world the ship is standing at, if it can be flown low.
  function here() {
    if (ship.course) return null;
    const p = ship.closest();
    return WORLDS[p.id] && ship.to(p, v).length() < 8 * p.unit ? p : null;
  }
  function orientation(p, ms) {
    const f = worlds.basis(p, ms);
    basis.set(f.x.x, f.y.x, f.z.x, f.x.y, f.y.y, f.z.y, f.x.z, f.y.z, f.z.z);
    inverse.copy(basis).transpose();
    return v.subVectors(sun.pos, p.pos).normalize().applyMatrix3(inverse).toArray();
  }

  async function enter({ instant } = {}) {
    const p = here();
    if (!p || (state && to)) return;
    const world = WORLDS[p.id], now = Date.now(), pl = plane(world), period = circular(world).period;
    const s = arrival(pl, orientation(p, now)) / (2 * Math.PI) * period;
    // the circle's clock starts at the bottom of the way down
    state = state?.body === p.id ? state : { body: p.id, k: 1, s, at: now + (instant || calm.matches ? 0 : DOWN_SECONDS * 1000) };
    if (shared) state = { body: p.id, k: 1, s: shared.turn * period, at: shared.ms };
    to = 1; last = performance.now();
    folded = false; foldAt = small.matches ? last + (instant ? 8000 : DOWN_SECONDS * 1000 + 6000) : 0;
    write(); chrome();
    const ok = await ground.open(p.id, world.dir).catch(error => { warn(error); return false; });
    if (!ok && to && state?.body === p.id) { end(); return false; }
    if (instant || calm.matches) way = to;
    return true;
  }
  function climb() {
    if (!state) return;
    to = 0; last = performance.now();
    write(); chrome();
    if (calm.matches) finish();
  }
  function finish() {
    way = 0; to = 0; state = null; pose = null; cover = 0;
    worlds.landed = null;
    ground.close();
    chrome(); window.FilmKit.touch?.();
  }
  // At once, without a path: the ship is leaving this world.
  function end() {
    if (!state) return;
    to = 0; write(); finish();
  }
  // A page opened again goes on in orbit, where the clock has brought it.
  function resume() {
    let saved = null;
    try { saved = restoreState(store(KEY)); } catch {}
    if (!saved) return false;
    const p = here();
    if (!p || p.id !== saved.body) return false;
    state = saved; way = 1;
    enter({ instant: true });
    state = saved; to = 1; write();
    return true;
  }

  // Before the picture: the ship takes its place on the orbit (or on the way there).
  function borrow(ms, fov) {
    const p = body();
    if (!p) return;
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000);
    last = now;
    // the way waits for the coarse ground, so that there is always something to fly over
    if (way !== to && (ground.covered || !to)) way = to > way ? Math.min(1, way + dt / DOWN_SECONDS) : Math.max(0, way - dt / DOWN_SECONDS);
    if (!to && way <= 0) return finish();
    const world = WORLDS[p.id], orbit = circular(world), sunB = orientation(p, ms), pl = plane(world);
    const angle = theta(state, world, Math.max(ms, state.at)), { up, ahead } = at(pl, angle);
    kept.local.copy(ship.local); kept.q.copy(ship.orientation); lent = true;
    ship.reanchor(p);
    const stop = ship.local.length() * KM_PER_LY - world.radius;
    const { height, k } = descent(way, stop, world.height);
    // round the body to the orbit, and down
    const from = a.copy(ship.local).normalize().applyMatrix3(inverse).normalize(), goal = b.set(...up);
    look.setFromUnitVectors(from, goal);
    const turned = new T.Quaternion().slerp(look, k);
    const out = from.clone().applyQuaternion(turned).normalize();
    const eye = out.clone().multiplyScalar(world.radius + height);
    // The view belongs to where the ship is on the way, not to where it will be: first the middle of the world, then
    // along the ground to the horizon, so that the world never leaves the window.
    const dip = lookingDown(way, lookDown(world.radius, height, fov));
    look.setFromUnitVectors(goal, out);
    const along = b.set(...ahead).applyQuaternion(look).normalize();      // `goal` is over
    const fwd = v.copy(along).multiplyScalar(Math.cos(dip)).addScaledVector(out, -Math.sin(dip)).applyMatrix3(basis);
    const top = a.copy(out).multiplyScalar(Math.cos(dip)).addScaledVector(along, Math.sin(dip)).applyMatrix3(basis);
    look.setFromRotationMatrix(m4.lookAt(origin, fwd, top));
    ship.orientation.slerp(look, smoothstep(0, .3, way));
    ship.local.copy(eye).applyMatrix3(basis).divideScalar(KM_PER_LY);
    const pEye = eye.toArray(), su = sunB[0] * out.x + sunB[1] * out.y + sunB[2] * out.z;
    pose = { ms, eye: pEye, sun: sunB, angle, height, world, plane: pl, orbit, dt, su };
    // what the camera exposes for: lit ground hides the stars, the night side brings them out
    // The faint stars close down between a cover of .0006 and .008 (faintLimit): that stretch has its own slow ramp,
    // twelve degrees of Sun height wide, and the exposure for daylight follows it. Over the night side it is 0.
    cover = smoothstep(-.36, -.14, su) * .009 + smoothstep(-.14, .14, su) * 1.5;
    // and it opens up as the Sun gets low over the ground, as far as the night allows
    expo = 1 + (p.id === "Mars" ? 1.5 : .7) * (1 - smoothstep(.05, .45, su)) * smoothstep(-.2, .02, su);
    worlds.landed = ground.covered && way > .02 ? p.id : null;
  }
  // The ground, drawn for the camera as it now is.
  function draw(cam) {
    if (!pose) return;
    ground.group.visible = worlds.landed === state?.body;
    ground.update({ eye: pose.eye, rot: basis, sun: pose.sun, camera: cam, height: film.H, dt: pose.dt, still: calm.matches });
  }
  function giveBack() {
    if (!lent) return;
    ship.local.copy(kept.local); ship.orientation.copy(kept.q); ship.sync(); lent = false;
  }

  /* ---------------------------------------------------------------- the panel --------------------------------- */
  const set = (id, vi, en) => { const e = $(id), words = t(vi, en); if (e.textContent !== words) e.textContent = words; };
  set("descend", "Quỹ đạo thấp", "Low orbit");
  set("climb", "Lên cao", "Climb");
  $("descend").onclick = () => enter();
  $("climb").onclick = climb;
  $("lowFold").onclick = () => { folded = !folded; foldAt = 0; panel(); };
  set("toDay", "Tới vùng sáng", "To daylight");
  function toCrater(fov) {
    if (!pose || state?.body !== "Moon" || !to || way < 1 || shared) return;
    const spot = lunarApproach(pose.sun, fov);
    state = { ...state, s: spot.angle / (2 * Math.PI) * pose.orbit.period, k: 1, at: Date.now() };
    foldAt = 0;
    write(); window.FilmKit.touch?.();
  }
  // round the same circle, forward, to a little before the Sun comes up
  $("toDay").onclick = () => {
    if (!state || !pose) return;
    const light = daylight(pose.plane, pose.angle, pose.sun, pose.orbit.period), now = Date.now();
    if (light.day || light.change === null) return;
    state = { ...state, s: seconds(state, now) + Math.max(0, light.change - 45), at: now };
    write(); panel(); window.FilmKit.touch?.();
  };
  for (const k of FACTORS) {
    const button = document.createElement("button");
    button.type = "button"; button.textContent = "×" + k; button.dataset.k = k;
    button.onclick = () => { if (!state) return; state = paced(state, k, Date.now()); write(); panel(); };
    $("lowPace").append(button);
  }
  function chrome() {
    document.body.classList.toggle("orbiting", !!state);
    document.body.classList.toggle("low-up", !!state && !to);
    panel();
  }
  const number = x => Math.round(x).toLocaleString(lang === "vi" ? "vi-VN" : "en-US");
  function facts() {
    if (!state || !pose) return null;
    const { world, angle, orbit, plane: pl, sun: s, height } = pose;
    const named = nameAt(world, pl, angle), light = daylight(pl, angle, s, orbit.period);
    const place = !named ? body().name[lang] : named.ahead ? t("Phía trước: ", "Ahead: ") + named.name[lang] : named.name[lang];
    const until = light.change === null ? "" : (light.day ? t("Tới vùng đêm sau ", "Night side in ") : t("Trời sáng sau ", "Daylight in ")) + span(Math.max(1, light.change / state.k), lang);
    return { place, until, height: number(height) + " km", speed: orbit.speed.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: 2 }) + " km/s",
      period: span(orbit.period, lang), where: latLon(at(pl, angle).up), day: light.day };
  }
  function panel() {
    // another course, or a voyage taken over from another device: the orbit is over
    if (state && !lent && here()?.id !== state.body) return end();
    $("descend").hidden = !!state || !here();
    $("low").hidden = !state;
    if (!state) return;
    if (foldAt && performance.now() > foldAt) { folded = true; foldAt = 0; }
    set("lowMode", to ? way < 1 ? "Đang hạ xuống" : "Quỹ đạo thấp" : "Đang lên cao", to ? way < 1 ? "Going down" : "Low orbit" : "Climbing");
    set("lowFold", folded ? "Mở bảng" : "Thu gọn", folded ? "Open" : "Fold");
    $("lowFold").setAttribute("aria-expanded", String(!folded));
    $("low").classList.toggle("folded", folded);
    $("climb").disabled = !to;
    for (const button of $("lowPace").children) button.setAttribute("aria-pressed", String(+button.dataset.k === state.k));
    const f = facts();
    if (!f) return;
    $("lowTitle").textContent = f.place;
    $("toCrater").hidden = shared || state.body !== "Moon" || !to || way < 1;
    if (!$("toCrater").hidden) {
      const { name } = lunarApproach(pose.sun, film.cam.fov);
      set("toCrater", "Tới " + name.vi[0].toLowerCase() + name.vi.slice(1), "Go to " + name.en);
    }
    const cells = [[t("Độ cao", "Height"), f.height], [t("Tốc độ", "Speed"), f.speed], [t("Một vòng", "One orbit"), f.period]];
    const box = $("lowFacts");
    while (box.children.length < cells.length) { const d = document.createElement("div"); d.append(document.createElement("small"), document.createElement("span")); box.append(d); }
    cells.forEach(([term, value], i) => {
      const [x, y] = box.children[i].children;
      if (x.textContent !== term) x.textContent = term;
      if (y.textContent !== value) y.textContent = value;
    });
    $("lowNight").textContent = f.until;
    $("toDay").hidden = f.day || !to || way < 1;
    const made = FINE[state.body]?.[0];
    $("lowMade").textContent = made ? t("Chi tiết nhỏ dưới " + number(made) + " m là dựng thêm.", "Fine detail below " + number(made) + " m is made up.") : "";
    $("lowNote").textContent = t("Đường bay cố định trên mặt đất: các nơi cũ lặp lại sau mỗi vòng.", "The ground track is fixed: the same places pass again each orbit.") +
      (state.body === "Pluto" ? t(" Vùng tối trơn: chưa tàu nào thấy rõ.", " Plain dark ground: never seen well by any spacecraft.") : "") +
      (state.body === "earth" ? t(" Mây: ảnh Blue Marble, thêm chi tiết nhỏ.", " Clouds: Blue Marble, fine detail added.") : "");
  }
  // One quiet line for the watch, and where it looks: along the horizon, ahead or behind.
  function line() {
    const f = facts();
    return f ? body().name[lang] + " · " + f.place + " · " + f.height + " · " + f.speed + (f.until ? " · " + f.until : "") : "";
  }
  function aim(kind, out, fov) {
    if (!pose) { out[0] = out[1] = 0; return out; }
    const R = pose.world.radius, limb = Math.acos(R / (R + pose.height)), dip = lookDown(R, pose.height, fov);
    out[0] = kind === "back" ? Math.PI : 0;
    out[1] = kind === "back" ? -(dip + limb + .1) : dip - limb - .1;
    return out;
  }

  return {
    ground, here, enter, climb, end, resume, panel, facts, line, aim, toCrater,
    borrow, draw, giveBack,
    // for tests and pictures: a place on the circle (0..1 of one orbit) and a pace
    seek(turn, k = 1) { if (state) { const now = Date.now(); state = { ...state, s: turn * circular(WORLDS[state.body]).period, at: now, k }; write(); panel(); } },
    get on() { return !!state; },
    get climbing() { return !!state && !to; },
    get down() { return !!state && way >= 1; },
    get way() { return way; },
    get cover() { return pose ? cover : null; },
    get expo() { return pose ? expo : 1; },
    get state() { return state; },
    get pose() { return pose; }
  };
}
