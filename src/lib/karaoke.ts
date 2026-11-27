/** Word-level karaoke helpers shared by preview (DOM) and export (canvas). */

export type KaWord = { text: string; offset: number; duration: number };

/**
 * Index of the currently spoken word at `localT` (seconds since caption
 * start), or -1 when before the first word / after the last word.
 */
export function activeWordIndex(words: KaWord[], localT: number): number {
  for (let i = 0; i < words.length; i++) {
    const { offset, duration } = words[i];
    if (localT < offset - 0.02) break;
    if (localT < offset + Math.max(0.05, duration)) return i;
  }
  return -1;
}
