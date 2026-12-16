import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SS = require("../app/astronomy/star-search.js");

// hip|hd|hr|gl|raDeg|decDeg|mag|distPc|spect|ci|proper|bf|var
const FIX = {
  v: "test",
  rows: [
    "32349|48915|2491|Gl 244A|101.287|-16.716|-1.44|2.64|A0m...|0.01|Sirius|9Alp CMa",
    "|||Gl 244B|101.288|-16.715|8.44|2.64|DA2|",
    "70890|||Gl 551|217.44|-62.679|11.01|1.3|M5Ve|1.81|Proxima Centauri||V645",
    "71681|128621|5460|Gl 559B|219.905|-60.838|1.35|1.35|K1V|0.9|Toliman|Alp2Cen",
    "21421|29139|1457|Gl 171.1A|68.98|16.509|0.87|20.4|K5III|1.54|Aldebaran|87Alp Tau|",
    "27989|39801|2061|Gl 224|88.793|7.407|0.45|152.7|M1-M2Ia-Iab|1.5|Betelgeuse|58Alp Ori|SRC",
    "74995|||Gl 581|229.86|-7.722|10.57|6.21|M5|1.6",
    "|||Gl 667C|259.75|-34.997|10.2|6.97|M2.5|",
    "113357|217014|8729|Gl 882|344.367|20.769|5.45|15.61|G5V|0.67|Helvetios|51    Peg",
    "108859|209458|||330.795|18.884|7.65|49.63|F8|0.58",
    "5|224705|||0.01|-40.591|8.55|257.7|G8III|0.9",
    "99||||1|1|9|||",
  ].join("\n"),
};

test("parseQuery: catalogue numbers in every spelling", () => {
  assert.deepEqual(SS.parseQuery("HD 209458"), { kind: "id", cat: "hd", num: 209458, comp: "" });
  assert.deepEqual(SS.parseQuery("hip71681"), { kind: "id", cat: "hip", num: 71681, comp: "" });
  assert.deepEqual(SS.parseQuery("HR 1713"), { kind: "id", cat: "hr", num: 1713, comp: "" });
  assert.deepEqual(SS.parseQuery("Gliese 581"), { kind: "id", cat: "gl", num: 581, comp: "" });
  assert.deepEqual(SS.parseQuery("GJ 667 C"), { kind: "id", cat: "gl", num: 667, comp: "c" });
  assert.deepEqual(SS.parseQuery("gl 244b"), { kind: "id", cat: "gl", num: 244, comp: "b" });
  assert.equal(SS.parseQuery("Sirius"), null);
  assert.equal(SS.parseQuery("NGC 224"), null);
  assert.equal(SS.parseQuery("hanh tinh"), null, "the word planet alone is not a star query");
});

test("parseQuery: property questions in Vietnamese and English", () => {
  const p = (q) => { const r = SS.parseQuery(q); return r && r.kind === "prop" ? r.prop : null; };
  assert.equal(p("sao gần nhất"), "nearest");
  assert.equal(p("nearest stars"), "nearest");
  assert.equal(p("Những ngôi sao sáng nhất"), "brightest");
  assert.equal(p("brightest star"), "brightest");
  assert.equal(p("sao khổng lồ đỏ"), "redgiant");
  assert.equal(p("red giants"), "redgiant");
  assert.equal(p("siêu khổng lồ"), "supergiant");
  assert.equal(p("sao lùn trắng"), "whitedwarf");
  assert.equal(p("white dwarf"), "whitedwarf");
  assert.equal(p("sao lùn đỏ"), "reddwarf");
  assert.equal(p("sao có hành tinh"), "exohost");
  assert.equal(p("exoplanet hosts"), "exohost");
  assert.equal(p("sao biến quang"), "variable");
  assert.equal(SS.parseQuery("sao gần nhất nhìn bằng mắt thường").naked, true);
});

test("spectInfo reads class and luminosity class", () => {
  assert.deepEqual(SS.spectInfo("K5III"), { cls: "K", lum: "III" });
  assert.deepEqual(SS.spectInfo("M5Ve"), { cls: "M", lum: "V" });
  assert.deepEqual(SS.spectInfo("K1.5IIIFe-0.5"), { cls: "K", lum: "III" });
  assert.deepEqual(SS.spectInfo("F5IV-V"), { cls: "F", lum: "IV" });
  assert.deepEqual(SS.spectInfo("M1-M2Ia-Iab"), { cls: "M", lum: "I" });
  assert.deepEqual(SS.spectInfo("dM5.5e"), { cls: "M", lum: "V" });
  assert.deepEqual(SS.spectInfo("sdM4"), { cls: "M", lum: "VI" });
  assert.deepEqual(SS.spectInfo("gK0"), { cls: "K", lum: "III" });
  assert.deepEqual(SS.spectInfo("DA2"), { cls: "D", lum: "" });
  assert.deepEqual(SS.spectInfo("A0m..."), { cls: "A", lum: "" });
  assert.deepEqual(SS.spectInfo(""), { cls: "", lum: "" });
});

test("build + lookup by number; components and missing numbers", () => {
  const I = SS.build(FIX);
  assert.equal(I.size, 12);
  const e = (cat, n, c) => { const i = SS.lookup(I, cat, n, c || ""); return i < 0 ? null : SS.entry(I, i); };
  assert.equal(e("hd", 48915).name, "Sirius");
  assert.equal(e("hip", 71681).name, "Toliman");
  assert.equal(e("hr", 5460).name, "Toliman");
  assert.equal(e("gl", 581).hip, 74995);
  assert.equal(e("gl", 667, "c").gl, "Gl 667C");
  assert.equal(e("gl", 667).gl, "Gl 667C", "a lone component answers the bare number");
  assert.equal(e("gl", 244).name, "Sirius", "the brightest component answers the bare number");
  assert.equal(e("gl", 244, "b").spect, "DA2");
  assert.equal(e("hd", 1), null);
  assert.equal(SS.lookup(I, "hip", 0), -1);
});

test("entry: names, designations, distance and absolute magnitude", () => {
  const I = SS.build(FIX);
  const sir = SS.entry(I, SS.lookup(I, "hip", 32349));
  assert.equal(sir.id, "NM:HIP32349");
  assert.deepEqual(sir.desig, ["HIP 32349", "HD 48915", "HR 2491", "Gl 244A"]);
  assert.ok(Math.abs(sir.distLy - 2.64 * 3.26156) < 1e-9);
  assert.ok(Math.abs(sir.absmag - (-1.44 - 5 * Math.log10(0.264))) < 1e-9);
  assert.equal(SS.entry(I, SS.lookup(I, "hd", 217014)).name, "Helvetios");
  assert.equal(SS.entry(I, SS.lookup(I, "hd", 209458)).name, "HD 209458");
  assert.equal(SS.entry(I, SS.lookup(I, "hd", 224705)).name, "HD 224705");
  const b = SS.entry(I, SS.lookup(I, "gl", 244, "b"));
  assert.equal(b.name, "Gl 244B");
  assert.match(b.id, /^HYG:/);
  assert.equal(SS.entry(I, 11).distLy, null, "no parallax, no distance");
  assert.equal(SS.entry(I, 11).absmag, null);
  assert.equal(SS.entry(I, 5).name, "Betelgeuse");
  assert.equal(SS.bfName("9Alp CMa"), "α CMa");
  assert.equal(SS.bfName("Alp2Cen"), "α² Cen");
  assert.equal(SS.bfName("51    Peg"), "51 Peg");
});

test("property queries rank and filter", () => {
  const I = SS.build(FIX);
  const names = (prop, o) => SS.query(I, prop, o).map((i) => SS.entry(I, i).name);
  assert.deepEqual(names("nearest").slice(0, 3), ["Proxima Centauri", "Toliman", "Sirius"]);
  assert.deepEqual(names("brightest").slice(0, 3), ["Sirius", "Betelgeuse", "Aldebaran"]);
  assert.deepEqual(names("redgiant"), ["Aldebaran"], "K/M of class III; a G giant is not red, a supergiant has its own list");
  assert.deepEqual(names("supergiant"), ["Betelgeuse"]);
  assert.deepEqual(names("whitedwarf"), ["Gl 244B"]);
  assert.deepEqual(names("reddwarf").slice(0, 3), ["Proxima Centauri", "Gl 581", "Gl 667C"]);
  assert.deepEqual(names("variable"), ["Betelgeuse", "Proxima Centauri"]);
  assert.deepEqual(names("exohost"), ["Proxima Centauri", "Gl 581", "Gl 667C", "Helvetios", "HD 209458"]);
  assert.deepEqual(names("nearest", { naked: true }), ["Toliman", "Sirius", "Helvetios", "Aldebaran", "Betelgeuse"]);
  assert.equal(SS.query(I, "nearest", { limit: 2 }).length, 2);
});

test("real HYG v4.1 index: famous numbers and properties", () => {
  const src = fs.readFileSync(new URL("../assets/catalog/stars-hyg.js", import.meta.url), "utf8");
  assert.match(src, /CC BY-SA 4\.0/);
  const ctx = {}; ctx.window = ctx; vm.runInNewContext(src, ctx);
  const I = SS.build(ctx.SkyHygIndex);
  assert.ok(I.size > 119000, "the whole catalogue");
  const nm = (q) => { const p = SS.parseQuery(q); const i = SS.lookup(I, p.cat, p.num, p.comp); return i < 0 ? null : SS.entry(I, i); };
  assert.equal(nm("HIP 71681").name, "Toliman");
  assert.equal(nm("HD 209458").hip, 108859);
  assert.equal(nm("HR 1713").name, "Rigel");
  assert.equal(nm("Gliese 581").hip, 74995);
  assert.equal(nm("GJ 1214").gl, "GJ 1214");
  assert.equal(nm("HD 48915").name, "Sirius");
  const top = (p) => SS.query(I, p, { limit: 5 }).map((i) => SS.entry(I, i).name);
  assert.equal(top("nearest")[0], "Proxima Centauri");
  assert.equal(top("brightest")[0], "Sirius");
  const rg = SS.query(I, "redgiant", { limit: 40 }).map((i) => SS.entry(I, i).name);
  assert.ok(rg.includes("Arcturus") && rg.includes("Aldebaran"), rg.join());
  const wd = SS.query(I, "whitedwarf", { limit: 10 }).map((i) => SS.entry(I, i).desig.join(" "));
  assert.ok(wd.some((d) => /Gl 244B/.test(d)), "Sirius B is a nearby white dwarf");
  const hosts = SS.query(I, "exohost", { limit: 100 });
  assert.equal(hosts.length, SS.EXO_HOSTS.length, "every curated planet host is in HYG");
  assert.ok(SS.query(I, "supergiant", { limit: 10 }).map((i) => SS.entry(I, i).name).includes("Rigel"));
});
