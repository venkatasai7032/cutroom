"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { groupResults, rankCommands, type PaletteCommand } from "../../lib/palette";
import { autoHighlight } from "../../engine/highlight";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
/**
 * Cmd/Ctrl+K command palette. Every entry is a plain store call, so the
 * palette never gets out of sync with the buttons around it.
 */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");

  const commands = useMemo<PaletteCommand[]>(() => {
    const ed = () => useEditorStore.getState();
    const pr = () => useProjectStore.getState();
    return [
      {
        id: "play",
        title: "Play / pause",
        group: "Edit",
        keywords: "space transport",
        run: () => ed().togglePlay(),
      },
      {
        id: "split",
        title: "Split at playhead",
        group: "Edit",
        keywords: "cut scissors s",
        run: () => ed().splitAtPlayhead(),
      },
      {
        id: "split-text",
        title: "Split text at playhead",
        group: "Edit",
        keywords: "cut caption text scissors",
        run: () => ed().splitTextAtPlayhead(),
      },
      {
        id: "split-audio",
        title: "Split audio at playhead",
        group: "Edit",
        keywords: "cut music audio scissors",
        run: () => ed().splitAudioAtPlayhead(),
      },
      {
        id: "delete",
        title: "Delete selection",
        group: "Edit",
        keywords: "remove delete",
        run: () => ed().deleteSelected(),
      },
      {
        id: "duplicate",
        title: "Duplicate selection",
        group: "Edit",
        keywords: "copy clone",
        run: () => ed().duplicateSelected(),
      },
      {
        id: "undo",
        title: "Undo",
        group: "Edit",
        keywords: "back revert",
        run: () => ed().undo(),
      },
      {
        id: "redo",
        title: "Redo",
        group: "Edit",
        keywords: "forward again",
        run: () => ed().redo(),
      },
      {
        id: "text",
        title: "Add text",
        group: "Text",
        keywords: "title caption label",
        run: () => ed().addText(),
      },
      {
        id: "highlight",
        title: "Highlight reel",
        group: "AI",
        keywords: "best moments auto summarise",
        run: () => {
          void autoHighlight().catch(() => undefined);
        },
      },
      {
        id: "normalise",
        title: "Toggle loudness normalisation",
        group: "Audio",
        keywords: "lufs level volume export",
        run: () => pr().setNormalizeAudio(!pr().normalizeAudio),
      },
      {
        id: "denoise",
        title: "Cycle noise reduction",
        group: "Audio",
        keywords: "hiss hum clean off mild strong",
        run: () => {
          const next =
            pr().denoise === "off"
              ? "mild"
              : pr().denoise === "mild"
                ? "strong"
                : "off";
          pr().setDenoise(next);
        },
      },
      {
        id: "voice",
        title: "Toggle voice enhance",
        group: "Audio",
        keywords: "dialogue eq clean podcast",
        run: () => pr().setVoiceEnhance(!pr().voiceEnhance),
      },
      {
        id: "duck",
        title: "Toggle music ducking",
        group: "Audio",
        keywords: "auto volume speech",
        run: () => pr().setDuckMusic(!pr().duckMusic),
      },
      {
        id: "fast",
        title: "Toggle fast proxy preview",
        group: "View",
        keywords: "performance smooth playback",
        run: () => pr().setFastPreview(!pr().fastPreview),
      },
    ];
  }, []);

  const results = useMemo(() => rankCommands(commands, query), [commands, query]);
  const groups = useMemo(() => groupResults(results), [results]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  const runCommand = useCallback(
    (cmd: PaletteCommand) => {
      close();
      try {
        cmd.run();
      } catch {
        setBusy("That command could not run.");
      }
    },
    [close]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => {
          if (v) return false;
          setQuery("");
          setActive(0);
          return true;
        });
        return;
      }
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) =>
          results.length ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === "Enter") {
        const cmd = results[active];
        if (cmd) {
          e.preventDefault();
          runCommand(cmd);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, active, close, runCommand]);

  useEffect(() => {
    const openIt = () => {
      setQuery("");
      setActive(0);
      setOpen(true);
    };
    window.addEventListener("cutroom:palette", openIt);
    return () => window.removeEventListener("cutroom:palette", openIt);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[12vh]"
      onClick={close}
      role="presentation"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-neutral-700 bg-neutral-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-neutral-800 px-3">
          <span className="text-xs text-neutral-500">⌘K</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Type a command… (undo, caption, loudness)"
            className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-neutral-600"
            aria-label="Command"
          />
        </div>
        <div className="max-h-[50vh] overflow-y-auto py-1">
          {results.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-neutral-500">
              No command matches “{query}”.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.group}>
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-600">
                {g.group}
              </p>
              {g.items.map((cmd) => {
                const index = results.indexOf(cmd);
                return (
                  <button
                    key={cmd.id}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => runCommand(cmd)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                      index === active ? "bg-cyan-500/15 text-cyan-200" : "text-neutral-200"
                    }`}
                  >
                    <span>{cmd.title}</span>
                    {cmd.group === "AI" && (
                      <span className="text-[10px] text-neutral-500">on-device</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="border-t border-neutral-800 px-3 py-2 text-[11px] text-neutral-500">
          {busy || "↑↓ choose · Enter run · Esc close"}
        </p>
      </div>
    </div>
  );
}
