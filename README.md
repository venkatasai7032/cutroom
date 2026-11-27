# Cutroom

**Cutroom** is a free, in-browser video editor by the maker of CapCut‑style edits — but runs entirely on your device. No signup, no uploads: your footage never leaves your machine. Built with Next.js, React and WebCodecs.

![Runs offline](https://img.shields.io/badge/offline-first-success) ![Platform](https://img.shields.io/badge/browser-Chrome%20%7C%20Edge-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## Feature highlights

### Edit like CapCut
- **Timeline editing** — split (`S`), trim by edges, duplicate (`Ctrl/⌘+D`), delete, undo/redo (50 steps)
- **Magnetic snapping** — toggle with the Magnet button; snap while dragging playhead, trims, text/audio/overlay blocks
- **Zoom to fit** — one click fits the whole timeline to the screen; `±` zoom buttons (20–200 px/s)
- **Frame-step** — `←`/`→` steps 1/30 s (frame at 30 fps), `Shift+←/→` steps 1 s, `Home`/`End` jump to start/finish; `F` toggles fullscreen preview
- **Speed control** 0.25×–4× with pitch-preserved audio rate mapping, plus **Optical flow slow-mo** per clip — block-matching motion-compensated frame interpolation (export; real motion estimation, not a crossfade; not neural/RIFE-class; assumes 30 fps source; CPU-heavy on long clips) with **Frame blend** as a lighter option
- **Transitions** — fade, dip-to-black, slide, zoom-in/**out**, wipe **right / left / up**, **iris**, **flash**, applied per cut (preview + export)

### Looks that pop
- **28 looks** (incl. Cinematic, Golden hour, Moody, Teal & Orange, Noir, Bleach bypass, Cross process, Sepia, Vintage film, Day for night, Cyberpunk, Flat log) plus temperature/tint/highlights/shadows/vignette/sharpen — every look is also **keyframeable** (see FX keyframes)
- **Text stroke & outline** and **caption cards** (solid rounded background) — yellow highlight card or black card
- **Text animations** — fade, slide, pop, **slam**, **flicker**, typewriter, with adjustable speed; "Apply to all" for captions
- **Blur-fill background** — portrait clips in a landscape (or square) frame get a blurred cover-fill instead of black bars (CapCut reel style). Toggle in the header.
- **4K-friendly export** — 480p / 720p free · 1080p with Premium (see below)

### Audio power
- **Waveform lane** on the timeline (WebAudio analysis, cached)
- **Per-clip fades** — fade in/out up to 5 s on video-audio, music and voiceover
- **Auto-duck** — music automatically lowers under your voiceover (toggle `Duck`)
- **Master volume** — one fader for the whole mix (top bar)
- **Volume automation** — keyframed gain curve per clip (keys / Swell / Dip presets), drawn on the lane, applied in preview and export
- **Denoise voiceovers** — `Denoise` toggle for export: spectral-subtraction noise reduction on voice tracks, on-device

### Power features (CapCut+)
- **Word-level karaoke captions** — AI places word-by-word timing; the spoken word fills yellow in real time (preview + export)
- **Beat detection + Beat snap** — detects beats in your music, marks them on the ruler, snaps cuts to the rhythm (`Beats` button)
- **Cut on beat** — splits every clip at each detected beat, one undo step
- **Remove silences (AI)** — cuts dead air from voiceovers automatically; speech regions stay, timeline ripples left
- **Auto Enhance** — one-click look for flat footage
- **Safe grid** — rule-of-thirds + center guides in preview (`GRID`)
- **Speed ramping** — Ramp in / Ramp out / Slow-mo punch per clip (curve-normalized; export-accurate)
- **Smart beat-cut** — `Cut on beat` cuts just the selected clip when one is selected
- **Ken Burns** — one-click auto zoom + drift on still-image overlays (editable keyframes)
- **Caption translation** — all captions translated to English / తెలుగు / हिन्दी in a Web Worker (NLLB-200, on-device; no caption text uploaded; first use downloads the model)
- **Freeze frame** — `FREEZE` captures the current frame and holds it full-frame for 2 s (export-accurate)
- **AI voiceover** — Kokoro TTS (on-device) reads any script straight onto the timeline, or fill it from your captions
- **AI background removal** — person cutout on video overlays (MediaPipe, on-device; vendored assets work offline)
- **Auto reframe** — face-tracked crop-fill for portrait exports (export-time analysis)
- **Blend modes** — overlays as a V2 lane: screen/multiply/overlay/… in preview + export
- **Share project** — one self-contained `.cutroom.json` (media embedded); re-open anywhere
- **Publish to YouTube** — after export, upload straight from the browser (needs your own Google OAuth client)

### Movie-maker pro tools
- **Timeline markers** — `M` drops a marker at the playhead (labeled `M1…Mn`); amber diamonds on the ruler, click to jump, Alt+click to delete; saved with the project and carried into Premiere/Resolve XML
- **In/Out export range** — `I` / `O` set the export in/out points; everything outside the band is shaded on the ruler; export renders only that range (source-time clipped, karaoke timings rebased). `Clear IO` resets
- **Letterbox + timecode burn-in** — `BARS` draws 2.39:1 cinematic black bars, `TC` draws `HH:MM:SS:FF` mono timecode (bottom-right); both appear in preview, burn into MP4 export and into `.cutroom.json` shares
- **Scopes** — `SCP` cycles live preview-only exposure monitors: luma waveform → RGB parade → off (~8 Hz, 128 px wide; not a broadcast-calibrated scope)
- **Snap still (PNG)** — `SNAP` downloads the current frame as a PNG (poster frame / social thumbnail; bakes letterbox bars when BARS is on)
- **SRT subtitles** — import `.srt` straight onto the caption track; export your current captions back out as `.srt` (Premiere / Resolve / YouTube Studio compatible)
- **Premiere / DaVinci Resolve XML** — one click exports an `xmeml v4` sequence: back-to-back cuts, source in/out, constant speed, markers, audio lane. Media re-links by file name (copy your media next to the project); grades, FX, transitions, ramps and blend modes do NOT round-trip — re-apply them there
- **J / K / L shuttle** — `J` taps through 1×→2×→4×→8× reverse, `K` pauses, `L` shuttles forward at the same tiers (audio silenced in reverse; reverse video is frame-stepped)
- **Peak normalize** — one click sets a music/voice clip's gain so its loudest peak hits −1 dBFS (decodes the source on-device; max +0 dB)

### Pro workflow
- **AI auto captions** (Whisper, on-device) — English, Hindi, Telugu; fast or better model · **Premium**
- **Templates** — Vlog Intro, Before/After, Countdown 5-4-3-2-1, Motivation Quote, Tutorial Steps, Gaming Highlight, Travel Diary, Reel Hook, Story Time, Podcast Clip: one click applies aspect, look, caption style, texts and transitions
- **Voiceover recording** — record straight into the timeline
- **Audio FX rack** — per audio clip *and* per base-video segment: 3-band EQ (220 Hz / 1 kHz / 5.5 kHz), compressor, generated-impulse reverb, tape-style pitch shift, plus voice presets (Chipmunk / Deep / Radio / Telephone / Hall / Robot). Baked into the MP4 export and live in preview
- **Adjustment layers** — CapCut-style grade overlays (purple lane blocks) that correct the base video non-destructively: levels, temperature/tint, highlights/shadows, vignette, sharpen (preview + export)
- **Shape masks** — rect / ellipse / heart / star masks on the base video (frame-normalized) and on any overlay (box-normalized); preview `clip-path` + canvas export (no feather / invert yet)
- **FX keyframes** — animate any grade parameter over a clip's time: ◆ add at playhead, per-key Smooth/Linear ease, split-aware (S/Cut on beat preserves animation), preview + export accurate
- **Stickers** — 12 built-in SVG sticker badges (WOW, FIRE, 100, SUBSCRIBE…) — offline, no downloads, crisp at any size
- **Multi-track made explicit** — V1 main track + V2…V9 overlay video tracks with a track-label gutter in the timeline; overlay audio gained a **mute** toggle (preview + export)
- **24 offline font stacks** — system-font stacks (sans / serif / mono / display, Telugu Nirmala & Gunjala, Hindi Noto / Kohinoor Devanagari) — no font downloads, works in export
- **Overlays** — image/video picture-in-picture with keyframe animation & presets
- **Export presets** — Reel 9:16 · YouTube 16:9 · Square 1:1 with one tap
- **Auto-save** — project persists in IndexedDB; restore on reopen, history-aware blob GC

### Plans
| Free | Premium (demo unlock) |
| --- | --- |
| 720p export | 1080p HD export |
| Full editor, no watermark | Everything in Free |
| — | AI auto captions (Whisper) |

Payments are not wired yet — tap **Unlock Premium (demo)** in the upgrade dialog (choice persists in `localStorage`).

## Installing

```bash
npm install
```

Note: `kokoro-js` (AI voiceover) pulls in `onnxruntime-node` whose postinstall
downloads large native binaries (~300 MB, from GitHub releases / nuget). If
your network blocks those, `npm install --ignore-scripts` works fine for
browser development — the web runtime needs only `onnxruntime-web`.

## Environment variables (optional)

Copy `.env.example` to `.env.local` and fill in what you need — everything is
optional; the editor works fully offline without any of them:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Enables real Razorpay checkout in the upgrade dialog (₹149/mo, ₹999/yr, INR). Without it: local demo unlock. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Enables the post-export "Upload to YouTube" button. Without it: setup instructions shown. |
| `NEXT_PUBLIC_BASE_PATH` | Subpath deploys only (e.g. GitHub Pages project sites): build-time prefix honored for the vendored MediaPipe assets. |

## Getting started

```bash
npm ci --ignore-scripts   # onnxruntime-node postinstall is flaky; ignore-scripts is fine
npm run dev               # http://localhost:3000
```

Quality gates:

```bash
npm run build             # production build (static export to ./out)
npm run lint              # eslint
npm test                  # vitest unit tests (81 tests)
```

> `npm ci` may fail inside `onnxruntime-node`'s postinstall on restricted networks — use `--ignore-scripts`. The editor itself doesn't need that native binary for core editing.

## Deploy

The app is a static export (`output: "export"`). A `wrangler.jsonc` is included for **Cloudflare Workers/Pages** (`./out` as assets):

```bash
npm run build && npx wrangler deploy
```

Any static host (Vercel, Netlify, GitHub Pages…) works — serve the `out/` directory.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `S` | Split at playhead |
| `T` | Add text |
| `Ctrl/⌘ + D` | Duplicate selected |
| `Del` / `Backspace` | Delete selected |
| `←` / `→` | Step 1 frame (1/30 s) |
| `Shift + ←/→` | Step 1 second |
| `Home` / `End` | Jump to start / end |
| `Ctrl/⌘ + Z` / `Shift + Z` | Undo / redo |

Shortcuts are disabled while a dialog is open.

## Tech stack & architecture

- **Next.js 16 (static export)** + React 19, Tailwind v4, zustand stores (`editorStore`, `projectStore`, `planStore`)
- **Export**: WebCodecs `VideoEncoder` via [mediabunny](https://github.com/Vanilagy/mediabunny) — frames rendered on canvas, audio mixed through `OfflineAudioContext` (with fade envelopes, duck gain and master trim) at 48 kHz
- **Captions**: `@huggingface/transformers` Whisper running on-device (WebGPU with WASM fallback)
- **Persistence**: IndexedDB (`src/lib/db.ts`, single shared connection, tx-completion durability) + debounced autosave (`src/engine/persist.ts`)
- **Undo**: snapshot-based history of the full editing state (clips, segments, texts, audio, overlays) capped at 50 entries

```
src/
  app/            routes (/ and /editor)
  components/     Editor UI (Timeline, PreviewPlayer, PropertiesPanel…)
  engine/         exporter, captions, persistence, voiceover
  lib/            pure logic — audio fades/duck, snapping, peaks, templates, transitions, grade
  store/          zustand stores
```

See [ROADMAP.md](./ROADMAP.md) for the "CapCut kante ekkuva powerful" plan and what ships next.

## Known limitations / roadmap

- **Peaking waveform** renders per audio item; stereo waveforms are mono-mixed.
- **Media longer than the timeline end** (music/overlays extending past video end) is truncated in export but can extend the visible timeline — keep them within the cut for predictable results.
- **Payments** for Premium are intentionally not wired up; the unlock is a local demo flag stored in `localStorage`.
- On-device caption quality depends on the Whisper model size; the large model downloads once and is cached.
- Browser support: Chrome/Edge recommended (WebCodecs + WebGPU). Firefox/Safari have partial support.
- **AI voiceover (Kokoro)** and **AI captions (Whisper)**, **translation (NLLB)** all run on-device; first use of each downloads its model (~80–600 MB). TTS voices are English-only.
- **Auto reframe** and **AI cutout** are MediaPipe models vendored under `public/mediapipe/` (~12 MB total); cutout is best on people, reframe pans horizontally only and is export-time only.
- **Payments (Razorpay)** work with `NEXT_PUBLIC_RAZORPAY_KEY_ID`; static site ⇒ unlock is time-boxed and stored locally, restore via payment id. No subscriptions without a backend.
- **YouTube publish** needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (your own OAuth client); Instagram Reels can't be API-published without a Meta Business app — use the downloaded MP4.
- **Share project** embeds media base64 (~33% inflation); multi-GB projects make multi-GB files. True share links need server storage.
- **Caption translation** quality is machine-translation quality; the first translation downloads an NLLB-200 model (~250–600 MB), afterwards cached. Word-level karaoke timings are dropped on translated captions.
- **Speed ramp** preview tracks the curve with per-frame playbackRate + periodic drift correction; export renders are exact.
- **Denoise** is export-time only and best against steady noise (hiss/fan), not reverb or wind.
- **In/Out export** re-zeros timestamps: captions, gain automation, overlay pose keyframes, karaoke word timings and segment keyframes/fades are all rebased to the range start — but your timeline itself is never modified (range export is non-destructive).
- **Luma scope** is a preview monitor (~8 Hz sampling, 128 px wide), not a calibrated broadcast scope; it shows gross exposure, not delta-E.
- **Xmeml (Premiere/Resolve)** re-links media by file name only — keep the media in the same folder names you had on this device. Constant speed round-trips; ramps, grades, transitions, blend modes, FX and overlay picture-in-picture tracks do not (video+audio base tracks and markers only).
- **J/K/L shuttle** reverse playback is frame-stepped and silent (no reverse audio); forward shuttle plays pitch-shifted audio like a real shuttle.
- **Peak normalize** reads peaks with a sampled scan (stride ≥ 1 sample) — true-peak (inter-sample) overshoot can still exceed −1 dBFS by a fraction of a dB; it is not a broadcast limiter.

## License

MIT — see [LICENSE](./LICENSE). Do whatever you want, attribution appreciated.
