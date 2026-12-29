// SKY-195: Build profiles ("core" default vs "full" archive).
// "core" keeps astronomy, cosmos, planets, nebula flight, physics lab, films, starflight (orbital + warp jump),
// Tử Vi, news and accounts — while excluding heavy surface terrain exploration (explore.html, assets/explore/data/*),
// Journey chapters (journey.html, assets/journey/*), Point Nemo launch / Akasha living-hull extras, and the removed
// glowing AI assistant orb stylesheet. Every excluded file stays in git under the "full" profile.

export const FULL_ONLY_PAGES = ["explore.html", "journey.html"];

const CORE_PAGES = [
  "index.html",
  "refresh.html",
  "feedback.html",
  "starflight.html",
  "films.html",
  "lab.html",
  "nebula.html",
  "404.html",
];

// Minimal explore modules & lunar DEM patches kept in "core" for starflight.html and lab.html.
export const CORE_EXPLORE_KEEP = new Set([
  "jump.js",
  "sound.js",
  "tilt.js",
  "copilot.js",
  "data/p_apollo11.bin",
  "data/p_apollo11.webp",
  "data/p_tycho.bin",
  "data/p_tycho.webp",
  "data/p_copernicus.bin",
  "data/p_copernicus.webp",
  // SKY-226: the heights of the Earth through the ages, read by assets/films/globe.js (films "earth" and "sun")
  ...[0, 50, 66, 100, 150, 250, 300, 540].map((age) => `data/earth${age}_h.bin`),
]);

// Standalone Point Nemo launch & Akasha living-hull inspection extras stay archived under "full".
// Shared Point Nemo 3D scene modules (~86 KB) are kept in "core" for lab.html's Point Nemo satellite launch.
export const FULL_ONLY_STARFLIGHT = new Set([
  "launch.mjs",
  "inspection.mjs",
]);

export function resolveProfile(env = process.env) {
  const raw = String((env && env.SKYWARD_BUILD_PROFILE) || "core").trim().toLowerCase();
  if (raw !== "core" && raw !== "full") {
    throw Error(`Unknown SKYWARD_BUILD_PROFILE: ${raw} (expected "core" or "full")`);
  }
  return raw;
}

export function pagesForProfile(profile = "core") {
  const p = profile === "full" ? "full" : "core";
  return p === "full" ? [...CORE_PAGES, ...FULL_ONLY_PAGES] : [...CORE_PAGES];
}

// Extract path relative to the assets/ root (e.g. "explore/data/mars_h.bin"), or null if not inside assets/.
function assetRelPath(srcPath) {
  const norm = String(srcPath || "").replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/assets/");
  if (idx >= 0) return norm.slice(idx + "/assets/".length);
  if (norm.startsWith("assets/")) return norm.slice("assets/".length);
  return null;
}

export function includeAsset(srcPath, profile = "core", { isMobile = false } = {}) {
  const rel = assetRelPath(srcPath);
  if (rel === null || rel === "") return true;

  if (isMobile) {
    // SKY-115: ~60 MB of recorded stories stay on the site and are streamed.
    if (/^audio\/stories\/.*\.mp3$/.test(rel)) return false;
    // SKY-132: large -l DSO photos stay on the site too.
    if (/^dso\/.*-l\.webp$/.test(rel)) return false;
  }

  if (profile === "full") return true;

  // Exclude Journey chapters (dinosaurs 66Ma, Green Antarctica, Hollow Earth).
  if (rel === "journey" || rel.startsWith("journey/")) return false;

  // Exclude removed glowing AI assistant orb CSS.
  if (rel === "assistant-orb.css") return false;

  // Exclude surface terrain exploration except jump/sound/tilt/copilot shared with Starflight.
  if (rel.startsWith("explore/")) {
    const sub = rel.slice("explore/".length);
    // a folder is copied when something in it is kept: cpSync never looks inside a refused one
    return CORE_EXPLORE_KEEP.has(sub) || [...CORE_EXPLORE_KEEP].some((kept) => kept.startsWith(sub + "/"));
  }

  // Exclude Point Nemo launch sequence & Akasha living-hull modules.
  if (rel.startsWith("starflight/")) {
    const sub = rel.slice("starflight/".length);
    if (FULL_ONLY_STARFLIGHT.has(sub)) return false;
  }

  return true;
}
