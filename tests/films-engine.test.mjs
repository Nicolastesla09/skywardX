/* SKY-227: the pure parts of the films' engine: how good the machine is, which file it gets, what a volume holds. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const load = (f) => { const m = { exports: {} }; new Function("module", "window", readFileSync(new URL("../" + f, import.meta.url), "utf8"))(m, undefined); return m.exports; };
const H = load("assets/films/hd.js");
const phone = { gpu: "Adreno (TM) 740", maxTex: 16384, memory: 8, touch: true };

test("SKY-227: a good phone is tier 1, not the weak look; weak GPUs and little memory stay at 0; a computer is 2", () => {
  for (const gpu of ["Adreno (TM) 740", "Mali-G715-Immortalis MC11", "Apple GPU", "Adreno (TM) 619"]) assert.equal(H.baseTier({ ...phone, gpu }), 1, gpu);
  assert.equal(H.baseTier({ ...phone, memory: undefined }), 1);
  for (const gpu of ["Mali-G52 MC2", "Adreno (TM) 506", "Adreno (TM) 610", "Mali-T830", "PowerVR Rogue GE8320", "Google SwiftShader"]) assert.equal(H.baseTier({ ...phone, gpu }), 0, gpu);
  assert.equal(H.baseTier({ ...phone, memory: 3 }), 0);
  assert.equal(H.baseTier({ ...phone, maxTex: 2048 }), 0);
  assert.equal(H.baseTier({ gpu: "NVIDIA GeForce RTX 3060", maxTex: 32768, memory: 8, touch: false }), 2);
  assert.equal(H.baseTier({ gpu: "Intel(R) HD Graphics 4000", maxTex: 16384, memory: 8, touch: false }), 1);
});

test("SKY-227: ?tier and ?low force the tier and leave the memory alone", () => {
  assert.equal(H.chooseTier(phone, null, { tier: "2" }).tier, 2);
  assert.equal(H.chooseTier(phone, { fails: 3, skip: 2 }, { low: "" }).tier, 0);
  assert.equal(H.chooseTier(phone, { fails: 3, skip: 2 }, { low: "" }).mem.skip, 2);
  assert.equal(H.chooseTier(phone, null, { tier: "9" }).tier, 1);
});

test("SKY-227: a step down is remembered, and the higher tier is tried again later", () => {
  let mem = H.remember(undefined, false);
  assert.equal(H.chooseTier(phone, mem, {}).tier, 1); // one bad run: try again at once
  mem = H.remember(mem, false);
  const first = H.chooseTier(phone, mem, {});
  assert.equal(first.tier, 0);
  assert.equal(H.chooseTier(phone, first.mem, {}).tier, 1); // then up again
  assert.deepEqual(H.remember(mem, true), { fails: 0, skip: 0 });
});

test("SKY-227: the picture file follows the tier, the texture limit and what exists", () => {
  assert.deepEqual([0, 1, 2].map((t) => H.mapSize(t, 16384)), ["2k", "4k", "8k"]);
  assert.equal(H.mapSize(2, 4096), "4k");
  assert.equal(H.mapSize(2, 16384, ["2k", "4k"]), "4k");
  assert.equal(H.mapSize(1, 16384, ["2k"]), "2k");
});

test("SKY-227: a volume's header is checked against its bytes", () => {
  assert.deepEqual(H.volumeHeader({ size: 64, channels: 1 }, 64 ** 3).size, [64, 64, 64]);
  assert.equal(H.volumeHeader({ size: [4, 8, 2], channels: 4, type: "half", scale: 2 }, 4 * 8 * 2 * 4 * 2).scale, 2);
  assert.throws(() => H.volumeHeader({ size: 64, channels: 1 }, 10));
  assert.throws(() => H.volumeHeader({ size: 64, channels: 3 }));
  assert.throws(() => H.volumeHeader({ size: 0 }));
});

test("SKY-227: the plain-JS unpacker gives back what gzip packed", () => {
  const data = new Uint8Array(200000);
  for (let i = 0; i < data.length; i++) data[i] = i < 90000 ? (i % 251) ^ (i >> 9) : i < 140000 ? 7 : Math.imul(i, 2654435761) >>> 24;
  for (const level of [0, 1, 9]) assert.ok(Buffer.from(H.gunzip(new Uint8Array(gzipSync(data, { level })))).equals(Buffer.from(data)), "level " + level);
  assert.ok(Buffer.from(H.gunzip(new Uint8Array(gzipSync(Buffer.from("abcabcabc"))))).equals(Buffer.from("abcabcabc")));
});
