import Link from "next/link";
import { InstallAppButton } from "@/components/InstallAppButton";

type FEATURE = {
  title: string;
  body: string;
};

const FEATURES: FEATURE[] = [
  {
    title: "Layered timeline",
    body: "Drag, trim, split, snap and zoom. Copy, paste and duplicate in one keystroke.",
  },
  {
    title: "Karaoke captions",
    body: "Whisper AI transcribes on your device with word-level timing, then highlights each word.",
  },
  {
    title: "Auto cut silence",
    body: "Cuts dead air out of talking videos and keeps your looks, speed and transitions.",
  },
  {
    title: "Rich text engine",
    body: "Outlines, plates, letter spacing, shadows, 10 presets and pixel-accurate export.",
  },
  {
    title: "Cinematic looks",
    body: "20 one-tap grades from teal & orange to film noir, plus manual colour controls.",
  },
  {
    title: "Blend modes & keyframes",
    body: "Screen, multiply, overlay and more on overlays, animated with keyframes.",
  },
  {
    title: "Audio that behaves",
    body: "Real waveforms, fade in / out, per-clip volume, voiceover and beat detection.",
  },
  {
    title: "Stickers & shapes",
    body: "Emoji stickers and vector shapes in any colour, dropped straight onto the timeline.",
  },
  {
    title: "Auto reframe",
    body: "Track the subject on-device and reframe 16:9 footage for Reels and Shorts automatically.",
  },
  {
    title: "Masks with keyframes",
    body: "Circle, box or linear masks with feather, invert and animation — spotlight, reveal or blur part of any clip.",
  },
  {
    title: "Second video track",
    body: "Stack full-frame video layers with cover / contain framing, their own audio and blend modes.",
  },
  {
    title: "AI background removal",
    body: "Cut yourself (or a product) out of any clip on your own machine — no upload, no green screen.",
  },
  {
    title: "Edit by transcript",
    body: "Delete a word and the video, audio and captions cut with it — transcribed on your device.",
  },
  {
    title: "Beat sync",
    body: "Finds the BPM, puts markers on the timeline, snaps edits and cuts the video on the beat.",
  },
  {
    title: "Export anything",
    body: "Up to 4K MP4 or WebM, 24/30/60 fps, four quality levels. No watermark.",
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

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.14),transparent_55%)]"
      />
      <div className="relative mx-auto flex max-w-5xl flex-col gap-12 px-5 py-16">
        <header className="flex flex-col items-start gap-5">
          <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs font-semibold tracking-wide text-cyan-300">
            Runs 100% in your browser · no signup • 100% free
          </span>
          <h1 className="text-5xl font-black leading-tight sm:text-6xl">
            Cut<span className="text-cyan-400">room</span>
          </h1>
          <p className="max-w-2xl text-lg text-neutral-300">
            A serious video editor in a browser tab. Keyframes, blend modes,
            karaoke captions, silence removal and 4K export — your footage never
            leaves your device.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <InstallAppButton />
            <Link
              href="/editor"
              className="rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-black transition hover:bg-cyan-300"
            >
              Start editing free
            </Link>
            <Link
              href="/projects"
              className="rounded-lg border border-neutral-700 px-6 py-3 font-semibold text-neutral-200 transition hover:border-neutral-500"
            >
              Your projects
            </Link>
            <span className="text-sm text-neutral-500">
              4K export · no watermark · no signup
            </span>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500">
            <li>· Footage never leaves your device</li>
            <li>· Works offline once installed</li>
            <li>· Projects saved automatically</li>
          </ul>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
              <h2 className="text-sm font-semibold text-cyan-300">{f.title}</h2>
              <p className="mt-1 text-sm leading-snug text-neutral-400">
                {f.body}
              </p>
            </div>
          ))}
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
              <span className="text-xs font-bold text-cyan-400">{s.step}</span>
              <h3 className="mt-1 text-sm font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm leading-snug text-neutral-400">{s.body}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-6">
          <h2 className="text-xl font-bold text-white">
            100% free. No watermark. No signup. Your videos never leave your
            device.
          </h2>
          <p className="mt-2 text-sm text-neutral-400">
            4K export, AI auto captions, silence cut, beat sync, reframe, brand
            kit and templates — every tool is unlocked and runs locally in your
            browser.
          </p>
          <Link
            href="/editor"
            className="mt-4 inline-block rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
          >
            Start editing
          </Link>
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
          <h2 className="text-lg font-semibold">Questions</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {FAQS.map((f) => (
              <div key={f.q}>
                <dt className="text-sm font-semibold text-neutral-200">
                  {f.q}
                </dt>
                <dd className="mt-0.5 text-sm leading-snug text-neutral-400">
                  {f.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
          <h2 className="text-lg font-semibold">Why Cutroom</h2>
          <ul className="mt-3 grid gap-2 text-sm text-neutral-300 sm:grid-cols-2">
            <li>
              · Private by design: no uploads, no account, no watermark.
            </li>
            <li>
              · AI captions and silence cutting run locally on your device.
            </li>
            <li>
              · 4K exports and every tool included free.
            </li>
          </ul>
        </section>

        <footer className="flex flex-wrap items-center gap-4 pb-8 text-xs text-neutral-600">
          <span>
            Built with Next.js, WebCodecs and mediabunny.
          </span>
          <Link href="/privacy" className="hover:text-cyan-300">
            Privacy Policy
          </Link>
        </footer>
      </div>
    </main>
  );
}
