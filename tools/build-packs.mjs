// SKY-239: writes assets/packs.json, the list of the large files with their hashes, grouped into the packs a person
// can keep for use without a network. Run it after any change in those folders: node tools/build-packs.mjs
// (tests/packs.test.mjs fails when the list is out of date). New worlds and star folders are picked up by themselves.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const ROOT = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT));
const walk = (dir) => !existsSync(new URL(dir, ROOT)) ? [] : readdirSync(new URL(dir, ROOT), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(dir + e.name + "/") : /\.(js|md)$/.test(e.name) ? [] : [dir + e.name])
  .sort();

/* the page and what it names; a kept pack needs these too, and the service worker holds them over a release */
const refs = (page) => [page, ...[...read(page).toString().matchAll(/(?:src|href)="\.\/((?:app|assets)\/[^"?#]+\.(?:js|css))"/g)].map((m) => m[1])];
const FILM_CODE = () => [...refs("films.html"), "assets/stars/hip7.bin", ...["universe", "earth", "sun", "collide"].map((f) => `assets/films/${f}.webp`)];
/* the Earth film and the Sun film draw globes from these, which are not large enough to be packs of their own */
const GLOBES = () => ["assets/planets/earth_day_2k.webp", "assets/planets/earth_night_2k.webp", "assets/planets/moon_2k.jpg",
  ...[0, 50, 66, 100, 150, 250, 300, 540].map((a) => `assets/explore/data/earth${a}_h.bin`)];
const LAB_CODE = () => [...refs("lab.html"), ...readdirSync(new URL("assets/lab/ship/", ROOT)).filter((f) => f.endsWith(".js")).map((f) => "assets/lab/ship/" + f),
  ...readdirSync(new URL("assets/lab/ship/story/", ROOT)).filter((f) => f.endsWith(".js")).map((f) => "assets/lab/ship/story/" + f), "assets/stars/hip7.bin"];

const WORLDS = { moon: ["Mặt Trăng", "the Moon"], mars: ["Sao Hỏa", "Mars"], mercury: ["Sao Thủy", "Mercury"], earth: ["Trái Đất", "Earth"], pluto: ["Sao Diêm Vương", "Pluto"],
  io: ["Io", "Io"], europa: ["Europa", "Europa"], ganymede: ["Ganymede", "Ganymede"], callisto: ["Callisto", "Callisto"], titan: ["Titan", "Titan"], enceladus: ["Enceladus", "Enceladus"],
  triton: ["Triton", "Triton"], charon: ["Charon", "Charon"], ceres: ["Ceres", "Ceres"] };

export function packList() {
  const films = walk("assets/films/data/"), taken = new Set();
  const take = (list, re) => list.filter((f) => !taken.has(f) && re.test(f.slice(f.lastIndexOf("/") + 1))).map((f) => (taken.add(f), f));
  const need = ["films-common"];
  const pack = (id, vi, en, files, more = {}) => ({ id, vi, en, files, ...more });
  const list = [
    pack("films-common", "Phần dùng chung của các phim", "Shared by the films", take(films, /^(sky_|earth-models|earth-rocks)/), { shared: true }),
    pack("film-universe", "Phim Vũ trụ", "Film: the Universe", take(films, /^(universe|cmb)/), { need, code: FILM_CODE() }),
    pack("film-earth", "Phim Trái Đất", "Film: the Earth", take(films, /^(earth|moon)/), { need, code: [...FILM_CODE(), ...GLOBES()] }),
    pack("film-sun", "Phim Mặt Trời", "Film: the Sun", take(films, /^(sun|nebula-sun)/), { need, code: [...FILM_CODE(), ...GLOBES()] }),
    pack("film-collide", "Phim hai thiên hà va chạm", "Film: galaxies collide", take(films, /^collide/), { need, code: FILM_CODE() }),
    pack("lab", "Cảnh trong phòng thí nghiệm", "Lab scenes", take(films, /^lab-/), { need, code: LAB_CODE() }),
    pack("workshop", "Xưởng tàu vũ trụ", "Spacecraft workshop", walk("assets/lab/ship/data/"), { code: LAB_CODE() }),
    pack("voice-vi", "Giọng đọc tiếng Việt", "Vietnamese story voice", walk("assets/audio/stories/").filter((f) => /\/vi-[^/]*\.mp3$/.test(f))),
    pack("voice-en", "Giọng đọc tiếng Anh", "English story voice", walk("assets/audio/stories/").filter((f) => /\/en-[^/]*\.mp3$/.test(f))),
  ];
  // a film file no rule named would be kept by no pack: put it with the shared ones
  list[0].files.push(...films.filter((f) => !taken.has(f)));
  const surfaces = walk("assets/surface/");
  for (const world of [...new Set(surfaces.map((f) => f.split("/")[2]))]) {
    const [vi, en] = WORLDS[world.toLowerCase()] || [world, world];
    list.push(pack("surface-" + world, "Bề mặt " + vi + " nhìn gần", "Close-up ground of " + en, surfaces.filter((f) => f.startsWith(`assets/surface/${world}/`))));
  }
  const gaia = walk("assets/stars/gaia/");
  if (gaia.length) list.push(pack("stars-far", "Sao ở xa", "Far stars", gaia));
  return list.filter((p) => p.files.length);
}

export function buildPacks() {
  const packs = packList().map((p) => {
    const dirs = {};
    for (const file of p.files.sort()) {
      const cut = file.lastIndexOf("/") + 1, body = read(file);
      const row = [file.slice(cut), createHash("sha256").update(body).digest("hex").slice(0, 8), body.length.toString(36)].join(",");
      (dirs[file.slice(0, cut)] ||= []).push(row);
    }
    for (const d in dirs) dirs[d] = dirs[d].join(";");
    return { id: p.id, vi: p.vi, en: p.en, ...(p.need && { need: p.need }), ...(p.code && { code: p.code }), ...(p.shared && { shared: 1 }), f: dirs };
  });
  return `{"v":1,"packs":[\n${packs.map((p) => JSON.stringify(p)).join(",\n")}\n]}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = buildPacks();
  writeFileSync(new URL("assets/packs.json", ROOT), text);
  for (const p of JSON.parse(text).packs) {
    const rows = Object.values(p.f).flatMap((s) => s.split(";"));
    console.log(p.id.padEnd(16), String(rows.length).padStart(5), "files", (rows.reduce((s, r) => s + parseInt(r.split(",")[2], 36), 0) / 1e6).toFixed(1).padStart(6), "MB");
  }
  console.log("assets/packs.json", (text.length / 1024).toFixed(0), "KB");
}
