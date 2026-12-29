/**
 * Split a text overlay or a music/voice item at an absolute output time.
 * Pure helpers shared by the store actions, so preview/export behaviour is
 * identical however the split was triggered (toolbar, panel or phone).
 */
import type { AudioItem, CaptionWord, TextOverlay } from "../store/editorStore";
import { splitVolumeKeys } from "./volumeCurve.ts";

/** Texts/audio shorter than this on either side refuse to split. */
export const MIN_SPLIT = 0.05;

function splitWords(
  words: CaptionWord[] | undefined,
  text: string,
  localCut: number,
  duration: number,
): { text: string; leftWords?: CaptionWord[]; rightWords?: CaptionWord[] } {
  if (words && words.length > 0) {
    const leftWords: CaptionWord[] = [];
    const rightWords: CaptionWord[] = [];
    for (const w of words) {
      if (w.start < localCut && w.end > 0) {
        const end = Math.min(w.end, localCut);
        if (end - w.start > 0.01) leftWords.push({ text: w.text, start: w.start, end });
      }
      if (w.end > localCut) {
        const start = Math.max(0, w.start - localCut);
        const end = w.end - localCut;
        if (end - start > 0.01) rightWords.push({ text: w.text, start, end });
      }
    }
    return {
      text,
      leftWords: leftWords.length ? leftWords : undefined,
      rightWords: rightWords.length ? rightWords : undefined,
    };
  }
  // No word timing (typed by hand): split the string at the nearest space.
  const frac = duration > 0 ? localCut / duration : 0.5;
  let cut = Math.round(text.length * frac);
  if (cut <= 0 || cut >= text.length) return { text };
  const before = text.lastIndexOf(" ", cut);
  const after = text.indexOf(" ", cut);
  if (before > 0) cut = before;
  else if (after > 0) cut = after;
  return { text: text.slice(0, cut) };
}

/** Split a text overlay at absolute time `at`. Null when the cut is at an edge. */
export function splitTextOverlay(
  tx: TextOverlay,
  at: number,
  leftId: string,
  rightId: string,
): [TextOverlay, TextOverlay] | null {
  const local = at - tx.start;
  if (local <= MIN_SPLIT || local >= tx.duration - MIN_SPLIT) return null;
  const { text: leftText, leftWords, rightWords } = splitWords(
    tx.words,
    tx.text,
    local,
    tx.duration,
  );
  const rightText =
    tx.words && tx.words.length > 0
      ? tx.text
      : tx.text.slice(leftText.length).trimStart();
  const left: TextOverlay = {
    ...tx,
    id: leftId,
    text: leftText || tx.text,
    duration: local,
    animOut: undefined,
    words: tx.words ? leftWords : undefined,
  };
  const right: TextOverlay = {
    ...tx,
    id: rightId,
    text: rightText || tx.text,
    start: tx.start + local,
    duration: tx.duration - local,
    animIn: undefined,
    words: tx.words ? rightWords : undefined,
  };
  return [left, right];
}

/** Split a music/voice item at absolute time `at`. Null at the edges. */
export function splitAudioItem(
  item: AudioItem,
  at: number,
  leftId: string,
  rightId: string,
): [AudioItem, AudioItem] | null {
  const local = at - item.start;
  if (local <= MIN_SPLIT || local >= item.duration - MIN_SPLIT) return null;
  const { left: volL, right: volR } = splitVolumeKeys(
    item.volumeKeys,
    item.duration > 0 ? local / item.duration : 0.5,
  );
  const left: AudioItem = {
    ...item,
    id: leftId,
    duration: local,
    fadeOut: 0,
    volumeKeys: volL,
  };
  const right: AudioItem = {
    ...item,
    id: rightId,
    start: item.start + local,
    offset: item.offset + local,
    duration: item.duration - local,
    fadeIn: 0,
    volumeKeys: volR,
  };
  return [left, right];
}
