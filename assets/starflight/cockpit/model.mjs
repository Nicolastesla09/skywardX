// SKY-243: reads the cockpit's own binary model (tools/models/starflight/cockpit.py writes it). No DOM, no three.js:
// the tests read it in node.
// File (gzip): "SKC1", uint32 length of the JSON head, the head, then the number blocks, each starting on 4 bytes.
export function readModel(buffer) {
  const bytes = new Uint8Array(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== "SKC1") throw new Error("not a cockpit model");
  const length = new DataView(bytes.buffer, bytes.byteOffset + 4, 4).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length)));
  if (head.v !== 1) throw new Error("cockpit model version " + head.v);
  const start = 8 + length, meshes = {};
  for (const [name, m] of Object.entries(head.meshes)) {
    const take = (Type, i, count) => {
      const at = start + m.at[i];
      if (at + count * Type.BYTES_PER_ELEMENT > bytes.length) throw new Error("cockpit model is cut short");
      return new Type(bytes.buffer.slice(bytes.byteOffset + at, bytes.byteOffset + at + count * Type.BYTES_PER_ELEMENT));
    };
    const q = take(Int16Array, 0, m.verts * 3), position = new Float32Array(m.verts * 3);
    const [lo, hi] = m.bbox;
    for (let i = 0; i < q.length; i++) position[i] = lo[i % 3] + (q[i] + 32768) / 65535 * Math.max(hi[i % 3] - lo[i % 3], 1e-6);
    const Index = m.short ? Uint16Array : Uint32Array;
    meshes[name] = {
      verts: m.verts, tris: m.tris, solid: m.solid, position,
      normal: take(Int8Array, 1, m.verts * 3), uv1: take(Uint16Array, 2, m.verts * 2), uv0: take(Uint16Array, 3, m.verts * 2),
      attr: take(Uint8Array, 4, m.verts * 3), index: take(Index, 5, m.tris * 3)
    };
  }
  return { head, meshes };
}
