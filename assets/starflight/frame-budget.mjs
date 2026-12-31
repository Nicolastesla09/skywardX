// SKY-247. Long gaps while the tab is hidden are not a measure of drawing speed.
export function frameBudget() {
  let missed = 0, good = 0, limited = false;
  let waitingSince;
  return {
    // While a slow renderer waits on downloads or decoding, let the browser
    // service those tasks instead of immediately drawing the same terrain.
    // Never wait on a ready tile, a failed request, or a climb back out.
    yieldTerrain(orbit, now) {
      const g = orbit?.ground;
      if (!limited || !orbit?.on || orbit.climbing || !g?.world ||
          g.arrived?.length || (g.world.loaded && !g.jobs.size)) {
        waitingSince = undefined;
        return false;
      }
      if (waitingSince === undefined) waitingSince = now;
      if (now - waitingSince < 250) return true;
      waitingSince = undefined;
      return false;
    },
    get limited() { return limited; },
    sample(seconds) {
      missed = seconds >= .25 ? missed + 1 : 0;
      good = seconds > 0 && seconds < .034 ? good + 1 : 0;
      if (!limited && missed >= 3) { limited = true; return true; }
      if (limited && good >= 120) { limited = false; return true; }
      return false;
    }
  };
}
