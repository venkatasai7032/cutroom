/** SubRip (.srt) parse + serialize. Tolerant of CRLF and blank-line noise. */

export type SrtCue = {
  index: number;
  start: number; // seconds
  end: number; // seconds
  text: string;
};

export function formatSrtTime(t: number): string {
  const clamped = Math.max(0, t);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

export function parseSrtTime(s: string): number | null {
  const m = s.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return null;
  const [, h, mm, ss, ms] = m;
  return (
    Number(h) * 3600 + Number(mm) * 60 + Number(ss) + Number(ms.padEnd(3, "0")) / 1000
  );
}

export function parseSrt(content: string): SrtCue[] {
  const normalized = content.replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n{2,}/);
  const cues: SrtCue[] = [];
  let autoIndex = 0;
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    if (lines.length === 0) continue;
    let i = 0;
    // Optional numeric counter line.
    if (/^\d+$/.test(lines[i].trim())) i++;
    const timeLine = lines[i];
    if (!timeLine) continue;
    const m = timeLine.match(
      /(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/
    );
    if (!m) continue;
    const start = parseSrtTime(m[1]);
    const end = parseSrtTime(m[2]);
    if (start === null || end === null) continue;
    const text = lines.slice(i + 1).join("\n").trim();
    autoIndex++;
    cues.push({ index: autoIndex, start, end: Math.max(end, start + 0.2), text });
  }
  return cues;
}

export function toSrt(cues: { start: number; end: number; text: string }[]): string {
  return cues
    .slice()
    .sort((a, b) => a.start - b.start)
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text.replace(/\n+/g, " ").trim()}\n`
    )
    .join("\n");
}
