import AspectSelect from "../../components/editor/AspectSelect";
import ExportButton from "../../components/editor/ExportButton";
import MediaPanel from "../../components/editor/MediaPanel";
import PreviewPlayer from "../../components/editor/PreviewPlayer";
import PropertiesPanel from "../../components/editor/PropertiesPanel";
import Timeline from "../../components/editor/Timeline";

export default function EditorPage() {
  return (
    <div className="grid h-screen grid-rows-[48px_1fr_260px] bg-neutral-950 text-neutral-100">
      <header className="flex items-center justify-between border-b border-neutral-800 px-4">
        <span className="font-bold">
          Cut<span className="text-cyan-400">room</span>
        </span>
        <div className="flex items-center gap-3">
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