import Link from "next/link";
import { InstallAppButton } from "@/components/InstallAppButton";
import AdSlot from "@/components/ads/AdSlot";

type FEATURE = {
  title: string;
  body: string;
  icon: string;
};

const ICONS: Record<string, string> = {
  layers:
    "M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17.5l9 5 9-5",
  captions:
    "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  scissors:
    "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12",
  type: "M4 7V4h16v3M9 20h6M12 4v16",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M19.78 4.22l-1.42 1.42",
  sliders:
    "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  volume:
    "M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14",
  smile:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01",
  crop: "M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  stack: "M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5",
  user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a7 7 0 0 1 14 0v1",
  fileText:
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM9 13h6M9 17h6M14 2v6h6",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  upload:
    "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  check: "M20 6L9 17l-5-5",
  sparkles:
    "M12 3l1.9 5.8L20 10.6l-6.1 1.8L12 18.2l-1.9-5.8L4 10.6l6.1-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z",
  chevron: "M6 9l6 6 6-6",
};

function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? "h-5 w-5"}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 shadow-lg shadow-cyan-500/25">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor" aria-hidden="true">
          <path d="M7 4.5v15l13-7.5-13-7.5z" />
        </svg>
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight text-white">
        Cut<span className="text-gradient">room</span>
      </span>
    </Link>
  );
}

const FEATURES: FEATURE[] = [
  {
    title: "Karaoke captions",
    body: "Whisper AI transcribes on your device with word-level timing, then highlights each word as it plays.",
    icon: "captions",
  },
  {
    title: "Layered timeline",
    body: "Drag, trim, split, snap and zoom. Copy, paste and duplicate in one keystroke.",
    icon: "layers",
  },
  {
    title: "Auto cut silence",
    body: "Cuts dead air out of talking videos and keeps your looks, speed and transitions.",
    icon: "scissors",
  },
  {
    title: "Rich text engine",
    body: "Outlines, plates, letter spacing, shadows, 10 presets and pixel-accurate export.",
    icon: "type",
  },
  {
    title: "Cinematic looks",
    body: "20 one-tap grades from teal & orange to film noir, plus manual colour controls.",
    icon: "sun",
  },
  {
    title: "Blend modes & keyframes",
    body: "Screen, multiply, overlay and more on overlays, animated with keyframes.",
    icon: "sliders",
  },
  {
    title: "Audio that behaves",
    body: "Real waveforms, fade in / out, per-clip volume, voiceover and beat detection.",
    icon: "volume",
  },
  {
    title: "Stickers & shapes",
    body: "Emoji stickers and vector shapes in any colour, dropped straight onto the timeline.",
    icon: "smile",
  },
  {
    title: "Auto reframe",
    body: "Track the subject — or the face — on-device and reframe 16:9 footage for Reels and Shorts automatically.",
    icon: "crop",
  },
  {
    title: "Masks with keyframes",
    body: "Circle, box or linear masks with feather, invert and animation — spotlight, reveal or blur part of any clip.",
    icon: "eye",
  },
  {
    title: "Second video track",
    body: "Stack full-frame video layers with cover / contain framing, their own audio and blend modes.",
    icon: "stack",
  },
  {
    title: "AI background removal",
    body: "Cut yourself (or a product) out of any clip on your own machine — no upload, no green screen.",
    icon: "user",
  },
  {
    title: "Edit by transcript",
    body: "Delete a word and the video, audio and captions cut with it — transcribed on your device.",
    icon: "fileText",
  },
  {
    title: "Beat sync",
    body: "Finds the BPM, puts markers on the timeline, snaps edits and cuts the video on the beat.",
    icon: "activity",
  },
  {
    title: "Export anything",
    body: "Up to 4K MP4 or WebM, 24/30/60 fps, four quality levels. No watermark.",
    icon: "upload",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Drop your clips",
    body: "Phone footage, screen recordings, audio — nothing uploads.",
  },
  {
    step: "2",
    title: "Let it do the boring part",
    body: "Captions, silence cuts, reframing and beat marks, on-device.",
  },
  {
    step: "3",
    title: "Export and post",
    body: "9:16, 1:1 or 4K, straight to your gallery. No watermark.",
  },
];

const STATS: [string, string][] = [
  ["4K", "max export quality"],
  ["40+", "editing tools"],
  ["0", "files uploaded"],
  ["100%", "free · no watermark"],
];

const FAQS = [
  {
    q: "Where do my videos go?",
    a: "Nowhere. Import, edit and export all happen in the browser tab; the files sit in this browser's storage.",
  },
  {
    q: "Do I need an account?",
    a: "No. There is no login at all. Your projects are listed at /projects on this device.",
  },
  {
    q: "What happens if I clear my browser data?",
    a: "Projects are removed with it — export a Project backup (.json) or your videos to keep them.",
  },
  {
    q: "Can I use it offline?",
    a: "Yes. Install it from the browser (Add to home screen) and the editor opens without a network.",
  },
];

const CLIPS_V1 = [
  { label: "intro.mp4", w: "w-[34%]", c: "from-cyan-500/80 to-cyan-600/80" },
  { label: "b-roll.mp4", w: "w-[26%]", c: "from-sky-500/80 to-blue-600/80" },
  { label: "outro.mp4", w: "w-[30%]", c: "from-indigo-500/80 to-violet-600/80" },
];

function EditorMockup() {
  return (
    <div className="anim-rise relative mx-auto mt-16 w-full max-w-5xl" style={{ animationDelay: "0.15s" }}>
      <div className="pointer-events-none absolute -top-16 left-1/2 h-72 w-[80%] -translate-x-1/2 rounded-full bg-cyan-500/20 blur-3xl" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/90 shadow-[0_50px_140px_-30px_rgba(0,0,0,0.9)] backdrop-blur">
        {/* Window chrome */}
        <div className="flex items-center gap-3 border-b border-white/5 bg-white/[0.03] px-4 py-3">
          <span className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          </span>
          <span className="mx-auto hidden rounded-md bg-white/[0.06] px-3 py-1 text-[11px] text-neutral-400 sm:block">
            cutroom.app/editor
          </span>
          <span className="ml-auto rounded-md bg-gradient-to-r from-cyan-400 to-sky-500 px-2.5 py-1 text-[11px] font-bold text-neutral-950 sm:ml-0">
            Export
          </span>
        </div>
        <div className="grid grid-cols-[40px_1fr] sm:grid-cols-[44px_1fr_170px]">
          {/* Rail */}
          <div className="flex flex-col items-center gap-3 border-r border-white/5 py-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={`h-6 w-6 rounded-lg ${i === 1 ? "bg-cyan-400/25 ring-1 ring-cyan-300/50" : "bg-white/[0.06]"}`}
              />
            ))}
          </div>
          {/* Preview */}
          <div className="p-4">
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-cyan-600 via-sky-700 to-indigo-800">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(255,255,255,0.25),transparent_55%)]" />
              <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/20 shadow-xl ring-1 ring-white/40 backdrop-blur">
                <svg viewBox="0 0 24 24" className="ml-0.5 h-6 w-6 text-white" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l13-7.5-13-7.5z" />
                </svg>
              </span>
              <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-md bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                This is
                <span className="rounded bg-cyan-400 px-1 font-bold text-neutral-950">auto</span>
                captions
              </span>
              <span className="absolute left-3 top-3 rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-bold text-cyan-200 backdrop-blur">
                4K
              </span>
            </div>
          </div>
          {/* Inspector */}
          <div className="hidden border-l border-white/5 p-4 sm:block">
            <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Clip</p>
            <div className="mt-3 space-y-2.5">
              <div className="h-2 w-3/4 rounded bg-white/10" />
              <div className="h-2 w-1/2 rounded bg-white/[0.07]" />
              <div className="pt-1">
                <div className="flex justify-between text-[10px] text-neutral-400">
                  <span>Opacity</span>
                  <span className="text-cyan-300">82%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-white/10">
                  <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-cyan-400 to-sky-500" />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 text-[10px] text-neutral-400">
                <span>Tracked erase</span>
                <span className="flex h-4 w-7 items-center rounded-full bg-cyan-400/80 px-0.5">
                  <span className="ml-auto h-3 w-3 rounded-full bg-white" />
                </span>
              </div>
              <div className="h-2 w-2/3 rounded bg-white/[0.07]" />
            </div>
          </div>
        </div>
        {/* Timeline */}
        <div className="relative border-t border-white/5 bg-white/[0.015] px-4 pb-4 pt-3">
          <div className="mb-2 flex justify-between text-[9px] text-neutral-600">
            {["0:00", "0:05", "0:10", "0:15", "0:20", "0:25"].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="space-y-1.5">
            <div className="flex h-5 items-center rounded-md bg-violet-500/30 px-0 text-[9px] font-semibold text-violet-100">
              <span className="w-[18%] truncate rounded-md bg-violet-500/70 px-1.5 py-1">overlay</span>
            </div>
            <div className="flex h-7 gap-1">
              {CLIPS_V1.map((c) => (
                <span
                  key={c.label}
                  className={`flex items-center truncate rounded-md bg-gradient-to-r px-2 text-[9px] font-semibold text-white ${c.w} ${c.c}`}
                >
                  {c.label}
                </span>
              ))}
            </div>
            <div className="flex h-5 items-end gap-[2px] rounded-md bg-emerald-500/10 px-1.5 py-1">
              {[40, 65, 30, 80, 55, 90, 45, 70, 35, 85, 50, 75, 60, 95, 42, 68, 52, 82, 38, 72].map((h, i) => (
                <span key={i} className="w-full rounded-sm bg-emerald-400/60" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <span className="absolute bottom-1 top-1 left-[38%] w-px bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]" aria-hidden="true" />
        </div>
      </div>
      {/* Floating chips */}
      <div className="glass anim-floaty absolute -left-3 top-14 hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-100 shadow-xl md:flex">
        <Icon name="sparkles" className="h-4 w-4 text-cyan-300" />
        Magic erase · tracked
      </div>
      <div
        className="glass anim-floaty absolute -right-3 bottom-16 hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-100 shadow-xl md:flex"
        style={{ animationDelay: "1.2s" }}
      >
        <Icon name="check" className="h-4 w-4 text-emerald-300" />
        Captions · 6 languages
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.13),transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(99,102,241,0.10),transparent_50%)]" />
      </div>

      {/* Nav */}
      <nav className="sticky top-0 z-40 border-b border-white/5 bg-neutral-950/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Logo />
          <div className="hidden items-center gap-7 text-sm text-neutral-400 md:flex">
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#faq" className="transition hover:text-white">FAQ</a>
          </div>
          <Link
            href="/editor"
            className="rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-sm font-bold text-neutral-950 shadow-lg shadow-cyan-500/25 transition hover:shadow-cyan-400/40"
          >
            Open editor
          </Link>
        </div>
      </nav>

      <div className="relative mx-auto flex max-w-6xl flex-col px-5 pb-24">
        {/* Hero */}
        <header className="flex flex-col items-center pt-20 text-center sm:pt-24">
          <span className="anim-rise inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cyan-200">
            <Icon name="sparkles" className="h-3.5 w-3.5" />
            100% free · no signup · runs in your browser
          </span>
          <h1
            className="anim-rise font-display mt-7 max-w-3xl text-5xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl"
            style={{ animationDelay: "0.08s" }}
          >
            A serious video editor,
            <br />
            <span className="text-gradient">right in your browser.</span>
          </h1>
          <p
            className="anim-rise mt-6 max-w-2xl text-balance text-lg leading-relaxed text-neutral-400"
            style={{ animationDelay: "0.16s" }}
          >
            Keyframes, blend modes, karaoke captions, silence removal and 4K
            export — your footage never leaves your device.
          </p>
          <div
            className="anim-rise mt-9 flex flex-wrap items-center justify-center gap-3"
            style={{ animationDelay: "0.24s" }}
          >
            <Link
              href="/editor"
              className="rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 px-7 py-3.5 font-display text-base font-bold text-neutral-950 shadow-xl shadow-cyan-500/30 transition hover:shadow-cyan-400/50"
            >
              Start editing free
            </Link>
            <Link
              href="/projects"
              className="glass rounded-full px-7 py-3.5 font-display text-base font-bold text-neutral-100 transition hover:bg-white/[0.08]"
            >
              Your projects
            </Link>
            <InstallAppButton />
          </div>
          <ul
            className="anim-rise mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-neutral-500"
            style={{ animationDelay: "0.32s" }}
          >
            {["Footage never leaves your device", "Works offline once installed", "Projects saved automatically"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Icon name="check" className="h-4 w-4 text-cyan-300" />
                {t}
              </li>
            ))}
          </ul>

          <EditorMockup />

          {/* Stats */}
          <dl className="anim-rise mt-16 grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4" style={{ animationDelay: "0.2s" }}>
            {STATS.map(([n, label]) => (
              <div key={label} className="glass rounded-2xl px-4 py-5">
                <dt className="order-2 mt-1 block text-xs text-neutral-500">{label}</dt>
                <dd className="font-display text-3xl font-extrabold text-white">{n}</dd>
              </div>
            ))}
          </dl>
        </header>

        {/* Features */}
        <section id="features" className="scroll-mt-24 pt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">Features</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Everything you need. <span className="text-gradient">Nothing locked.</span>
            </h2>
            <p className="mt-4 text-neutral-400">
              Every tool is unlocked and runs locally — captions, reframing, beat
              sync and 4K export included.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <article
                key={f.title}
                className={`group rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition duration-300 hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-white/[0.05] ${
                  i === 0 ? "sm:col-span-2 lg:col-span-2" : ""
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/25 to-indigo-500/25 text-cyan-200 ring-1 ring-inset ring-cyan-300/20 transition group-hover:text-cyan-100">
                  <Icon name={f.icon} />
                </span>
                <h3 className="font-display mt-4 text-base font-bold text-white">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">{f.body}</p>
                {i === 0 && (
                  <p className="mt-4 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-300">
                    <span className="opacity-60">Word-by-</span>
                    <span className="opacity-60">word</span>
                    <span className="rounded bg-cyan-400 px-1.5 py-0.5 text-neutral-950">highlighting</span>
                    <span className="opacity-60">in 6 languages</span>
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        <AdSlot
          slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
          className="mx-auto mt-16 w-full max-w-3xl px-2"
        />

        {/* How it works */}
        <section id="how" className="scroll-mt-24 pt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">How it works</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              From clip to post in minutes
            </h2>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
              >
                <span className="font-display text-gradient text-4xl font-extrabold">{s.step}</span>
                <h3 className="font-display mt-3 text-base font-bold text-white">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy */}
        <section className="pt-28">
          <div className="rounded-3xl bg-gradient-to-r from-cyan-400/50 via-white/10 to-indigo-400/50 p-px shadow-2xl shadow-cyan-500/10">
            <div className="flex flex-col items-start gap-6 rounded-[23px] bg-neutral-950/95 p-8 sm:flex-row sm:items-center sm:p-10">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/25 to-indigo-500/25 text-cyan-200 ring-1 ring-inset ring-cyan-300/20">
                <Icon name="shield" className="h-7 w-7" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  100% free. No watermark. No signup.
                  <br className="hidden sm:block" /> Your videos never leave your device.
                </h2>
                <ul className="mt-4 grid gap-2 text-sm text-neutral-300 sm:grid-cols-3">
                  {[
                    "Private by design: no uploads, no account",
                    "AI captions and silence cutting run locally",
                    "Every tool included, forever free",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-1.5">
                      <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 pt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">FAQ</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Questions
            </h2>
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-3">
            {FAQS.map((f) => (
              <details
                key={f.q}
                className="faq-item group rounded-2xl border border-white/[0.08] bg-white/[0.03] px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-3 text-[15px] font-semibold text-neutral-100">
                  {f.q}
                  <Icon name="chevron" className="h-4 w-4 shrink-0 text-cyan-300 transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-neutral-400">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="pt-28">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-500/25 via-sky-600/15 to-indigo-600/25 p-10 text-center ring-1 ring-inset ring-cyan-300/20 sm:p-14">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.18),transparent_60%)]" aria-hidden="true" />
            <h2 className="font-display relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Your next video starts here.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-neutral-300">
              Drop a clip, let Cutroom do the boring part, and export in 4K —
              free, private, and right in this tab.
            </p>
            <Link
              href="/editor"
              className="font-display relative mt-8 inline-block rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 px-8 py-3.5 text-base font-bold text-neutral-950 shadow-xl shadow-cyan-500/30 transition hover:shadow-cyan-400/50"
            >
              Start editing free
            </Link>
          </div>
        </section>

        <AdSlot
          slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME_2}
          className="mx-auto mt-24 w-full max-w-3xl px-2"
        />

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/5 pt-8 text-xs text-neutral-500">
          <span className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-cyan-400 to-indigo-500">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-white" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l13-7.5-13-7.5z" />
              </svg>
            </span>
            Built with Next.js, WebCodecs and mediabunny.
          </span>
          <span className="flex gap-5">
            <Link href="/privacy" className="transition hover:text-cyan-300">Privacy Policy</Link>
            <Link href="/projects" className="transition hover:text-cyan-300">Your projects</Link>
          </span>
        </footer>
      </div>
    </main>
  );
}
