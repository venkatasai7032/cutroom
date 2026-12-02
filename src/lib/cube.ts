export type ParsedCube = {
  name: string;
  kind: "3d" | "1d";
  size: number;
  /** RGB float triples, red fastest (a size³ cube). */
  data: Float32Array;
};

const MAX_SIZE = 64;

function resample1d(r: number[], g: number[], b: number[], n: number, size: number) {
  const sample = (arr: number[], t: number) => {
    const x = Math.max(0, Math.min(arr.length - 1, t * (arr.length - 1)));
    const i = Math.floor(x);
    const j = Math.min(arr.length - 1, i + 1);
    return arr[i] + (arr[j] - arr[i]) * (x - i);
  };
  const data = new Float32Array(size * size * size * 3);
  let at = 0;
  for (let bi = 0; bi < size; bi++) {
    const bv = sample(b, bi / (size - 1));
    for (let gi = 0; gi < size; gi++) {
      const gv = sample(g, gi / (size - 1));
      for (let ri = 0; ri < size; ri++) {
        data[at++] = sample(r, ri / (size - 1));
        data[at++] = gv;
        data[at++] = bv;
      }
    }
  }
  return data;
}

/** Parses an Adobe `.cube` LUT (3D or 1D). Throws on malformed files. */
export function parseCube(text: string): ParsedCube {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  let name = "Imported LUT";
  let size3d = 0;
  let size1d = 0;
  let min = [0, 0, 0];
  let max = [1, 1, 1];
  const rows: number[][] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const upper = line.toUpperCase();
    if (upper.startsWith("TITLE")) {
      const m = line.match(/"([^"]*)"/);
      if (m) name = m[1];
      continue;
    }
    if (upper.startsWith("LUT_3D_SIZE")) {
      size3d = Number(line.split(/\s+/)[1]);
      continue;
    }
    if (upper.startsWith("LUT_1D_SIZE")) {
      size1d = Number(line.split(/\s+/)[1]);
      continue;
    }
    if (upper.startsWith("DOMAIN_MIN")) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) min = p;
      continue;
    }
    if (upper.startsWith("DOMAIN_MAX")) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) max = p;
      continue;
    }
    if (/^[-+.\d]/.test(line)) {
      const p = line.split(/\s+/).map(Number);
      if (p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) {
        rows.push([p[0], p[1], p[2]]);
      }
    }
  }

  const norm = (v: number, i: number) => {
    const span = max[i] - min[i] || 1;
    return Math.min(1, Math.max(0, (v - min[i]) / span));
  };

  if (size3d > 0) {
    if (!Number.isInteger(size3d) || size3d < 2 || size3d > MAX_SIZE) {
      throw new Error(`Unsupported 3D LUT size (${size3d}). Use 2 – 64.`);
    }
    const want = size3d * size3d * size3d;
    if (rows.length < want) {
      throw new Error(
        `This LUT needs ${want} rows but has ${rows.length}. The file looks incomplete.`
      );
    }
    const data = new Float32Array(want * 3);
    for (let i = 0; i < want; i++) {
      data[i * 3] = norm(rows[i][0], 0);
      data[i * 3 + 1] = norm(rows[i][1], 1);
      data[i * 3 + 2] = norm(rows[i][2], 2);
    }
    return { name, kind: "3d", size: size3d, data };
  }

  if (size1d > 0) {
    if (rows.length < size1d) {
      throw new Error(
        `This LUT needs ${size1d} rows but has ${rows.length}.`
      );
    }
    const r: number[] = [];
    const g: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < size1d; i++) {
      r.push(norm(rows[i][0], 0));
      g.push(norm(rows[i][1], 1));
      b.push(norm(rows[i][2], 2));
    }
    const size = Math.min(64, Math.max(2, size1d));
    return {
      name,
      kind: "1d",
      size,
      data: resample1d(r, g, b, size1d, size),
    };
  }

  throw new Error("No LUT_3D_SIZE or LUT_1D_SIZE found in this file.");
}

/** Trilinear lookup (used by the CPU fallback and the tests). */
export function lookupLut(
  lut: ParsedCube,
  r: number,
  g: number,
  b: number
): [number, number, number] {
  const n = lut.size;
  const d = lut.data;
  const ri = Math.min(n - 1, Math.max(0, r)) * (n - 1);
  const gi = Math.min(n - 1, Math.max(0, g)) * (n - 1);
  const bi = Math.min(n - 1, Math.max(0, b)) * (n - 1);
  const r0 = Math.floor(ri);
  const g0 = Math.floor(gi);
  const b0 = Math.floor(bi);
  const r1 = Math.min(n - 1, r0 + 1);
  const g1 = Math.min(n - 1, g0 + 1);
  const b1 = Math.min(n - 1, b0 + 1);
  const fr = ri - r0;
  const fg = gi - g0;
  const fb = bi - b0;
  const at = (x: number, y: number, z: number, c: number) =>
    d[((z * n + y) * n + x) * 3 + c];
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c00 = at(r0, g0, b0, c) * (1 - fr) + at(r1, g0, b0, c) * fr;
    const c10 = at(r0, g1, b0, c) * (1 - fr) + at(r1, g1, b0, c) * fr;
    const c01 = at(r0, g0, b1, c) * (1 - fr) + at(r1, g0, b1, c) * fr;
    const c11 = at(r0, g1, b1, c) * (1 - fr) + at(r1, g1, b1, c) * fr;
    const c0 = c00 * (1 - fg) + c10 * fg;
    const c1 = c01 * (1 - fg) + c11 * fg;
    out[c] = c0 * (1 - fb) + c1 * fb;
  }
  return out;
}
