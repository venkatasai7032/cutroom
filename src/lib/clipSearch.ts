/**
 * Rankers for on-device media search. The CLIP part lives in the engine (it
 * needs a canvas); everything that can be tested on plain numbers is here.
 */

export type SearchableItem = { id: string; name: string; duration?: number };

export type RankedItem = { id: string; score: number };

/** Cosine similarity of two vectors; 0 when either is empty or flat. */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  const den = Math.sqrt(na * nb);
  return den < 1e-12 ? 0 : dot / den;
}

/** Cosine is -1..1; squashes to 0..1 for display and blending. */
export function aiScore(similarity: number): number {
  return Math.max(0, Math.min(1, (similarity + 1) / 2));
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/i, " ")
    .split(/[^a-z0-9\u0c00-\u0c7f]+/i)
    .filter(Boolean);

/** How much of the query appears in the clip name (0 - 1). */
export function nameScore(name: string, query: string): number {
  const q = words(query);
  if (q.length === 0) return 0;
  const hay = new Set(words(`${name} ${name.replace(/[_-]/g, " ")}`));
  let hits = 0;
  for (const w of q) {
    if (hay.has(w)) hits += 1;
    else if ([...hay].some((h) => h.includes(w) || w.includes(h))) hits += 0.5;
  }
  return Math.min(1, hits / q.length);
}

/** Blends the visual score with the filename hint (names break ties). */
export function mergeScores(ai: number, name: number): number {
  return Math.round((ai * 0.85 + name * 0.15) * 1000) / 1000;
}

/**
 * Ranks items by CLIP similarity plus filename hits. Items without a vector
 * still show up, ranked by their name only (the model is optional).
 */
export function rankItems(
  items: SearchableItem[],
  query: string,
  vectors: Record<string, number[]>,
  textVector: number[] | null
): RankedItem[] {
  const ranked = items.map((item) => {
    const vec = vectors[item.id];
    const ai = vec && textVector ? aiScore(cosine(vec, textVector)) : 0;
    return { id: item.id, score: mergeScores(ai, nameScore(item.name, query)) };
  });
  return ranked.sort((a, b) => b.score - a.score);
}
