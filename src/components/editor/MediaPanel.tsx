"use client";

import { useRef, type ChangeEvent } from "react";
import { useEditorStore } from "../../store/editorStore";
import { fmtTime } from "../../lib/timeline";

function readDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(v.duration || 0);
    v.onerror = () => resolve(0);
    v.src = url;
  });
}

export default function MediaPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const clips = useEditorStore((s) => s.clips);
  const addClip = useEditorStore((s) => s.addClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const addToTimeline = useEditorStore((s) => s.addToTimeline);

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const duration = await readDuration(url);
      addClip({ id: crypto.randomUUID(), name: file.name, url, duration });
    }
    e.target.value = "";
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        multiple
        onChange={onFiles}
        className="hidden"
      />
      <button
        onClick={() => inputRef.current?.click()}
        className="rounded bg-cyan-400 px-3 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
      >
        + Import video
      </button>
      <ul className="flex-1 space-y-2 overflow-y-auto">
        {clips.map((c) => (
          <li
            key={c.id}
            className="flex items-center justify-between rounded border border-neutral-800 px-2 py-2 text-sm"
          >
            <span className="truncate">{c.name}</span>
            <span className="ml-2 flex items-center gap-2 text-neutral-400">
              {fmtTime(c.duration)}
              <button
                title="Add to timeline"
                onClick={() => addToTimeline(c.id)}
                className="rounded bg-neutral-800 px-2 hover:text-cyan-400"
              >
                +
              </button>
              <button
                title="Remove"
                onClick={() => removeClip(c.id)}
                className="hover:text-red-400"
              >
                x
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}