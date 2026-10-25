"use client";

import { useRef, type ChangeEvent } from "react";
import { useEditorStore } from "../../store/editorStore";

function readImage(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 512,
        height: img.naturalHeight || 512,
      });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

export default function AddImageButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const addOverlay = useEditorStore((s) => s.addOverlay);

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const dim = await readImage(url);
      if (!dim.width) {
        alert("Could not read this image. Try PNG, JPG, WebP or SVG.");
        continue;
      }
      addOverlay({
        id: crypto.randomUUID(),
        name: file.name,
        url,
        kind: "image",
        width: dim.width,
        height: dim.height,
        duration: 0,
      });
    }
    e.target.value = "";
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={onFiles}
        className="hidden"
      />
      <button
        disabled={!hasTimeline}
        title={hasTimeline ? "" : "Import a video first"}
        onClick={() => inputRef.current?.click()}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
      >
        + Add image / sticker
      </button>
    </>
  );
}