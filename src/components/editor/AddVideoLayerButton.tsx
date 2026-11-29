"use client";

import { useRef, type ChangeEvent } from "react";
import { useEditorStore } from "../../store/editorStore";

function readMeta(
  url: string
): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () =>
      resolve({
        duration: v.duration || 0,
        width: v.videoWidth,
        height: v.videoHeight,
      });
    v.onerror = () => resolve({ duration: 0, width: 0, height: 0 });
    v.src = url;
  });
}

/**
 * Adds a full-frame video layer — a real second video track that can sit above
 * or below the main clip, with its own audio, blend mode and keyframes.
 */
export default function AddVideoLayerButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const meta = await readMeta(url);
      if (!meta.width || !meta.duration) {
        alert("Could not read this video.");
        continue;
      }
      useEditorStore.getState().addOverlay(
        {
          id: crypto.randomUUID(),
          name: file.name,
          url,
          kind: "video",
          ...meta,
        },
        { fullFrame: true }
      );
    }
    e.target.value = "";
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        multiple
        onChange={onFiles}
        className="hidden"
      />
      <button
        disabled={!hasTimeline}
        title={hasTimeline ? "" : "Import a video first"}
        onClick={() => inputRef.current?.click()}
        className="rounded border border-cyan-400/50 px-3 py-2 text-sm font-semibold text-cyan-300 hover:bg-cyan-400/10 disabled:opacity-40"
      >
        + Add video layer
      </button>
    </>
  );
}
