import type { TextOverlay } from "../store/editorStore";

export type SrtCue = { start: number; end: number; text: string };

const pad = (n: number, len = 2) => String(Math.floor(n)).padStart(len, "0");

/** Seconds -> `00:00:00,000` (SRT timestamp). */
export function srtTime(seconds: number): string {
  const t = Math.max(0, seconds);
  let ms = Math.round((t - Math.floor(t)) * 1000);
  let whole = Math.floor(t);
  if (ms >= 1000) {
    ms -= 1000;
    whole += 1;
  }
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/** Text overlays -> SRT document. */
export function toSrt(texts: TextOverlay[]): string {
  const list = texts
    .filter((t) => t.text.trim().length > 0)
    .slice()
    .sort((a, b) => a.start - b.start);
  return list
    .map(
      (t, i) =>
        `${i + 1}\n${srtTime(t.start)} --> ${srtTime(
          t.start + Math.max(0.2, t.duration)
        )}\n${t.text.trim()}\n`
    )
    .join("\n");
}

const TIME_RE =
  /(?:(\d{1,3}):)?(\d{1,3}):(\d{2})[,.](\d{1,3})\s*-->\s*(?:(\d{1,3}):)?(\d{1,3}):(\d{2})[,.](\d{1,3})/;

function toSeconds(h: string | undefined, m: string, s: string, ms: string) {
  return (
    Number(h ?? 0) * 3600 +
    Number(m) * 60 +
    Number(s) +
    Number(ms.padEnd(3, "0")) / 1000
  );
}

/** Parses SRT (and most WebVTT files) into cues. */
export function parseSrt(input: string): SrtCue[] {
  const clean = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/^WEBVTT.*$/m, "")
    .trim();
  if (!clean) return [];
  const cues: SrtCue[] = [];
  for (const block of clean.split(/\n{2,}/)) {
    const lines = block.split("\n");
    let at = -1;
    for (let i = 0; i < Math.min(lines.length, 4); i++) {
      if (TIME_RE.test(lines[i])) {
        at = i;
        break;
      }
    }
    if (at < 0) continue;
    const m = lines[at].match(TIME_RE);
    if (!m) continue;
    const start = toSeconds(m[1], m[2], m[3], m[4]);
    const end = toSeconds(m[5], m[6], m[7], m[8]);
    // (groups 1/5 are the optional hours in short VTT timestamps)
    const text = lines
      .slice(at + 1)
      .join("\n")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!text) continue;
    cues.push({ start, end: Math.max(start + 0.2, end), text });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** Seconds -> ASS timestamp `H:MM:SS.cc`. */
export function assTime(seconds: number): string {
  const t = Math.max(0, seconds);
  const cs = Math.round((t - Math.floor(t)) * 100);
  let whole = Math.floor(t);
  let centis = cs;
  if (centis >= 100) {
    centis -= 100;
    whole += 1;
  }
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return `${h}:${pad(m)}:${pad(s)}.${pad(centis)}`;
}

function assEscape(text: string): string {
  return text
    .replace(/\{/g, "(")
    .replace(/\}/g, ")")
    .replace(/\s*\n\s*/g, "\\N")
    .trim();
}

/**
 * Text overlays -> ASS document (Aegisub/Premiere friendly). Word-timed
 * karaoke overlays get `\\kf` sweep tags so the highlight carries over.
 */
export function toAss(texts: TextOverlay[], title = "Cutroom captions"): string {
  const list = texts
    .filter((t) => t.text.trim().length > 0)
    .slice()
    .sort((a, b) => a.start - b.start);
  const events = list.map((t) => {
    const start = assTime(t.start);
    const end = assTime(t.start + Math.max(0.2, t.duration));
    let line: string;
    if (t.words && t.words.length > 0) {
      line = t.words
        .map((w) => `{\\kf${Math.max(1, Math.round((w.end - w.start) * 100))}}${assEscape(w.text)}`)
        .join(" ");
    } else {
      line = assEscape(t.text.trim());
    }
    return `Dialogue: 0,${start},${end},Default,,0,0,0,,${line}`;
  });
  return [
    "[Script Info]",
    `Title: ${title.replace(/[\r\n]+/g, " ")}`,
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,3,1,2,20,20,40,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");
}
