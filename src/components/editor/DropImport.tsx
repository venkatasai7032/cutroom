"use client";

import { useEffect, useState } from "react";
import { useEditorStore, type AudioClip, type Clip } from "../../store/editorStore";
import { styleLatestSegment } from "../../engine/recipes";

function videoMeta(url: string): Promise<Clip> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () =>
      resolve({
        id: crypto.randomUUID(),
        name: "Dropped video",
        url,
        width: v.videoWidth || 1280,
        height: v.videoHeight || 720,
        duration: Number.isFinite(v.duration) ? v.duration : 0,
      });
    v.onerror = () =>
      resolve({ id: crypto.randomUUID(), name: "Dropped video", url, width: 1280, height: 720, duration: 0 });
    v.src = url;
  });
}

function audioMeta(url: string, name: string): Promise<AudioClip | null> {
  return new Promise((resolve) => {
    const a = document.createElement("audio");
    a.preload = "metadata";
    a.onloadedmetadata = () =>
      resolve({
        id: crypto.randomUUID(),
        name,
        url,
        duration: Number.isFinite(a.duration) ? a.duration : 0,
      });
    a.onerror = () => resolve(null);
    a.src = url;
  });
}

function imageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 1080, height: 1080 });
    img.src = url;
  });
}

/** Drop video, audio or images anywhere in the editor to import them. */
export default function DropImport() {
  const [dragging, setDragging] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) =>
      !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");

    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };

    const onDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      let added = 0;
      for (const file of files) {
        const url = URL.createObjectURL(file);
        if (file.type.startsWith("video/")) {
          const clip = await videoMeta(url);
          if (clip.duration <= 0) continue;
          useEditorStore.getState().addClip({ ...clip, name: file.name });
          styleLatestSegment();
          added++;
        } else if (file.type.startsWith("audio/")) {
          const clip = await audioMeta(url, file.name);
          if (!clip) continue;
          useEditorStore.getState().addAudio(clip);
          added++;
        } else if (file.type.startsWith("image/")) {
          const size = await imageSize(url);
          useEditorStore.getState().addOverlay({
            id: crypto.randomUUID(),
            name: file.name,
            url,
            kind: "image",
            width: size.width,
            height: size.height,
            duration: 0,
          });
          added++;
        } else {
          URL.revokeObjectURL(url);
        }
      }
      if (added > 0) {
        setMsg(`${added} file${added === 1 ? "" : "s"} imported.`);
        setTimeout(() => setMsg(""), 3000);
      } else if (files.length > 0) {
        setMsg("Those files could not be imported.");
        setTimeout(() => setMsg(""), 3000);
      }
    };

    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  if (!dragging && !msg) return null;

  return (
    <>
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-cyan-500/10 backdrop-blur-sm">
          <div className="rounded-xl border-2 border-dashed border-cyan-400 bg-neutral-950/80 px-8 py-6 text-center text-sm text-cyan-200">
            Drop video, audio or images to import
          </div>
        </div>
      )}
      {msg && (
        <div className="fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-200 shadow-lg">
          {msg}
        </div>
      )}
    </>
  );
}
