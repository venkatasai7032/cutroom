"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AspectSelect from "./AspectSelect";
import ExportButton from "./ExportButton";
import PremiumButton, { PremiumActivator } from "./PremiumButton";
import PremiumModal from "./PremiumModal";
import MediaPanel from "./MediaPanel";
import PreviewPlayer from "./PreviewPlayer";
import PropertiesPanel from "./PropertiesPanel";
import Timeline from "./Timeline";
import LoopToggleButton from "./LoopToggleButton";
import { useIsMobile } from "../../lib/useIsMobile";
import { useEditorStore } from "../../store/editorStore";
import CommandPalette from "./CommandPalette";
import EditorTour from "./EditorTour";
import ProjectTitle from "./ProjectTitle";
import ExportMonitor from "./ExportMonitor";
// Mobile-only editor shell components.
import MobileTimeline from "./mobile/MobileTimeline";
import MobileBottomToolbar from "./mobile/MobileBottomToolbar";
import MobileToolPanel from "./mobile/MobileToolPanel";
import MobileFileInput from "./mobile/MobileFileInput";
import { MobileIcon } from "./mobile/MobileIcons";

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
  // Mobile shell state.
  const [, setPanelCollapsed] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const clips = useEditorStore((s) => s.clips);

  const pickVideo = () => {
    const input = document.querySelector(
      'input[type=file]'
    ) as HTMLInputElement | null;
    input?.click();
  };

  const pickAudio = () => {
    const input = document.querySelector(
      'input[type=file]'
    ) as HTMLInputElement | null;
    if (!input) return;
    input.accept = "audio/*";
    input.click();
    setTimeout(() => {
      input.accept = "video/*";
    }, 0);
  };

  if (!isMobile) {
    return (
      <div className="grid h-screen grid-rows-[48px_1fr_260px] bg-neutral-950 text-neutral-100">
        <CommandPalette />
        <EditorTour />
        <PremiumActivator />
        <PremiumModal />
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
              Projects
            </Link>
            <AspectSelect />
            <PremiumButton />
            <PremiumButton />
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
    <div className="w-full max-w-[100vw] grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[48px_minmax(0,1fr)_200px_auto] bg-neutral-950 text-neutral-100 overflow-hidden">
      <CommandPalette />
        <EditorTour />
        <PremiumActivator />
        <PremiumModal />

      {/* Single hidden file input for all mobile media import. */}
      <MobileFileInput />

      {/* Row 1: Top bar — close (X → /projects), resolution dropdown, Export. Nothing else. */}
      <header className="min-w-0 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-neutral-800 px-3">
        <button
          onClick={() => router.push("/projects")}
          className="shrink-0 rounded bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 hover:bg-neutral-700"
          aria-label="Close"
          title="Close"
        >
          ✕
        </button>
        <div className="min-w-0 flex items-center gap-2 shrink-0">
          <AspectSelect />
        </div>
        <div className="min-w-0 flex items-center gap-2 shrink-0">
          <ExportButton />
        </div>
      </header>

      {/* Row 2: Preview area — video canvas centered, aspect-ratio respected. */}
      <section className="min-w-0 min-h-0 overflow-hidden bg-neutral-950 p-2 relative flex flex-col items-center justify-center">
        <PreviewPlayer />
        {clips.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-neutral-500">
            <MobileIcon size={48} className="text-neutral-700" name="add" />
            <p className="text-sm font-medium">
              Import a video
            </p>
            <button
              onClick={pickVideo}
              className="rounded bg-cyan-400 px-4 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
              aria-label="Import video"
              title="Import video"
            >
              +
            </button>
          </div>
        )}
        {/* Playback controls directly under the preview. */}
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
          <LoopToggleButton className="min-h-[44px] rounded bg-neutral-800 px-2.5 py-1.5 text-xs text-neutral-200 hover:bg-neutral-700" />
        </div>
      </section>

      {/* Row 3: Timeline, fixed height 200px. */}
      <MobileTimeline
        pickVideo={pickVideo}
        pickAudio={pickAudio}
      />

      {/* Row 4: Bottom toolbar. */}
      <MobileBottomToolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        setPanelCollapsed={setPanelCollapsed}
        pickVideo={pickVideo}
        pickAudio={pickAudio}
      />

      {/* Tool panel: only when a tool is open, positioned above the toolbar. */}
      {activeTool && (
        <div className="relative z-30">
          <MobileToolPanel
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            setPanelCollapsed={setPanelCollapsed}
          />
        </div>
      )}
    </div>
  );
}
