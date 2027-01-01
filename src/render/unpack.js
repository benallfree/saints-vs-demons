// Reads the fighter files that pack() in tools/sculpt/engine.mjs writes.

/**
 * Turns differences back into numbers. Each number was saved as its difference from the one before it in the same column,
 * and the lowest bytes of a column come first, then the next bytes. Files made this way compress much better.
 */
function restore(data, at, out, columns, bytes) {
  const n = out.length / columns;
  for (let c = 0; c < columns; c++) {
    for (let i = 0, last = 0; i < n; i++) {
      let z = 0;
      for (let b = 0; b < bytes; b++) z |= data[at + (c * bytes + b) * n + i] << (8 * b);
      last = (last + ((z >>> 1) ^ -(z & 1))) | 0;
      out[i * columns + c] = last;
    }
  }
  return out;
}

/** The bones, and the arrays of each part. The file has to be decompressed already. */
export function unpack(buffer) {
  const size = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), data = new Uint8Array(buffer, 4 + size);
  const parts = head.parts.map(p => {
    const n = p.vertices, plain = at => data.slice(at, at + n * 4);
    const steps = restore(data, p.position, new Uint16Array(n * 3), 3, 2), position = new Float32Array(n * 3);
    for (let i = 0; i < position.length; i++) position[i] = p.low[i % 3] + steps[i] * p.step;
    return {
      name: p.name, position, normal: restore(data, p.normal, new Int8Array(n * 4), 4, 1), tint: plain(p.tint), surface: plain(p.surface),
      skinIndex: plain(p.skinIndex), skinWeight: plain(p.skinWeight), index: restore(data, p.index, new Uint32Array(p.indices), 1, 4),
    };
  });
  return { bones: head.bones, parts };
}
