"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { locate, totalDuration } from "../../lib/timeline";

export default function PreviewPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const playhead = useEditorStore((s) => s.playhead);
  const isPlaying = useEditorStore((s) => s.isPlaying);

  const loc = locate(timeline, playhead);
  const seg = loc ? timeline[loc.index] : null;
  const clip = seg ? clips.find((c) => c.id === seg.clipId) : null;
  const sourceTime = seg && loc ? seg.start + loc.offset : 0;

  // Segment leda clip maarinappudu: src set chesi correct time ki seek
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!seg || !clip) {
      v.pause();
      return;
    }
    const go = () => {
      const st = useEditorStore.getState();
      const l = locate(st.timeline, st.playhead);
      const s = l ? st.timeline[l.index] : null;
      if (!l || !s) return;
      const target = s.start + l.offset;
      if (Math.abs(v.currentTime - target) > 0.15) v.currentTime = target;
      if (st.isPlaying) v.play().catch(() => {});
    };
    if (v.getAttribute("data-url") !== clip.url) {
      v.setAttribute("data-url", clip.url);
      v.src = clip.url;
      v.addEventListener("loadedmetadata", go, { once: true });
    } else {
      go();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seg?.id, clip?.url]);

  // Segment volume
  useEffect(() => {
    const v = videoRef.current;
    if (v) v.volume = seg?.volume ?? 1;
  }, [seg?.id, seg?.volume]);
  // Play / pause
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying) v.play().catch(() => {});
    else v.pause();
  }, [isPlaying]);

  // Paused unnappudu playhead ki video frame seek
  useEffect(() => {
    const v = videoRef.current;
    if (!v || isPlaying || !clip) return;
    if (v.readyState > 0) v.currentTime = sourceTime;
  }, [playhead, isPlaying, sourceTime, clip]);

  // Play avtunnappudu playhead ni munduku teesukelle clock
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const st = useEditorStore.getState();
      const total = totalDuration(st.timeline);
      const next = st.playhead + dt;
      if (next >= total) {
        st.setPlayhead(total);
        st.setPlaying(false);
        return;
      }
      st.setPlayhead(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <>
      {!clip && (
        <p className="text-neutral-500">Import a video to preview</p>
      )}
      <video
        ref={videoRef}
        playsInline
        className={`max-h-full max-w-full ${clip ? "" : "hidden"}`}
      />
    </>
  );
}