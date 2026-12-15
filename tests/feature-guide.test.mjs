import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const G = require("../app/ui/feature-guide.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../app/localization/i18n-v32.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

const IDS = ["sky", "time", "layers", "cockpit", "orbit", "system",
  "lab-spectrum", "lab-relativity", "lab-bh", "lab-media", "via", "tuvi", "profile", "settings"];

test("every feature has a short guide in Vietnamese and English", () => {
  assert.deepEqual(G.ids(), IDS);
  for (const id of IDS) {
    for (const lang of ["vi", "en"]) {
      const s = G.sentences(id, lang);
      assert.ok(s.length >= 4 && s.length <= 7, `${id}/${lang}: 4–7 sentences, got ${s.length}`);
      for (const line of s) assert.match(line, /[.!?]$/, `${id}/${lang}: "${line}" ends a sentence`);
      const sec = G.estimateSec(id, lang);
      assert.ok(sec >= 15 && sec <= 60, `${id}/${lang}: ~15–60 s, got ${sec}`);
      assert.ok(G.title(id, lang).length > 2);
    }
  }
});

test("labels a guide quotes exist in the app, so the guide matches the screen", () => {
  for (const id of IDS) {
    for (const lang of ["vi", "en"]) {
      for (const line of G.sentences(id, lang)) {
        for (const m of line.matchAll(/“([^”]+)”/g)) {
          assert.ok(html.includes(m[1]) || i18n.includes(m[1]), `${id}/${lang}: label “${m[1]}” not found in the app`);
        }
      }
    }
  }
});

test("unknown language falls back to Vietnamese; unknown id is empty", () => {
  assert.deepEqual(G.sentences("sky", "fr"), G.sentences("sky", "vi"));
  assert.deepEqual(G.sentences("nope", "vi"), []);
  assert.equal(G.title("nope", "vi"), "");
});

test("spoken text drops quote marks and reads symbols as words", () => {
  assert.equal(G.speakable("Bấm “Lưới 4×4”.", "vi"), "Bấm Lưới 4 nhân 4.");
  assert.equal(G.speakable("Tap “4×4 Grid”.", "en"), "Tap 4 by 4 Grid.");
  for (const id of IDS) for (const lang of ["vi", "en"]) {
    for (const line of G.speakSentences(id, lang)) assert.doesNotMatch(line, /[“”×β*]/, `${id}/${lang}: ${line}`);
  }
});

test("context maps the screen the user is on to one guide", () => {
  const c = (o) => G.contextId({ tab: "sky", skyMode: "globe3d", ...o });
  assert.equal(c({}), "sky");
  assert.equal(c({ skyMode: "dome2d" }), "sky");
  assert.equal(c({ skyMode: "cockpit3d" }), "cockpit");
  assert.equal(c({ skyMode: "orbit3d" }), "orbit");
  assert.equal(c({ skyMode: "system3d" }), "system");
  assert.equal(c({ timeOpen: true }), "time");
  assert.equal(c({ toolsOpen: true }), "layers");
  assert.equal(c({ labOpen: true, labTab: "bh" }), "lab-bh");
  assert.equal(c({ labOpen: true, labTab: "media", timeOpen: true }), "lab-media", "the lab sheet wins over panels behind it");
  assert.equal(c({ labOpen: true, labTab: "weird" }), "lab-spectrum");
  for (const tab of ["via", "tuvi", "profile", "settings"]) assert.equal(G.contextId({ tab, labOpen: true }), tab);
  assert.equal(G.contextId({ tab: "unknown" }), "");
  assert.equal(G.contextId(null), "");
});

test("offer once per feature, never when turned off", () => {
  let st = G.parsePrefs(null);
  assert.deepEqual(st, { offers: true, seen: [], muted: false, hideText: false });
  assert.equal(G.shouldOffer("sky", st), true);
  st = G.markSeen(st, "sky");
  assert.equal(G.shouldOffer("sky", st), false);
  assert.equal(G.shouldOffer("via", st), true);
  assert.equal(G.markSeen(st, "sky"), st, "marking twice keeps the same state");
  assert.equal(G.shouldOffer("", st), false);
  assert.equal(G.shouldOffer("via", { ...st, offers: false }), false);
  assert.deepEqual(G.parsePrefs(G.serializePrefs(st)), st);
});

test("stored prefs are validated, not trusted", () => {
  const d = { muted: false, hideText: false };
  assert.deepEqual(G.parsePrefs("{not json"), { offers: true, seen: [], ...d });
  assert.deepEqual(G.parsePrefs(JSON.stringify({ offers: "no", seen: ["sky", 5, "<img>", "sky"] })), { offers: true, seen: ["sky"], ...d });
  assert.deepEqual(G.parsePrefs(JSON.stringify({ offers: false, seen: "sky", muted: "yes" })), { offers: false, seen: [], ...d });
  assert.deepEqual(G.parsePrefs(JSON.stringify({ muted: true, hideText: true })), { offers: true, seen: [], muted: true, hideText: false }, "muted and hidden text together would leave nothing: text wins");
});

test("app wiring: module loaded, cached offline, buttons point at real guides", () => {
  assert.match(html, /<script src="\.\/app\/ui\/feature-guide\.js"><\/script>/);
  assert.ok(sw.includes("./app/ui/feature-guide.js"));
  const ids = [...html.matchAll(/data-guide="([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 4, "guide buttons placed on screens");
  for (const id of ids) assert.ok(id === "auto" || IDS.includes(id), id);
  assert.ok(html.includes('id="guide-offer"') && html.includes('id="guide-bar"') && html.includes('id="guide-settings"'));
});

test("listen modes: mute keeps the text, hiding text keeps the voice, never both", () => {
  let p = G.parsePrefs(null);
  p = G.setListenMode(p, "muted");
  assert.deepEqual([p.muted, p.hideText], [true, false]);
  p = G.setListenMode(p, "hideText");
  assert.deepEqual([p.muted, p.hideText], [false, true], "hiding text turns the voice back on");
  p = G.setListenMode(p, "both");
  assert.deepEqual([p.muted, p.hideText], [false, false]);
  assert.deepEqual(G.parsePrefs(G.serializePrefs(G.setListenMode(p, "muted"))).muted, true);
});
