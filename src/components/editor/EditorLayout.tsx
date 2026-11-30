"use client";

import Link from "next/link";
import { useState } from "react";
import AspectSelect from "./AspectSelect";
import ExportButton from "./ExportButton";
import PlanBadge from "./PlanBadge";
import MediaPanel from "./MediaPanel";
import PreviewPlayer from "./PreviewPlayer";
import PropertiesPanel from "./PropertiesPanel";
import Timeline from "./Timeline";
import { useIsMobile } from "../../lib/useIsMobile";
import { useUiStore } from "../../store/uiStore";
import { t } from "../../lib/i18n";
import LangToggle from "./LangToggle";
import CommandPalette from "./CommandPalette";
import ProjectTitle from "./ProjectTitle";
import ExportMonitor from "./ExportMonitor";

type Sheet = "media" | "props" | null;

function Logo() {
  return (
    <span className="font-bold">
      Cut<span className="text-cyan-400">room</span>
    </span>
  );
}

export default function EditorLayout() {
  const isMobile = useIsMobile();
  const lang = useUiStore((s) => s.lang);
  const [sheet, setSheet] = useState<Sheet>(null);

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
            <PlanBadge />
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

  const tab = (id: "media" | "props", label: string) => (
    <button
      onClick={() => setSheet(sheet === id ? null : id)}
      className={`h-full flex-1 touch-manipulation text-sm font-medium ${
        sheet === id ? "text-cyan-400" : "text-neutral-400"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="relative flex h-dvh flex-col bg-neutral-950 text-neutral-100">
      <CommandPalette />
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-neutral-800 px-3">
        <Logo />
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.dispatchEvent(new Event("cutroom:palette"))}
            className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-400"
            aria-label="Commands"
          >
            ⌘K
          </button>
          <Link
            href="/projects"
            className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300"
            aria-label="All projects"
          >
            {lang === "te" ? "ప్రాజెక్ట్‌లు" : "Projects"}
          </Link>
          <LangToggle />
          <PlanBadge />
            <AspectSelect />
          <ExportButton />
        </div>
      </header>

      <section className="min-h-0 flex-1 overflow-hidden bg-neutral-900 p-2">
        <PreviewPlayer />
      </section>

      <div className="h-[30dvh] max-h-[320px] min-h-[180px] shrink-0 border-t border-neutral-800">
        <Timeline />
      </div>

      <nav className="safe-bottom flex h-14 shrink-0 border-t border-neutral-800 bg-neutral-950">
        {tab("media", t(lang, "media"))}
        {tab("props", t(lang, "properties"))}
      </nav>

      {sheet && (
        <div className="safe-bottom absolute inset-x-0 bottom-14 z-30 h-[46dvh] overflow-y-auto rounded-t-xl border-t border-neutral-700 bg-neutral-950 p-3 shadow-2xl">
          <button
            onClick={() => setSheet(null)}
            className="absolute top-1 right-2 z-10 rounded bg-neutral-800 px-3 py-1.5 text-xs text-neutral-300"
          >
            Close
          </button>
          {sheet === "media" ? <MediaPanel /> : <PropertiesPanel />}
        </div>
      )}
    </div>
  );
}