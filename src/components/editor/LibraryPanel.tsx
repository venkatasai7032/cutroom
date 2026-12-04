"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";
import { t } from "../../lib/i18n";

type LibraryEntry = {
  id: string;
  title: { en: string; te: string };
  url: string;
  mood: string;
  duration: number;
  license: string;
  source: string;
  author: string;
};

type LibraryJson = {
  sfx: LibraryEntry[];
  music: LibraryEntry[];
};

export default function LibraryPanel() {
  const lang = useUiStore((s) => s.lang);
  const addAudio = useEditorStore((s) => s.addAudio);
  const [lib, setLib] = useState<LibraryJson | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/audio/library.json");
        const data = (await res.json()) as LibraryJson;
        if (!cancelled) setLib(data);
      } catch {
        if (!cancelled) setLib({ sfx: [], music: [] });
      }
    })();
    return () => {
      cancelled = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current.load();
      }
    };
  }, []);

  function playPreview(entry: LibraryEntry) {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const a = new Audio(entry.url);
    setPlayingId(entry.id);
    a.play().catch(() => {});
    audioRef.current = a;
    a.onended = () => {
      setPlayingId(null);
    };
  }

  function addToTimeline(entry: LibraryEntry) {
    addAudio({
      id: entry.id,
      name: entry.title[lang === "te" ? "te" : "en"],
      url: entry.url,
      duration: entry.duration,
    });
  }

  if (!lib) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-1">
        <h3 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
          {t(lang, "library")}
        </h3>
      </div>

      <div className="space-y-1 text-xs">
        <p className="font-medium text-neutral-400">{t(lang, "soundEffects")}</p>
        {lib.sfx.map((e) => (
          <div
            key={e.id}
            className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-900/50 px-2 py-2"
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button
                onClick={() => playPreview(e)}
                className="rounded p-1.5 hover:bg-neutral-800"
                title={t(lang, "preview")}
              >
                {playingId === e.id ? (
                  <span className="text-cyan-400">▌▌</span>
                ) : (
                  <span className="text-neutral-400">▶</span>
                )}
              </button>
              <span className="truncate text-neutral-200">
                {e.title[lang === "te" ? "te" : "en"]}
              </span>
              <span className="text-[10px] text-neutral-500">
                {e.mood} • {e.duration.toFixed(2)}s
              </span>
            </div>
            <button
              onClick={() => addToTimeline(e)}
              className="rounded bg-cyan-400 px-2 py-1 text-[10px] font-semibold text-black hover:bg-cyan-300"
            >
              {t(lang, "addToTimeline")}
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-1 text-xs">
        <p className="font-medium text-neutral-400">{t(lang, "music")}</p>
        {lib.music.length === 0 ? (
          <p className="text-[11px] text-neutral-500 italic">
            {t(lang, "noMusicYet")}
          </p>
        ) : (
          lib.music.map((e) => (
            <div
              key={e.id}
              className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-900/50 px-2 py-2"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button
                  onClick={() => playPreview(e)}
                  className="rounded p-1.5 hover:bg-neutral-800"
                  title={t(lang, "preview")}
                >
                  <span className="text-neutral-400">▶</span>
                </button>
                <span className="truncate text-neutral-200">
                  {e.title[lang === "te" ? "te" : "en"]}
                </span>
                <span className="text-[10px] text-neutral-500">
                  {e.mood} • {e.duration.toFixed(2)}s
                </span>
              </div>
              <button
                onClick={() => addToTimeline(e)}
                className="rounded bg-cyan-400 px-2 py-1 text-[10px] font-semibold text-black hover:bg-cyan-300"
              >
                {t(lang, "addToTimeline")}
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
