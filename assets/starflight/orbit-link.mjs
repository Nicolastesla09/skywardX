// SKY-246. An orbit is a view of a fixed track, never a copy of a voyage.
import { WORLDS } from "./orbit.mjs";

export function orbitLink(base, body, angle, look, ms) {
  if (!base || !Object.hasOwn(WORLDS, body)) return "";
  const url = new URL("starflight.html", base);
  const turn = (((angle / (2 * Math.PI)) % 1 + 1) % 1).toFixed(9);
  url.search = new URLSearchParams({
    low: body, turn: turn === "1.000000000" ? "0" : turn,
    look: look.map(n => n.toFixed(7)).join(","), t: String(ms)
  });
  return url.href;
}

export function readOrbitLink(q) {
  const body = q.get("low"), turn = q.get("turn"), raw = q.get("look"), stamp = q.get("t");
  if (!Object.hasOwn(WORLDS, body) || !/^0(?:\.\d{1,9})?$/.test(turn)) return null;
  if (!/^\d{12,13}$/.test(stamp) || +stamp < Date.UTC(2000, 0, 1) || +stamp >= Date.UTC(2101, 0, 1)) return null;
  const parts = raw?.split(",");
  if (parts?.length !== 4 || !parts.every(n => /^-?[01](?:\.\d{1,7})?$/.test(n))) return null;
  const look = parts.map(Number);
  if (Math.abs(Math.hypot(...look) - 1) > 1e-6) return null;
  return { body, turn: +turn, look, ms: +stamp };
}

// Use a separate, read-only flight. No save, import, logbook, or account sync in this view.
export async function previewOrbit({ shared, view, orbit, ship, list, lang, t }) {
  const $ = id => document.getElementById(id);
  const target = list.find(p => p.id === shared.body);
  ship.arrive(target);
  const look = new THREE.Quaternion().fromArray(shared.look).normalize();
  document.body.classList.add("orbit-preview");
  $("location").textContent = target.name[lang];
  $("mode").textContent = t("Quỹ đạo được chia sẻ", "Shared orbit");
  $("back").href = "./starflight.html?lang=" + lang;
  $("back").ariaLabel = t("Về tàu của tôi", "Return to my ship");
  if (!await orbit.enter({ instant: true })) {
    $("loading").textContent = t("Không tải được địa hình.", "Could not load the terrain.");
    $("loading").append($("back"));
    return;
  }
  window.addEventListener("resize", view.resize);
  let panelAt = -Infinity;
  function frame(now) {
    if (view.yieldTerrain()) { requestAnimationFrame(frame); return; }
    view.draw(0, 0, look, shared.ms);
    if (now - panelAt >= 250) { orbit.panel(); panelAt = now; }
    if (orbit.ground.covered) $("loading").hidden = true;
    else if (orbit.ground.settled || orbit.ground.world?.failed.size) {
      $("loading").textContent = t("Thiếu dữ liệu địa hình.", "Terrain data missing.");
      $("loading").append($("back"));
      return;
    }
    requestAnimationFrame(frame);
  }
  frame(performance.now());
}
