"use client";

import { useRef, useCallback } from "react";
import { useEditorStore } from "../../../store/editorStore";

/** Single hidden file input used by every mobile import entry point ("+" tile and
 * "Add audio" row). The accept type is switched programmatically so there is exactly
 * one <input type=file> in the DOM. */
export default function MobileFileInput() {
  const input = useRef<HTMLInputElement>(null);
  const addClip = useEditorStore((s) => s.addClip);
  const addAudio = useEditorStore((s) => s.addAudio);

  const handleChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      const accept = e.target.accept;
      for (const file of files) {
        const url = URL.createObjectURL(file);
        if (accept.includes("video")) {
          const meta = await readVideoMeta(url);
          addClip({
            id: crypto.randomUUID(),
            name: file.name,
            url,
            ...meta,
          });
        } else if (accept.includes("audio")) {
          const duration = await readAudioDuration(url);
          if (!duration) {
            alert("Could not read this audio file. Try mp3, wav or m4a.");
            continue;
          }
          addAudio({
            id: crypto.randomUUID(),
            name: file.name,
            url,
            duration,
          });
        }
      }
      e.target.value = "";
    },
    [addClip, addAudio]
  );

  return (
    <input ref={input} type="file" accept="video/*" multiple hidden onChange={handleChange} />
  );
}

function readVideoMeta(url: string): Promise<{ duration: number; width: number; height: number }> {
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

function readAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const a = document.createElement("audio");
    a.preload = "metadata";
    a.onloadedmetadata = () =>
      resolve(Number.isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => resolve(0);
    a.src = url;
  });
}
