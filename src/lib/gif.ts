/**
 * Minimal GIF89a writer: 3-3-2 fixed palette, LZW compressed frames, looping.
 * Runs on the device — no gif.js, no worker, no dependency.
 */

/** 3:3:2 palette: 8 red levels, 8 green levels, 4 blue levels = 256 colours. */
export function makePalette(): Uint8Array {
  const p = new Uint8Array(768);
  let i = 0;
  for (let r = 0; r < 8; r++) {
    for (let g = 0; g < 8; g++) {
      for (let b = 0; b < 4; b++) {
        p[i++] = Math.round((r * 255) / 7);
        p[i++] = Math.round((g * 255) / 7);
        p[i++] = Math.round((b * 255) / 3);
      }
    }
  }
  return p;
}

/** Maps RGBA pixels to palette indices (3 bits red, 3 bits green, 2 bits blue). */
export function quantizeFrame(
  rgba: Uint8ClampedArray,
  pixels: number
): Uint8Array {
  const out = new Uint8Array(pixels);
  for (let i = 0, p = 0; i < pixels; i++, p += 4) {
    const r = rgba[p] >> 5;
    const g = rgba[p + 1] >> 5;
    const b = rgba[p + 2] >> 6;
    out[i] = (r << 5) | (g << 2) | b;
  }
  return out;
}

class BitWriter {
  bytes: number[] = [];
  private cur = 0;
  private bits = 0;
  write(code: number, size: number) {
    this.cur |= code << this.bits;
    this.bits += size;
    while (this.bits >= 8) {
      this.bytes.push(this.cur & 0xff);
      this.cur >>= 8;
      this.bits -= 8;
    }
  }
  flush() {
    if (this.bits > 0) this.bytes.push(this.cur & 0xff);
    this.cur = 0;
    this.bits = 0;
  }
}

/** GIF-flavoured LZW. Returns the raw code stream (before sub-blocking). */
export function lzwEncode(indices: Uint8Array, minCodeSize = 8): number[] {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  const w = new BitWriter();
  let dict = new Map<string, number>();
  let next = eoi + 1;
  let codeSize = minCodeSize + 1;

  const reset = () => {
    dict = new Map();
    next = eoi + 1;
    codeSize = minCodeSize + 1;
  };

  w.write(clear, codeSize);
  if (indices.length === 0) {
    w.write(eoi, codeSize);
    w.flush();
    return w.bytes;
  }

  let prefix = String(indices[0]);
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = `${prefix},${k}`;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = key;
      continue;
    }
    w.write(dict.has(prefix) ? dict.get(prefix)! : Number(prefix), codeSize);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > (1 << codeSize) && codeSize < 12) codeSize++;
    } else {
      w.write(clear, codeSize);
      reset();
    }
    prefix = String(k);
  }
  w.write(dict.has(prefix) ? dict.get(prefix)! : Number(prefix), codeSize);
  w.write(eoi, codeSize);
  w.flush();
  return w.bytes;
}

function subBlocks(bytes: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i += 255) {
    const chunk = bytes.slice(i, i + 255);
    out.push(chunk.length, ...chunk);
  }
  out.push(0);
  return out;
}

export function gifHeader(width: number, height: number, loop = 0): number[] {
  const out: number[] = [];
  const str = (s: string) => [...s].forEach((c) => out.push(c.charCodeAt(0)));
  str("GIF89a");
  out.push(width & 0xff, (width >> 8) & 0xff);
  out.push(height & 0xff, (height >> 8) & 0xff);
  out.push(0xf7, 0x00, 0x00); // global table, 256 entries
  out.push(...makePalette());
  // Netscape looping extension
  out.push(0x21, 0xff, 0x0b);
  str("NETSCAPE2.0");
  out.push(0x03, 0x01, loop & 0xff, (loop >> 8) & 0xff, 0x00);
  return out;
}

export function gifFrame(
  indices: Uint8Array,
  width: number,
  height: number,
  delayCs: number
): number[] {
  const out: number[] = [];
  // Graphic control: delay + no transparency
  out.push(0x21, 0xf9, 0x04, 0x04, delayCs & 0xff, (delayCs >> 8) & 0xff, 0x00, 0x00);
  // Image descriptor
  out.push(0x2c, 0, 0, 0, 0);
  out.push(width & 0xff, (width >> 8) & 0xff);
  out.push(height & 0xff, (height >> 8) & 0xff);
  out.push(0x00);
  out.push(8);
  out.push(...subBlocks(lzwEncode(indices, 8)));
  return out;
}

export function encodeGif(
  frames: { indices: Uint8Array; delayCs: number }[],
  width: number,
  height: number
): Blob {
  const bytes: number[] = gifHeader(width, height, 0);
  for (const f of frames) {
    bytes.push(...gifFrame(f.indices, width, height, Math.max(2, f.delayCs)));
  }
  bytes.push(0x3b);
  return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
}
