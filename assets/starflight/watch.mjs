// SKY-234. The long watch: a screen left on a voyage for a day or a year. The first part is pure logic (frame
// gate, where to look, burn-in path, quality, night); observatory() at the end joins it to the page.

/* Draws every n-th frame of the display, n chosen so that about `fps` pictures a second come out. A whole number
   of display frames keeps the pace even: 60, 90 and 120 Hz give exactly 30, 144 Hz gives 28.8. */
export function gate(fps = 30) {
  const seen = new Float64Array(16), sorted = new Float64Array(16);
  let count = 0, last = null, drawn = -Infinity, n = 0, at = 0;
  const g = {
    fps, frame: 1000 / 60,
    tick(now) {
      if (last !== null && now > last) {
        seen[count++ % seen.length] = now - last;
        if (count >= 4) {
          /* The display's own frame: the mean of the waits near the lower quartile, so that a picture that took
             long to draw does not pass for a slow display. */
          const n = Math.min(count, seen.length);
          sorted.fill(1e9);
          for (let i = 0; i < n; i++) sorted[i] = seen[i];
          sorted.sort();
          const base = sorted[n >> 2];
          let sum = 0, used = 0;
          for (let i = 0; i < n; i++) if (sorted[i] > base * .7 && sorted[i] < base * 1.35) { sum += sorted[i]; used++; }
          g.frame = Math.min(34, Math.max(4, sum / used));
        }
      }
      last = now;
      // n changes only when clearly wrong: where the wish falls half way between two, it stays with one.
      const wish = 1000 / g.fps / g.frame;
      if (at !== g.fps || Math.abs(wish - n) > .6) { n = Math.max(1, Math.round(wish)); at = g.fps; }
      if (now - drawn < (n - .5) * g.frame) return false;
      drawn = now;
      return true;
    }
  };
  return g;
}

/* Where to look, `t` seconds into the watch: from the view at entry to the goal, then round after round of
   goal, way back, goal and a slow look about. The goal is held for 120 of every 200 seconds. */
export const TURN = 10, CYCLE = 200, SWEEP = 1.2;
const parts = [[60, "goal", "goal"], [TURN, "goal", "back"], [20, "back", "back"], [TURN, "back", "goal"], [60, "goal", "goal"], [40, "goal", "goal", true]];
const ease = x => x * x * (3 - 2 * x);
const sweepAt = u => SWEEP * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u);
/* `dark`: the way back shows next to nothing (see `swift`), so its 40 seconds are a second slow look about the
   goal, to the other side first. `rest` marks the plain holds on the goal, the only times `dark` may change. */
export function viewAt(t, out = {}, dark = false) {
  out.sweep = 0;
  out.rest = false;
  if (t < TURN) { out.from = "start"; out.to = "goal"; out.mix = ease(Math.max(0, t) / TURN); return out; }
  let s = (t - TURN) % CYCLE;
  const away = parts[0][0], span = 2 * TURN + parts[2][0];
  if (dark && s >= away && s < away + span) {
    const u = (s - away) / span;
    out.from = out.to = "goal"; out.mix = 1; out.sweep = -sweepAt(u);
    return out;
  }
  for (const [seconds, from, to, sweep] of parts) {
    if (s < seconds) {
      const u = s / seconds;
      out.from = from; out.to = to; out.mix = from === to ? 1 : ease(u);
      if (sweep) out.sweep = sweepAt(u);
      out.rest = !sweep && from === "goal" && to === "goal";
      break;
    }
    s -= seconds;
  }
  return out;
}
// The way round from one yaw to another. About half a turn it always goes the same way, or it would dither.
export function turn(from, to) {
  const full = 2 * Math.PI, d = (((to - from) % full) + full) % full;
  return d > Math.PI + .2 ? d - full : d;
}

// Against burn-in: a place for the quiet line, a new one each minute, inside a square of 24 px.
export function drift(minute, out = [0, 0]) {
  out[0] = Math.round(12 * Math.sin(minute * .47));
  out[1] = Math.round(12 * Math.sin(minute * .31 + 1.3));
  return out;
}

/* -1: draw smaller, +1: larger again, 0: leave it. Smaller after 30 s of pictures taking over 60 percent of
   their time; larger once after 10 quiet minutes, at most twice an hour, so that it does not swing. */
export function quality() {
  let busy = 0, quiet = 0, down = 0;
  const raised = [];
  return {
    get down() { return down; },
    feed(cost, budget, seconds, now) {
      if (cost > .6 * budget) {
        busy += seconds; quiet = 0;
        if (busy < 30 || down >= 3) return 0;
        busy = 0; down++;
        return -1;
      }
      busy = Math.max(0, busy - seconds);
      quiet += seconds;
      while (raised.length && now - raised[0] >= 3600) raised.shift();
      if (!down || quiet < 600 || raised.length >= 2) return 0;
      quiet = 0; down--; raised.push(now);
      return 1;
    }
  };
}

export const night = hour => hour >= 22 || hour < 6;

/* The watch on the page. `busy()` is true while the watch must not begin by itself, `aim(kind, out)` writes the
   yaw and pitch (ship frame) of the goal or the way back, `line()` is the one quiet line. */
export function observatory({ canvas, film, resize, low, calm, idle = 300, t, store, underWay, busy, aim, line, swift, cameraMode, changed }) {
  const T = window.THREE, $ = id => document.getElementById(id), body = document.body;
  const button = $("observe"), quiet = $("quiet"), fade = $("fade");
  const pace = gate(30), care = quality(), plan = {}, place = [0, 0];
  const euler = new T.Euler(0, 0, 0, "YXZ"), rotation = new T.Quaternion(), a = [0, 0], b = [0, 0], start = [0, 0];
  let on = false, auto = false, began = 0, touched = performance.now(), hideTimer = null, fullscreen = false;
  let dark = false, shown = "goal", wanted = "goal", cabin = true, cabinWanted = true, cut = false, fading = false;
  let battery = null, kept = 0, phoneStep = false, lastTick = 0, drewAt = 0, cpu = 0, drawn = false;
  let count = 0, countFrom = 0, rate = 0, minute = -1, px = 0, py = 0;
  const prefs = { auto: store("skyward_watch_auto") !== "0", night: store("skyward_watch_night") === "1" };

  navigator.getBattery?.().then(x => { battery = x; }).catch(() => {});

  function label() {
    button.textContent = on ? t("Thôi ngắm", "Stop watching") : t("Ngắm", "Watch");
    button.setAttribute("aria-pressed", String(on));
    $("autoWatch").textContent = prefs.auto ? t("Tự ngắm: bật", "Auto watch: on") : t("Tự ngắm: tắt", "Auto watch: off");
    $("nightDim").textContent = prefs.night ? t("Dịu ban đêm: bật", "Night dimming: on") : t("Dịu ban đêm: tắt", "Night dimming: off");
    $("autoWatch").setAttribute("aria-pressed", String(prefs.auto));
    $("nightDim").setAttribute("aria-pressed", String(prefs.night));
  }
  const dim = () => body.classList.toggle("night", on && prefs.night && night(new Date().getHours()));
  function write() {
    const words = line();
    if (quiet.textContent !== words) quiet.textContent = words;
  }
  // The interface for five seconds.
  function reveal() {
    body.classList.add("shown");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      // Not from under a keyboard that is on it, nor with a dialog open. A mouse that only rests there does not
      // count: it would hold the interface on the screen all day (and a touch screen keeps :hover after a tap).
      if (document.querySelector("dialog[open], footer :focus-visible, #watch :focus-visible, header :focus-visible")) reveal();
      else body.classList.remove("shown");
    }, 5000);
  }
  function smaller(steps) {
    film.q = Math.max(.55, Math.min(kept, film.q - .15 * steps));
    resize();
  }
  function enter(by = false) {
    if (on || !underWay()) return;
    on = true; auto = by; dark = false; began = performance.now(); phoneStep = false; kept = film.q;
    start[0] = start[1] = 0; shown = wanted = "goal"; countFrom = 0; rate = 0; minute = -1;
    document.activeElement?.blur?.();
    body.classList.add("observe"); body.classList.remove("shown");
    label(); write(); dim(); changed();
    if (!by && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => { fullscreen = true; }).catch(() => {});
    }
  }
  function leave() {
    if (!on) return;
    on = false; auto = false;
    clearTimeout(hideTimer);
    body.classList.remove("observe", "shown", "night");
    if (fullscreen && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    fullscreen = false;
    if (film.q !== kept) { film.q = kept; resize(); }
    cut = true; cabin = cabinWanted = true;
    touched = performance.now();
    label(); changed();
  }

  // Any touch, key or movement of the mouse.
  function input(e) {
    if (e.type === "pointermove") {
      if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) < 3) return;
      px = e.clientX; py = e.clientY;
    }
    touched = performance.now();
    if (!on) return;
    if (e.type === "keydown") {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      // Tab goes on to do its own work, on the interface it has just brought back
      if (e.key === "Tab") return reveal();
      const onControl = e.target.closest?.("button,a") && body.classList.contains("shown");
      if (onControl && (e.key === "Enter" || e.key === " ")) return reveal();
      // a key that wakes the screen does nothing else: no brake, no chart
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === "Escape" || auto) leave(); else reveal();
      return;
    }
    if (auto) leave(); else reveal();
  }
  for (const type of ["pointerdown", "pointermove", "keydown", "wheel"]) addEventListener(type, input, { capture: true, passive: type !== "keydown" });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && fullscreen) { fullscreen = false; leave(); } });
  button.onclick = () => on ? leave() : enter();
  $("autoWatch").onclick = () => { prefs.auto = !prefs.auto; store("skyward_watch_auto", prefs.auto ? "1" : "0"); label(); };
  $("nightDim").onclick = () => { prefs.night = !prefs.night; store("skyward_watch_night", prefs.night ? "1" : "0"); label(); dim(); };
  label();

  setInterval(() => {
    const now = performance.now();
    if (!on) {
      if (document.hidden || busy() || !underWay()) { touched = Math.max(touched, now - idle * 1000 + 1000); return; }
      if (prefs.auto && now - touched >= idle * 1000) enter(true);
      return;
    }
    if (!underWay()) return leave();
    write(); dim();
    const m = Math.floor((now - began) / 60000);
    if (m !== minute) {
      minute = m;
      drift(m, place);
      quiet.style.transform = "translate(" + place[0] + "px," + place[1] + "px)";
    }
    if (low && !phoneStep && now - began > 1800000) { phoneStep = true; smaller(1); }
  }, 1000);

  return {
    get on() { return on; },
    get fps() { return rate; },
    enter, leave, reveal,
    // Once for every frame of the display: is a picture due?
    tick(now) {
      if (!on) { lastTick = 0; return true; }
      // The frame after a picture tells how long it took when the graphics chip was the slow part.
      if (drawn) {
        const late = now - lastTick > pace.frame * 1.5 ? now - lastTick : 0, budget = 1000 / pace.fps;
        const seconds = Math.min(1, (now - drewAt) / 1000), step = care.feed(Math.max(cpu, late), budget, seconds, now / 1000);
        if (step) smaller(-step);
        drawn = false;
      }
      lastTick = now;
      pace.fps = battery && battery.charging === false ? 20 : 30;
      if (!pace.tick(now)) return false;
      drewAt = now;
      if (!countFrom) { countFrom = now; count = 0; }
      else if (++count && now - countFrom >= 3000) { rate = count * 1000 / (now - countFrom); countFrom = now; count = 0; }
      return true;
    },
    /* The turn of the head for this picture, in the ship's frame, and whether the cockpit is in front of it.
       `from` is where the head was when the watch began. */
    look(now, from) {
      const s = (now - began) / 1000;
      if (s < .1) { euler.setFromQuaternion(from); start[0] = euler.y; start[1] = euler.x; }
      viewAt(s, plan, dark);
      if (plan.rest) dark = swift();
      const still = calm.matches;
      wanted = plan.mix < .5 ? plan.from : plan.to;
      const at = (kind, out) => kind === "start" ? (out[0] = start[0], out[1] = start[1]) : aim(kind, out);
      let yaw, pitch;
      if (still) {
        // no turning: one view fades into the next
        at(shown === "start" ? "goal" : shown, a); yaw = a[0]; pitch = a[1];
      } else {
        at(plan.from, a); at(plan.to, b);
        yaw = a[0] + turn(a[0], b[0]) * plan.mix + plan.sweep;
        pitch = a[1] + (b[1] - a[1]) * plan.mix;
      }
      // The cockpit is only in front of the nose: it has no window to the back.
      cabinWanted = Math.abs(turn(0, yaw)) < .7 && Math.abs(pitch) < .5;
      if (!still) {
        yaw += .0055 * Math.sin(s * 2 * Math.PI / 90);
        pitch += .004 * Math.sin(s * 2 * Math.PI / 67);
      }
      euler.set(pitch, yaw, 0);
      return rotation.setFromEuler(euler);
    },
    cabin: () => cabin && cameraMode() === "cabin",
    // After each picture: keep it on top and let it fade when the next one is a different view.
    after(now) {
      if (on) { cpu = performance.now() - now; drawn = true; }
      if (fading) { fading = false; fade.classList.add("going"); }
      const change = cut || on && (cabin !== cabinWanted && cameraMode() === "cabin" || calm.matches && shown !== wanted);
      if (!change) { if (on) { cabin = cabinWanted; shown = wanted; } return; }
      if (fade.width !== canvas.width || fade.height !== canvas.height) { fade.width = canvas.width; fade.height = canvas.height; }
      fade.getContext("2d").drawImage(canvas, 0, 0);
      fade.classList.remove("going");
      fade.hidden = false;
      cabin = cabinWanted; shown = wanted; cut = false; fading = true;
    }
  };
}
