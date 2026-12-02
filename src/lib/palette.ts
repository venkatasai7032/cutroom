/**
 * Command palette ranking.
 *
 * Kept separate from the UI so it can be tested without a browser: given a
 * query and the command list, return the best matches in order. Matching is
 * title-first, then keywords, then a forgiving subsequence pass ("adtx" finds
 * "Add text"), which is how people actually type in a palette.
 */

export type PaletteCommand = {
  id: string;
  title: string;
  group: string;
  hint?: string;
  keywords?: string;
  run: () => void;
};

const norm = (s: string) => s.toLowerCase().trim();

function scoreText(text: string, query: string): number {
  if (!query) return 0;
  const t = norm(text);
  if (t === query) return 120;
  if (t.startsWith(query)) return 100;
  const wordStart = t
    .split(/[\s·/—-]+/)
    .some((w) => w.startsWith(query));
  if (wordStart) return 80;
  if (t.includes(query)) return 60;
  // Subsequence: every character of the query appears in order.
  let qi = 0;
  for (let i = 0; i < t.length && qi < query.length; i++) {
    if (t[i] === query[qi]) qi++;
  }
  return qi === query.length ? 30 : 0;
}

/** Score one command; 0 means "no match" and it is dropped. */
export function commandScore(cmd: PaletteCommand, rawQuery: string): number {
  const query = norm(rawQuery);
  if (!query) return 1;
  const title = scoreText(cmd.title, query) * 2;
  const keywords = cmd.keywords ? scoreText(cmd.keywords, query) : 0;
  const group = scoreText(cmd.group, query) * 0.4;
  return Math.max(title, keywords, group);
}

/**
 * Commands matching `query`, best first. An empty query keeps the given order
 * (which callers group by feature) and is capped by `limit`.
 */
export function rankCommands(
  commands: PaletteCommand[],
  query: string,
  limit = 9
): PaletteCommand[] {
  const q = norm(query);
  if (!q) return commands.slice(0, limit);
  const scored = commands
    .map((cmd, index) => ({ cmd, score: commandScore(cmd, q), index }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map((x) => x.cmd);
}

/** Groups consecutive results so the palette can draw section headings. */
export function groupResults(
  commands: PaletteCommand[]
): { group: string; items: PaletteCommand[] }[] {
  const out: { group: string; items: PaletteCommand[] }[] = [];
  for (const cmd of commands) {
    const last = out[out.length - 1];
    if (last && last.group === cmd.group) last.items.push(cmd);
    else out.push({ group: cmd.group, items: [cmd] });
  }
  return out;
}
