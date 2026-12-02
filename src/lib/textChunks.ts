/**
 * Splits a script into sentence-sized chunks so small TTS voices stay stable.
 * Never splits inside a sentence unless a single sentence is longer than `max`.
 */
export function splitSentences(text: string, max = 180): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Telugu/Hindi use "।" and "॥" as full stops too.
  const parts = clean
    .split(/(?<=[.!?।॥])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  let cur = "";
  const push = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = "";
  };
  for (const part of parts.length ? parts : [clean]) {
    if (part.length > max) {
      push();
      for (let i = 0; i < part.length; i += max) {
        out.push(part.slice(i, i + max).trim());
      }
      continue;
    }
    if (!cur) cur = part;
    else if (cur.length + 1 + part.length <= max) cur += " " + part;
    else {
      push();
      cur = part;
    }
  }
  push();
  return out.filter(Boolean);
}

/** Joins samples with a short silence gap, for concatenated TTS chunks. */
export function joinWithGap(
  chunks: Float32Array[],
  sampleRate: number,
  gapSeconds = 0.18
): Float32Array {
  const gap = Math.round(sampleRate * gapSeconds);
  const total =
    chunks.reduce((n, c) => n + c.length, 0) + gap * Math.max(0, chunks.length - 1);
  const out = new Float32Array(total);
  let at = 0;
  chunks.forEach((c, i) => {
    out.set(c, at);
    at += c.length;
    if (i < chunks.length - 1) at += gap;
  });
  return out;
}
