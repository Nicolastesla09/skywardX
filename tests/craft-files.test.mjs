// SKY-160: NASA's spacecraft models. The reader is checked on every real file.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const CF = require("../assets/craft-models.js");
const THREE = require("../assets/vendor/three.min.js");
const DIR = new URL("../assets/craft/", import.meta.url);
const TRIANGLES = { chandra: [5000, 35000], fermi: [5000, 35000], hst: [5000, 35000], iss: [110000, 135000], jwst: [5000, 35000],
  parker: [5000, 40000], tess: [5000, 35000], voyager: [5000, 35000] };
const bytes = (name) => { const b = readFileSync(new URL(name + ".skm", DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test("the files on disk are the ones the app knows, with a pose each", () => {
  const onDisk = readdirSync(DIR).filter((f) => f.endsWith(".skm")).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(onDisk, Object.keys(TRIANGLES).sort());
  assert.deepEqual([...new Set(Object.values(CF.FILES))].sort(), onDisk);
  assert.deepEqual(Object.keys(CF.VIEW).sort(), onDisk);
  assert.equal(CF.fileFor("Voyager1"), "voyager");
  assert.equal(CF.fileFor("Voyager2"), "voyager");
  assert.equal(CF.fileFor("CSS"), null);
  assert.equal(CF.fileFor("NewHorizons"), null);
});

for (const name of Object.keys(TRIANGLES)) {
  test(name + ": gzipped GLB reads into sound geometry and materials", async () => {
    const raw = bytes(name);
    const glb = await CF.unpack(raw);
    assert.equal(glb.byteLength, gunzipSync(Buffer.from(raw)).length);
    assert.equal(await CF.unpack(glb), glb, "already unpacked on the way: used as is");
    const d = CF.parse(glb);
    const [lo, hi] = TRIANGLES[name];
    assert.ok(d.triangles >= lo && d.triangles <= hi, "triangles " + d.triangles);
    d.min.concat(d.max).forEach((v) => assert.ok(Number.isFinite(v), "finite bounds"));
    let triangles = 0;
    d.prims.forEach((p) => {
      const count = p.position.length / 3;
      assert.equal(p.normal.length, p.position.length);
      assert.ok(!p.uv || p.uv.length === count * 2);
      assert.ok(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite), "finite vertices");
      assert.ok(p.index.every((i) => i < count), "index in range");
      assert.ok(d.materials[p.material], "every primitive has a material");
      triangles += p.index.length / 3;
    });
    assert.equal(triangles, d.triangles);
    d.materials.forEach((m) => {
      assert.ok(m.metalness >= 0 && m.metalness <= 1 && m.roughness >= 0 && m.roughness <= 1);
      if (m.texture >= 0) assert.ok(d.images[d.textures[m.texture].image], "texture points at a picture");
    });
    d.images.forEach((im) => {
      assert.equal(im.mime, "image/webp");
      assert.equal(Buffer.from(im.bytes.subarray(8, 12)).toString(), "WEBP");
    });

    const model = CF.build(THREE, name, d, d.images.map(() => null), {});
    assert.equal(model.triangles, d.triangles);
    assert.ok(Number.isFinite(model.fit) && model.fit > 0);
    model.dispose();
  });
}

test("anything else is refused", async () => {
  await assert.rejects(CF.unpack(new TextEncoder().encode("<!doctype html>").buffer), /neither gzip nor glTF/);
});
