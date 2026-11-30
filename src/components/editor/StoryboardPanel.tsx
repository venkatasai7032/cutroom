"use client";

import { useEffect, useState } from "react";
import { thumbFor } from "../../engine/thumbs";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";
import { segDur } from "../../lib/timeline";

/** Frame-by-frame strip of the timeline; drag a card to reorder the edit. */
export default function StoryboardPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const moveSegment = useEditorStore((s) => s.moveSegment);
  const selectSegment = useEditorStore((s) => s.selectSegment);
  const selectedId = useEditorStore((s) => s.selectedSegmentId);
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    for (const seg of timeline) {
      const clip = clips.find((c) => c.id === seg.clipId);
      if (!clip) continue;
      void thumbFor(seg.clipId, clip.url, seg.start + 0.1).then((data) => {
        if (alive) setThumbs((t) => (t[seg.id] === data ? t : { ...t, [seg.id]: data }));
      });
    }
    return () => {
      alive = false;
    };
  }, [timeline, clips]);

  if (timeline.length === 0) return null;

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🎞️ స్టోరీబోర్డ్" : "🎞️ Storyboard"}
        <span className="ml-1 text-[11px] font-normal text-neutral-500">{timeline.length}</span>
      </summary>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {timeline.map((seg, i) => {
          const clip = clips.find((c) => c.id === seg.clipId);
          const thumb = thumbs[seg.id];
          return (
            <button
              key={seg.id}
              draggable
              onDragStart={() => setDragId(seg.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId && dragId !== seg.id) moveSegment(dragId, i);
                setDragId(null);
              }}
              onClick={() => selectSegment(seg.id)}
              className={`group relative overflow-hidden rounded border text-left ${
                selectedId === seg.id
                  ? "border-cyan-400"
                  : dragId === seg.id
                    ? "border-amber-400"
                    : "border-neutral-800 hover:border-neutral-600"
              }`}
              title={clip?.name ?? "Clip"}
            >
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt="" className="aspect-video w-full object-cover" />
              ) : (
                <span className="block aspect-video w-full animate-pulse bg-neutral-800" />
              )}
              <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] text-neutral-200">
                {i + 1}
              </span>
              <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[10px] text-neutral-300">
                {segDur(seg).toFixed(1)}s
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        {te
          ? "కార్డ్‌ను లాగి క్రమం మార్చండి, నొక్కి క్లిప్‌ను ఎంచుకోండి."
          : "Drag a card to reorder; click to select that clip."}
      </p>
    </details>
  );
}
