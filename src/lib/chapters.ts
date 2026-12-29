/**
 * YouTube-style chapter export: merge bookmarks, segment starts and
 * caption lines into a clean chapter list (first chapter at 0:00, no
 * two chapters closer than a second apart). Pure — the UI gathers the
 * raw entries from the stores.
 */

export type ChapterEntry = {
  time: number;
  title: string;
  /** Higher wins when two entries land within a second of each other. */
  priority?: number;
};

export type Chapter = { time: number; title: string };

const MIN_GAP = 1;

/** Collapse whitespace/newlines and trim a chapter title for one line. */
export function cleanTitle(raw: string, maxLen = 64): string {
  const t = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—•·:]+/, "")
    .trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, maxLen - 1).trimEnd()}…`;
}

/** First few words of a caption, for use as an automatic chapter title. */
export function captionTitle(text: string, words = 6): string {
  const clean = cleanTitle(text, 1000);
  if (!clean) return "";
  return clean.split(" ").slice(0, words).join(" ");
}

export function buildChapters(
  duration: number,
  entries: ChapterEntry[],
): Chapter[] {
  const dur = Math.max(0, Number.isFinite(duration) ? duration : 0);
  const clean = entries
    .filter((e) => e && Number.isFinite(e.time) && cleanTitle(e.title).length > 0)
    .map((e) => ({
      time: Math.min(Math.max(0, e.time), dur),
      title: cleanTitle(e.title),
      priority: e.priority ?? 1,
    }))
    .filter((e) => dur <= 0 || e.time < dur)
    .sort((a, b) => a.time - b.time || b.priority - a.priority);

  const kept: (Chapter & { priority: number })[] = [];
  for (const e of clean) {
    const last = kept[kept.length - 1];
    if (last && e.time - last.time < MIN_GAP) {
      // Too close to the previous chapter: a stronger entry replaces it.
      if (e.priority > last.priority) {
        kept[kept.length - 1] = { time: e.time, title: e.title, priority: e.priority };
      }
      continue;
    }
    kept.push({ time: e.time, title: e.title, priority: e.priority });
  }
  const out: Chapter[] = kept.map(({ time, title }) => ({ time, title }));
  if (out.length === 0) return [{ time: 0, title: "Intro" }];
  // YouTube wants the first chapter at 0:00.
  if (out[0].time <= 0.5) out[0] = { ...out[0], time: 0 };
  else out.unshift({ time: 0, title: "Intro" });
  // Re-check gaps after snapping the first chapter to zero.
  return out.filter((c, i) => i === 0 || c.time - out[i - 1].time >= MIN_GAP);
}

/** Seconds -> `M:SS` (or `H:MM:SS` past an hour), YouTube chapter style. */
export function chapterTime(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
}

/** Chapters -> paste-ready text, one `M:SS Title` per line. */
export function formatChapters(chapters: Chapter[]): string {
  return chapters.map((c) => `${chapterTime(c.time)} ${c.title}`).join("\n");
}
