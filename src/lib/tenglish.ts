/**
 * Tenglish = Telugu spoken/written in English (Roman) letters — how
 * most Telugu speakers actually type and caption on social media
 * ("meeru ela unnaru?"). Whisper transcribes Telugu speech in Telugu
 * script; this converts those runs to informal Roman spelling while
 * leaving Latin words, numbers and punctuation untouched, so mixed
 * Telugu+English captions come out as natural Tenglish.
 *
 * Scheme is intentionally informal (no length diacritics): long and
 * short vowels collapse (ఆ/అ → "a", ఈ/ఇ → "i"…), anusvara ం → "m",
 * consonants carry an inherent "a" unless a virama or vowel sign
 * follows. Deterministic and dependency-free.
 */

const VOWELS: Record<string, string> = {
  అ: "a",
  ఆ: "a",
  ఇ: "i",
  ఈ: "i",
  ఉ: "u",
  ఊ: "u",
  ఋ: "ru",
  ఎ: "e",
  ఏ: "e",
  ఐ: "ai",
  ఒ: "o",
  ఓ: "o",
  ఔ: "au",
};

const CONSONANTS: Record<string, string> = {
  క: "k",
  ఖ: "kh",
  గ: "g",
  ఘ: "gh",
  ఙ: "ng",
  చ: "ch",
  ఛ: "chh",
  జ: "j",
  ఝ: "jh",
  ఞ: "ny",
  ట: "t",
  ఠ: "th",
  డ: "d",
  ఢ: "dh",
  ణ: "n",
  త: "t",
  థ: "th",
  ద: "d",
  ధ: "dh",
  న: "n",
  ప: "p",
  ఫ: "ph",
  బ: "b",
  భ: "bh",
  మ: "m",
  య: "y",
  ర: "r",
  ల: "l",
  వ: "v",
  శ: "sh",
  ష: "sh",
  స: "s",
  హ: "h",
  ళ: "l",
  ఱ: "r",
};

/** Dependent vowel signs (matras) — replace the inherent "a". */
const SIGNS: Record<string, string> = {
  "ా": "a",
  "ి": "i",
  "ీ": "i",
  "ు": "u",
  "ూ": "u",
  "ృ": "ru",
  "ె": "e",
  "ే": "e",
  "ై": "ai",
  "ొ": "o",
  "ో": "o",
  "ౌ": "au",
};

const VIRAMA = "్"; // ్ — kills the inherent vowel
const LABIALS = new Set(["ప", "ఫ", "బ", "భ", "మ"]);
const TELUGU_DIGITS = "౦౧౨౩౪౫౬౭౮౯";

/** True when the text contains any Telugu script characters. */
export function hasTeluguScript(text: string): boolean {
  return /[\u0C00-\u0C7F]/.test(text);
}

/** Convert Telugu-script runs in mixed text to Roman (Tenglish). */
export function toTenglish(text: string): string {
  const chars = [...text];
  let out = "";
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i]!;
    const cons = CONSONANTS[ch];
    if (cons) {
      const next = chars[i + 1];
      if (next === VIRAMA) {
        out += cons;
        i += 2;
        continue;
      }
      const sign = next ? SIGNS[next] : undefined;
      if (sign) {
        out += cons + sign;
        i += 2;
        continue;
      }
      out += cons + "a";
      i += 1;
      continue;
    }
    const vowel = VOWELS[ch];
    if (vowel) {
      out += vowel;
      i += 1;
      continue;
    }
    if (ch === "ం" || ch === "ఁ") {
      // Anusvara assimilates to the following consonant: "m" before
      // labials (ప ఫ బ భ మ), "n" before other consonants, "m" elsewhere
      // (అందం → andam, నమస్కారం → namaskaram).
      const nextCh = chars[i + 1] ?? "";
      out += LABIALS.has(nextCh) ? "m" : CONSONANTS[nextCh] ? "n" : "m";
      i += 1;
      continue;
    }
    if (ch === "ః") {
      out += "h";
      i += 1;
      continue;
    }
    const sign = SIGNS[ch];
    if (sign) {
      out += sign;
      i += 1;
      continue;
    }
    const digitIdx = TELUGU_DIGITS.indexOf(ch);
    if (digitIdx >= 0) {
      out += String(digitIdx);
      i += 1;
      continue;
    }
    // Drop joiners and stray viramas; pass everything else through.
    if (ch === VIRAMA || ch === "‍" || ch === "‌") {
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}
