#!/usr/bin/env node
/* Lint for the curated story part files (v2 and v3 items). Usage:
 *   node tools/lint_stories.js [file ...]        default: the three parts in assets/catalog; extra files may be staged parts
 *   --words=min,max   vi word bounds per item (default 60,340)   --topic-words=220,340   --en-ratio=0.6,1.1 (en words / vi words)
 * Checks, per item: vi/en sentence arrays; every number token appears in `nums` with a [V], [D] or [R] tag; placeholders are declared
 * in `live`; `secs` (v3) are ascending, start at 0 and stay inside the array; no undefined/NaN/null; diacritics sanity; planets use the app names.
 * Exit code 1 when any problem is found. Exported: lintItem(key, item, opts) -> [problem strings]. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const PLACE = new Set(["lightTime", "distLy", "yearLeft", "distMly", "maxAlt", "city", "lgCount", "galCount", "v1Light", "mag", "conVi", "distAU"]);
const NUM_RE = /(?<![A-Za-z\d.,])\d[\d.,]*\d|(?<![A-Za-z\d])\d(?![\d])/g;
function normTok(tok, lang) {
  let t = tok;
  if (lang === "vi") { if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); else t = t.replace(",", "."); }
  else t = t.replace(/(?<=\d),(?=\d{3}(\D|$))/g, "");
  return t;
}
function lintItem(key, it, o) {
  o = o || {};
  const bad = [], isTopic = !!o.topic;
  ["vi", "en"].forEach((lang) => {
    const arr = it[lang];
    if (!Array.isArray(arr) || arr.length < 4) { bad.push(key + "/" + lang + ": needs an array of at least 4 sentences"); return; }
    const text = arr.join(" "), words = text.split(/\s+/).filter(Boolean).length;
    const [lo, hi] = isTopic ? (o.topicWords || [220, 340]) : (o.words || [60, 340]);
    const f = lang === "vi" ? 1 : (o.enRatio ? o.enRatio[0] : 0.6), g = lang === "vi" ? 1 : (o.enRatio ? o.enRatio[1] : 1.1);
    if (lang === "vi" && (words < lo || words > hi)) bad.push(key + "/vi: " + words + " words outside " + lo + "-" + hi);
    if (lang === "en") { const vw = (it.vi || []).join(" ").split(/\s+/).filter(Boolean).length; if (vw && (words < vw * f * 0.8 || words > vw * g * 1.5)) bad.push(key + "/en: " + words + " words vs " + vw + " in vi"); }
    const stripped = text.replace(/\{[A-Za-z]+\}/g, " ");
    (stripped.match(NUM_RE) || []).forEach((tok) => { const n = normTok(tok, lang); if (!it.nums || !(n in it.nums)) bad.push(key + "/" + lang + ": number " + tok + " is not in nums"); });
    arr.forEach((s) => {
      if (s.length > 420) bad.push(key + "/" + lang + ": sentence longer than 420 characters");
      if (/undefined|NaN|\bnull\b/.test(s)) bad.push(key + "/" + lang + ": undefined/NaN/null in a sentence");
    });
    (text.match(/\{([A-Za-z]+)\}/g) || []).forEach((p) => { const n = p.slice(1, -1); if (!PLACE.has(n)) bad.push(key + "/" + lang + ": unknown placeholder " + n); else if (!(it.live || []).includes(n)) bad.push(key + "/" + lang + ": placeholder " + n + " is not declared in live"); });
    if (lang === "vi" && /\b(Sao Hoa|Sao Moc|Sao Tho|Mat Troi|Mat Trang)\b/.test(text)) bad.push(key + ": Vietnamese text lost its diacritics");
    const st = it.secs && it.secs[lang];
    if (it.secs) {
      if (!Array.isArray(st) || st[0] !== 0) bad.push(key + "/" + lang + ": secs must start at 0");
      else for (let i = 1; i < st.length; i++) if (!(st[i] > st[i - 1]) || st[i] >= arr.length) bad.push(key + "/" + lang + ": secs not ascending or out of range");
    }
  });
  Object.keys(it.nums || {}).forEach((n) => { if (!/\[(V|D|R)(\/[VDR])?\b[^\]]*\]|\[(V|D|R)\]/.test(it.nums[n])) bad.push(key + ": nums[" + n + "] lacks a [V], [D] or [R] tag"); });
  (it.live || []).forEach((p) => { if (!PLACE.has(p)) bad.push(key + ": live lists an unknown placeholder " + p); });
  return bad;
}
function lintFiles(files, o) {
  const problems = [];
  files.forEach((f) => {
    const win = { SkyStoriesParts: [] };
    new Function("window", fs.readFileSync(f, "utf8"))(win);
    win.SkyStoriesParts.forEach((p) => {
      Object.keys(p.items || {}).forEach((k) => lintItem(k, p.items[k], o).forEach((x) => problems.push(path.basename(f) + ": " + x)));
      Object.keys(p.topics || {}).forEach((k) => lintItem("topic:" + k, p.topics[k], Object.assign({}, o, { topic: true })).forEach((x) => problems.push(path.basename(f) + ": " + x)));
    });
  });
  return problems;
}
module.exports = { lintItem, lintFiles, NUM_RE };
if (require.main === module) {
  const args = process.argv.slice(2), o = {};
  const files = args.filter((a) => !a.startsWith("--"));
  args.forEach((a) => { let m; if ((m = /^--words=(\d+),(\d+)$/.exec(a))) o.words = [+m[1], +m[2]]; if ((m = /^--topic-words=(\d+),(\d+)$/.exec(a))) o.topicWords = [+m[1], +m[2]]; });
  const list = files.length ? files : ["stories.js", "stories-stars.js", "stories-deep.js"].map((f) => path.join(ROOT, "assets", "catalog", f));
  const p = lintFiles(list, o);
  p.forEach((x) => console.log("LINT " + x));
  console.log(p.length ? p.length + " problem(s)" : "lint ok");
  process.exit(p.length ? 1 : 0);
}
