import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — Cutroom",
  description: "Cutroom privacy policy: everything stays on your device.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <Link href="/" className="text-sm text-cyan-400 hover:text-cyan-300">
          ← Cutroom
        </Link>
        <h1 className="mt-4 text-2xl font-bold">Privacy Policy</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Privacy Policy · Last updated: December 2026
        </p>

        <section className="mt-8 space-y-6 text-sm leading-relaxed text-neutral-300">
          <div>
            <h2 className="font-semibold text-neutral-100">
              Everything stays on your device
            </h2>
            <p className="mt-1">
              Cutroom is an on-device video editor. Your videos, images, audio,
              projects and edits are stored only on your own device (in the
              browser&apos;s IndexedDB storage, or the app&apos;s private
              storage). Nothing is uploaded to any server, and we have no
              server to upload to.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">
              No accounts, no tracking
            </h2>
            <p className="mt-1">
              There is no sign-up, no login and no analytics. Advertising
              appears only inside the export dialog while a video is
              rendering (see the Advertising section below). The app
              itself does not collect, sell or share personal data of any
              kind.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">
              Permissions
            </h2>
            <p className="mt-1">
              The Android app asks for access to your media (videos, images,
              audio), microphone and camera only so that you can import clips
              and record voiceovers inside the editor. These permissions are
              used on-device; the files are never transmitted anywhere.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">AI features</h2>
            <p className="mt-1">
              Captions, silence detection, scene detection and other AI
              features run locally on your device. No cloud AI services are
              used, and your media is never sent to a model provider.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">Deleting your data</h2>
            <p className="mt-1">
              Because everything lives on your device, deleting the app or
              clearing its storage removes all of your data permanently. You
              can also export a project file (`.cutroom`) at any time to keep a
              copy.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">Advertising</h2>
            <p className="mt-1">
              While a video is exporting, the export dialog shows Google
              ads next to the rendering progress — AdSense on the web
              build, AdMob in the Android app. Google and its partners may use cookies and similar
              technologies to serve, measure and (where permitted)
              personalise ads based on your visits to this and other sites.
              Advertising never receives your media, projects or edits —
              those stay on your device. Ads never appear while you are
              editing, they are shown only during rendering — equally for
              free and Premium users — and exporting is never slowed down
              to extend them. You can learn how
              Google uses data and opt out of personalised ads at{" "}
              <span className="text-neutral-200">
                myadcenter.google.com
              </span>
              .
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">Payments</h2>
            <p className="mt-1">
              Premium checkout is handled by our payment provider (such as
              the store you choose at checkout). Card, bank and UPI details
              go directly to that provider — Cutroom never sees or stores
              them. After a successful payment your browser only receives a
              success flag, and your Premium expiry date is stored locally
              on your own device.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-neutral-100">Contact</h2>
            <p className="mt-1">
              Questions about this policy: open an issue on the project
              repository, or use the in-app help.
            </p>
          </div>
          <div>
            <h2 className="font-semibold text-neutral-100">On-device AI models</h2>
            <p className="mt-1">
              Optional AI features (Whisper auto captions, MODNet background removal, CLIP clip
              search, translation and text-to-speech) download their model weights once from
              Hugging Face the first time you use them, and cache them locally on your device.
              No user media, audio, or personal data is ever sent during this download or during
              inference.
            </p>
            <p className="mt-1 text-neutral-400">
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
