export default function EditorPage() {
  return (
    <div className="grid h-screen grid-rows-[48px_1fr_260px] bg-neutral-950 text-neutral-100">
      <header className="flex items-center justify-between border-b border-neutral-800 px-4">
        <span className="font-bold">
          Cut<span className="text-cyan-400">room</span>
        </span>
        <button className="rounded bg-cyan-400 px-4 py-1.5 text-sm font-semibold text-black">
          Export
        </button>
      </header>

      <div className="grid min-h-0 grid-cols-[280px_1fr_300px]">
        <aside className="border-r border-neutral-800 p-3">Media</aside>
        <section className="flex items-center justify-center bg-black">
          Preview
        </section>
        <aside className="border-l border-neutral-800 p-3">Properties</aside>
      </div>

      <footer className="border-t border-neutral-800 p-3">Timeline</footer>
    </div>
  );
}
