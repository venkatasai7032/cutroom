"use client";

import { useRef, type ChangeEvent } from "react";
import { useEditorStore } from "../../store/editorStore";
import { fmtTime } from "../../lib/timeline";
import CaptionsButton from "./CaptionsButton";
import TemplatesButton from "./TemplatesButton";
import TranslateButton from "./TranslateButton";
import SrtButton from "./SrtButton";
import ShareProjectButton from "./ShareProjectButton";
import NewProjectButton from "./NewProjectButton";
import AddImageButton from "./AddImageButton";
import AddVideoOverlayButton from "./AddVideoOverlayButton";

type Meta = { duration: number; width: number; height: number };

function readMeta(url: string): Promise<Meta> {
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

export default function MediaPanel() {
  const videoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const clips = useEditorStore((s) => s.clips);
  const addClip = useEditorStore((s) => s.addClip);
  const addAudio = useEditorStore((s) => s.addAudio);
  const removeClip = useEditorStore((s) => s.removeClip);
  const addToTimeline = useEditorStore((s) => s.addToTimeline);

  async function onVideos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const meta = await readMeta(url);
      if (
        !Number.isFinite(meta.duration) ||
        meta.duration <= 0 ||
        meta.width <= 0 ||
        meta.height <= 0
      ) {
        URL.revokeObjectURL(url);
        alert(`Could not read "${file.name}". Try a common video format like MP4.`);
        continue;
      }
      addClip({ id: crypto.randomUUID(), name: file.name, url, ...meta });
    }
    e.target.value = "";
  }

  async function onMusic(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const duration = await readAudioDuration(url);
      if (!duration) {
        alert("Could not read this audio file. Try mp3, wav or m4a.");
        continue;
      }
      addAudio({ id: crypto.randomUUID(), name: file.name, url, duration });
    }
    e.target.value = "";
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <input
        ref={videoInput}
        type="file"
        accept="video/*"
        multiple
        onChange={onVideos}
        className="hidden"
      />
      <input
        ref={audioInput}
        type="file"
        accept="audio/*"
        onChange={onMusic}
        className="hidden"
      />
      <button
        onClick={() => videoInput.current?.click()}
        className="rounded bg-cyan-400 px-3 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
      >
        + Import video
      </button>
      <button
        onClick={() => audioInput.current?.click()}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700"
      >
        + Add music
      </button>
      <AddImageButton />
      <AddVideoOverlayButton />
      <CaptionsButton />
      <div className="relative">
        <TranslateButton />
      </div>
      <div className="relative">
        <SrtButton />
      </div>
      <TemplatesButton />
      <ShareProjectButton />
      <NewProjectButton />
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