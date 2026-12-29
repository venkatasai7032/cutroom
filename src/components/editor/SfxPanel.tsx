"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { SFX_CATEGORIES, SFX_LIBRARY, sfxUrl, type SfxEntry } from "../../lib/sfx";

/**
 * Built-in SFX library (40 generated sounds): tap ▶ to hear a sound,
 * tap ＋ to drop it on the audio track at the playhead — exactly where
 * editors accent cuts, text pops and reveals.
 */
export default function SfxPanel() {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<string>("All");
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  function preview(entry: SfxEntry) {
    const el = audioRef.current ?? new Audio();
    audioRef.current = el;
    if (playing === entry.id) {
      el.pause();
      el.currentTime = 0;
      setPlaying(null);
      return;
    }
    el.src = sfxUrl(entry);
    el.currentTime = 0;
    void el
      .play()
      .then(() => setPlaying(entry.id))
      .catch(() => setPlaying(null));
    el.onended = () => setPlaying(null);
  }

  function add(entry: SfxEntry) {
    if (!hasTimeline) return;
    const st = useEditorStore.getState();
    st.addAudio(
      {
        id: crypto.randomUUID(),
        name: `SFX ${entry.name}`,
        url: sfxUrl(entry),
        duration: entry.duration,
      },
      { fit: false },
    );
  }

  const list =
    cat === "All"
      ? SFX_LIBRARY
      : SFX_LIBRARY.filter((s) => s.category === cat);

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>🔊 Sound effects ({SFX_LIBRARY.length})</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-white/[0.07] p-3">
          <div className="flex flex-wrap gap-1.5">
            {["All", ...SFX_CATEGORIES].map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`min-h-[40px] rounded-full px-3 py-1 text-xs font-semibold transition ${
                  cat === c
                    ? "bg-cyan-400 text-neutral-950"
                    : "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {list.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5"
              >
                <button
                  onClick={() => preview(s)}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-sm ${
                    playing === s.id
                      ? "bg-cyan-400 text-neutral-950"
                      : "bg-white/[0.07] hover:bg-white/[0.12]"
                  }`}
                  aria-label={`Play ${s.name}`}
                  title="Play"
                >
                  {playing === s.id ? "⏸" : "▶"}
                </button>
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-neutral-200">
                  {s.name}
                </span>
                <button
                  onClick={() => add(s)}
                  disabled={!hasTimeline}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/[0.07] text-base font-bold hover:bg-cyan-400 hover:text-neutral-950 disabled:opacity-40"
                  aria-label={`Add ${s.name} at playhead`}
                  title="Add at playhead"
                >
                  +
                </button>
              </div>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-neutral-500">
            Tap ▶ to hear, ＋ to drop the sound at the playhead. Perfect
            for accenting cuts, text pops, reveals and punchlines.
          </p>
        </div>
      )}
    </div>
  );
}
