"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AspectSelect from "./AspectSelect";
import ExportButton from "./ExportButton";
import MediaPanel from "./MediaPanel";
import PreviewPlayer from "./PreviewPlayer";
import PropertiesPanel from "./PropertiesPanel";
import Timeline from "./Timeline";
import { useIsMobile } from "../../lib/useIsMobile";
import { useUiStore } from "../../store/uiStore";
import { useEditorStore } from "../../store/editorStore";
import LangToggle from "./LangToggle";
import CommandPalette from "./CommandPalette";
import ProjectTitle from "./ProjectTitle";
import ExportMonitor from "./ExportMonitor";
// Mobile-only editor shell components.
import MobileTimeline from "./mobile/MobileTimeline";
import MobileBottomToolbar from "./mobile/MobileBottomToolbar";
import MobileToolPanel from "./mobile/MobileToolPanel";

function Logo() {
  return (
    <span className="font-bold">
      Cut<span className="text-cyan-400">room</span>
    </span>
  );
}

export default function EditorLayout() {
  const isMobile = useIsMobile();
  const router = useRouter();
  const lang = useUiStore((s) => s.lang);
  // Mobile shell state.
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const isPlaying = useEditorStore((s) => s.isPlaying);

  if (!isMobile) {
    return (
      <div className="grid h-screen grid-rows-[48px_1fr_260px] bg-neutral-950 text-neutral-100">
        <CommandPalette />
      <ExportMonitor />
        <ExportMonitor />
        <header className="flex items-center justify-between border-b border-neutral-800 px-4">
          <Logo />
          <div className="flex items-center gap-3">
            <ProjectTitle />
            <button
              onClick={() => window.dispatchEvent(new Event("cutroom:palette"))}
              className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-400 hover:text-neutral-100"
              title="Command palette (⌘K / Ctrl+K)"
            >
              ⌘K
            </button>
            <Link
              href="/projects"
              className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300 hover:border-cyan-400 hover:text-cyan-300"
              title="All projects"
            >
              {lang === "te" ? "ప్రాజెక్ట్‌లు" : "Projects"}
            </Link>
            <LangToggle />
            <AspectSelect />
            <ExportButton />
          </div>
        </header>

        <div className="grid min-h-0 grid-cols-[280px_1fr_300px]">
          <aside className="min-h-0 border-r border-neutral-800 p-3">
            <MediaPanel />
          </aside>
          <section className="min-h-0 overflow-hidden bg-neutral-900 p-3">
            <PreviewPlayer />
          </section>
          <aside className="min-h-0 overflow-y-auto border-l border-neutral-800 p-3">
            <PropertiesPanel />
          </aside>
        </div>

        <footer className="min-h-0 border-t border-neutral-800">
          <Timeline />
        </footer>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh flex-col bg-neutral-950 text-neutral-100 overflow-x-hidden">
      <CommandPalette />

      {/* Top bar: close, resolution dropdown, Export. Nothing else. */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-neutral-800 px-3">
        <button
          onClick={() => router.push("/projects")}
          className="rounded bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 hover:bg-neutral-700"
          aria-label="Close"
          title="Close"
        >
          ✕
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <AspectSelect />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ExportButton />
        </div>
      </header>

      {/* Preview fills the middle; playback controls sit under it. */}
      <section className="flex-1 min-h-0 overflow-hidden bg-neutral-900 p-2 relative">
        <PreviewPlayer />
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2">
          <button
            onClick={() => {
              const st = useEditorStore.getState();
              st.setPlaying(false);
              st.setPlayhead(0);
            }}
            className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] text-neutral-300 hover:bg-neutral-700"
            aria-label="Fullscreen"
            title="Fullscreen"
          >
            <span className="text-neutral-400">⛶</span>
          </button>
          <button
            onClick={undo}
            disabled={!useEditorStore.getState().past.length}
            className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] text-neutral-300 hover:bg-neutral-700 disabled:opacity-40"
            aria-label="Undo"
            title="Undo"
          >
            ↩
          </button>
          <button
            onClick={redo}
            disabled={!useEditorStore.getState().future.length}
            className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] text-neutral-300 hover:bg-neutral-700 disabled:opacity-40"
            aria-label="Redo"
            title="Redo"
          >
            ↪
          </button>
          <button
            onClick={togglePlay}
            className="rounded bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-black hover:bg-cyan-300"
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
        </div>
      </section>

      {/* Timeline below the preview. */}
      <MobileTimeline />

      {/* Bottom toolbar: root / clip / text / audio tools. */}
      <MobileBottomToolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        setPanelCollapsed={setPanelCollapsed}
      />

      {/* Bottom panel: tool controls, max 35dvh, chevron collapses. */}
      <MobileToolPanel
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        setPanelCollapsed={setPanelCollapsed}
        panelCollapsed={panelCollapsed}
      />
    </div>
  );
}
