import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-neutral-950 text-neutral-100">
      <h1 className="text-5xl font-bold">
        Cut<span className="text-cyan-400">room</span>
      </h1>
      <p className="text-neutral-400">Edit your video online, free</p>
      <Link
        href="/editor"
        className="rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-black hover:bg-cyan-300"
      >
        Open Editor
      </Link>
    </main>
  );
}
