# SKY-233 Drag to seek and playback speed (Lab stories and films)

**Asked by the owner:** drag smoothly through a video; a speed button like YouTube's.

**Files:** `assets/lab/narration.js`, `assets/lab/lab.js`, `assets/lab/story.css`, `lab.html`, `assets/films/player.js`, `assets/films/story-time.js`, `films.html`, `tests/`, `tests/e2e/app.e2e.mjs`.

## Decisions
1. **Speeds** 0.5, 0.75, 1, 1.25, 1.5, 2. A button `#nar-rate` in the bar shows the current one ("1×", "1,25×" in Vietnamese). It opens a small menu (`role="menu"`, items `menuitemradio`, 44 px high, Escape and a tap outside close it). Remembered in `localStorage` `skyward_play_rate_v1`, shared by Lab and films; anything not in the list reads as 1.
2. **Engine** (`createEngine`): `setRate(r)`, `state.rate`. It scales the voice (`u.rate` = base × r, clamped 0.1 to 10), the reading timer, both gaps and the watchdog. While a sentence runs, a change speaks that sentence again at the new speed; paused stays paused.
3. **Time line of the Lab** is pure and tested in node: from the script and the mode, every sentence part gets an estimated share of seconds (reading time plus gap). `timeline(script, mode)` returns `{ total, parts: [{index, line, part, a, b}] }`; `find(tl, seconds)`. Engine: `position()` returns seconds, moving on smoothly inside a sentence and never past its end nor backwards within it; `goTo(index, line, part)`.
4. **Lab bar** becomes one slider: `#nar-progress` keeps one segment per chapter, their widths in proportion to chapter length, filled continuously (requestAnimationFrame, no text layout per frame), with a thumb. Pointer: press anywhere on it (44 px high zone) and drag; the thumb follows the finger with no lag, `touch-action:none`, pointer capture. While dragging: the voice is silent, the caption shows chapter title and the sentence under the finger, the scene follows (`onChapter` when the chapter changes, at most once per 120 ms). On release the story goes on from that sentence, or stays paused if it was paused. `pointercancel` returns to where it was. Keyboard: `role="slider"`, arrows 5 s, Home, End, `aria-valuetext` = chapter title and time.
5. **It works while the controls are faded** (full view, `body.idle`): touching the thin line wakes the controls and starts the drag in the same gesture. A touch elsewhere behaves as before (drag turns the camera, a tap shows or hides).
6. **Films**: speed multiplies film time without the story; with the story the engine's rate sets the pace and `follower` / `pace` learning count the rate in. `S.s` (gas, seas) also follows the rate. The existing `#seek` stays; make the drag smooth (`step` fine enough, thumb 44 px zone, works while idle as in 5) and show the time and chapter while dragging.
7. Small screens: the bar gets one more button. At 320, 360 and 384 px width no button is under 44 px, none is cut off or wrapped onto a second line, nothing overlaps.
8. No sound of the voice while dragging, no burst of `speechSynthesis.speak` calls: at most one per release.

## Tests
- node: `timeline` sums and order; `position` is monotonic, keeps still while paused, scales with the rate; `setRate` scales timers with fake time; a change of rate keeps the sentence; a bad stored rate reads as 1; film time at 2× is twice as fast, both with and without the story.
- e2e `SKY-233` at 384×677 (touch), 773×337 (touch), 1366×768 (mouse), for `lab.html?exp=ship&station=anatomy` and one film: real drag along the bar moves it monotonically under the pointer (within 6 px), scene and caption change during the drag, playing goes on from there; drag starting while idle works; speed menu; the speed survives a reload; a drag on the scene still turns the camera; no page error.
- Existing Lab, film and story tests stay green.
