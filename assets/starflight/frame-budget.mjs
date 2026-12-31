// SKY-247. Long gaps while the tab is hidden are not a measure of drawing speed.
export function frameBudget() {
  let missed = 0, good = 0, limited = false;
  return {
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
