// SKY-245. The pace of time on a voyage: ×1, ×10, ×100 … The ship's physics is the law of the road as it is (voyage.mjs);
// more of the road simply goes by in one second of yours. This module only decides how fast; Flight.hasten() moves.
export const TEASE = 1.0;          // s: about how long the pace takes to change
const LEAST = 10;                  // s of your time: the fastest gear still leaves this much of what is left
const EASE = 3;                    // s: close to a turn or an arrival the pace is 1 + left / EASE
const TURNING = 60, SEEN = 5;      // the ship takes 60 s of its own to turn over (navigation.mjs); you see it in 5

// The gears a voyage with `left` seconds to go offers.
export function gears(left) {
  const out = [1];
  for (let g = 10; g * LEAST <= left; g *= 10) out.push(g);
  return out;
}

// The most the pace may be at this point of the course: it gives way before the half-way turn and before the goal,
// so that both are seen and never jumped over.
export function limit(c) {
  const left = Math.max(0, c.seconds - c.t);
  let most = 1 + left / EASE;
  if (c.mode === "real") {
    const turn = c.seconds / 2;
    if (c.t < turn) most = Math.min(most, 1 + (turn - c.t) / EASE);
    else if (c.t < turn + TURNING) most = Math.min(most, 1 + TURNING / SEEN);
  }
  return Math.max(1, most);
}

export class Pace {
  constructor() { this.stop(); }
  // Back to ×1 at once: the page is hidden, the voyage is over, someone else steers.
  stop() { this.want = 1; this.now = 1; }
  // The gear in use for this course: the wish, as long as what is left still allows it.
  gear(c) {
    const offered = gears(c.seconds - c.t);
    return offered.filter(g => g <= this.want).at(-1);
  }
  set(want, c) {
    this.want = gears(c.seconds - c.t).filter(g => g <= want).at(-1) || 1;
    return this.want;
  }
  // One gear up; above the highest, back to ×1.
  up(c) {
    const offered = gears(c.seconds - c.t), next = offered[offered.indexOf(this.gear(c)) + 1];
    return this.want = next || 1;
  }
  down(c) {
    const offered = gears(c.seconds - c.t);
    return this.want = offered[Math.max(0, offered.indexOf(this.gear(c)) - 1)];
  }
  /* The pace for a frame of dt seconds: it goes to the wish on a logarithmic scale (so ×1 to ×1000 feels as even as
     ×1 to ×10) and never above the limit. 1 means: as the clock goes. */
  step(c, dt) {
    const k = 1 - Math.exp(-Math.max(0, dt) * 4 / TEASE);
    this.now = Math.exp(Math.log(this.now) + (Math.log(this.want) - Math.log(this.now)) * k);
    if (Math.abs(this.now / this.want - 1) < .005) this.now = this.want;
    return Math.max(1, Math.min(this.now, limit(c)));
  }
}
