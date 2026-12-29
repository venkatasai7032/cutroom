"use client";

import { useMemo, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import {
  collectWords,
  fillerRanges,
  groupSentences,
  rangesForWords,
  silenceRanges,
  sentenceText,
} from "../../lib/transcript";
import { fmtTime } from "../../lib/timeline";

const EMPTY_MARKS = new Set<number>();

/**
 * Text-based editing: the Whisper transcript as editable text. Tap
 * words (or a sentence's ✂) to mark them, then Delete marked — the
 * matching video/audio is cut from the timeline. One-click passes
 * remove filler words and shorten long silences, Descript-style.
 */
export default function TranscriptPanel() {
  const texts = useEditorStore((s) => s.texts);
  const words = useMemo(() => collectWords(texts), [texts]);
  const sentences = useMemo(() => groupSentences(words), [words]);
  const [markState, setMarkState] = useState<{ n: number; marks: Set<number> }>({
    n: -1,
    marks: new Set(),
  });
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);

  // Marks are word indices for one specific words array; a caption
  // change (different length) makes them stale, so derive emptiness.
  const marked = markState.n === words.length ? markState.marks : EMPTY_MARKS;
  const setMarked = (
    updater: Set<number> | ((prev: Set<number>) => Set<number>),
  ) =>
    setMarkState((prevState) => {
      const base =
        prevState.n === words.length ? prevState.marks : EMPTY_MARKS;
      const next = typeof updater === "function" ? updater(base) : updater;
      return { n: words.length, marks: next };
    });

  const indexOf = useMemo(() => {
    const m = new Map<object, number>();
    words.forEach((w, i) => m.set(w, i));
    return m;
  }, [words]);

  function toggleWord(i: number) {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function toggleSentence(idx: number, sentenceWords: typeof words) {
    const idxs = sentenceWords
      .map((w) => indexOf.get(w))
      .filter((v): v is number => v !== undefined);
    setMarked((prev) => {
      const next = new Set(prev);
      const all = idxs.every((i) => next.has(i));
      for (const i of idxs) {
        if (all) next.delete(i);
        else next.add(i);
      }
      return next;
    });
    void idx;
  }

  function applyRanges(label: string, ranges: { start: number; end: number }[]) {
    const st = useEditorStore.getState();
    if (!ranges.length) {
      setMsg(`Nothing to cut (${label}).`);
      return;
    }
    st.deleteRanges(ranges);
    const removed = ranges.reduce((a, r) => a + (r.end - r.start), 0);
    setMsg(
      `${label}: cut ${ranges.length} range${ranges.length === 1 ? "" : "s"} (${removed.toFixed(1)}s). Undo brings it back.`,
    );
    setMarked(new Set());
  }

  function cutMarked() {
    const sel = words.filter((_, i) => marked.has(i));
    applyRanges("Marked words", rangesForWords(sel));
  }

  const fillers = useMemo(() => fillerRanges(words), [words]);
  const silences = useMemo(() => silenceRanges(words), [words]);

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>📝 Text-based editing {words.length ? `(${words.length} words)` : ""}</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          {!words.length ? (
            <p className="text-[11px] leading-snug text-neutral-500">
              Run <b className="text-neutral-300">Auto captions</b> first
              (Captions button) — the transcript appears here as editable
              text. Deleting words here cuts the video.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={cutMarked}
                  disabled={!marked.size}
                  className="min-h-[40px] rounded bg-rose-400 px-2.5 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-rose-300 disabled:bg-neutral-800 disabled:text-neutral-500"
                >
                  Delete {marked.size} marked word{marked.size === 1 ? "" : "s"}
                </button>
                <button
                  onClick={() => applyRanges("Filler words", fillers)}
                  disabled={!fillers.length}
                  className="min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12] disabled:opacity-40"
                >
                  Remove fillers ({fillers.length})
                </button>
                <button
                  onClick={() => applyRanges("Long silences", silences)}
                  disabled={!silences.length}
                  className="min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12] disabled:opacity-40"
                >
                  Shorten silences ({silences.length})
                </button>
                <button
                  onClick={() => setMarked(new Set())}
                  disabled={!marked.size}
                  className="min-h-[40px] rounded px-2 py-1.5 text-xs text-neutral-400 hover:text-neutral-100 disabled:opacity-40"
                >
                  Clear marks
                </button>
              </div>
              <p className="text-[11px] leading-snug text-neutral-500">
                Tap words to mark the ones you don&apos;t want, or ✂ a whole
                sentence. Deletes cut the matching video &amp; audio — Undo
                restores everything.
              </p>
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {sentences.map((s, si) => (
                  <div
                    key={si}
                    className="flex items-start gap-1.5 rounded-lg bg-white/[0.03] p-1.5"
                  >
                    <button
                      onClick={() =>
                        useEditorStore.getState().setPlayhead(s.start)
                      }
                      className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-white/[0.12]"
                      title="Jump playhead here"
                    >
                      {fmtTime(s.start)}
                    </button>
                    <p className="min-w-0 flex-1 text-xs leading-relaxed">
                      {s.words.map((w, wi) => {
                        const gi = indexOf.get(w);
                        const on = gi !== undefined && marked.has(gi);
                        return (
                          <button
                            key={wi}
                            onClick={() => gi !== undefined && toggleWord(gi)}
                            className={`rounded px-0.5 ${
                              on
                                ? "bg-rose-500/25 text-rose-200 line-through"
                                : "text-neutral-200 hover:bg-white/[0.08]"
                            }`}
                          >
                            {w.text}
                          </button>
                        );
                      })}
                      <span className="sr-only">{sentenceText(s)}</span>
                    </p>
                    <button
                      onClick={() => toggleSentence(si, s.words)}
                      className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] hover:bg-rose-400/30"
                      title="Mark whole sentence for deletion"
                      aria-label="Mark sentence"
                    >
                      ✂
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
