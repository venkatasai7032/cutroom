# Cutroom

A full video editor that runs in the browser. No upload, no account, no
watermark — every frame is decoded, rendered and encoded on your own machine.

Open `/editor` and import a video. That's it.

## What it can do

**Timeline**
- Multi-layer timeline: video, text, overlays (image / video) and audio tracks
- Trim, split, ripple delete, copy / paste / duplicate
- Frame snapping to clip edges, text, audio and the playhead
- Ctrl / Cmd + wheel zoom, fit-to-window, auto-follow playhead
- 50 step undo / redo, keyboard shortcuts for everything

**Video & looks**
- 20 one tap cinematic looks, plus brightness, contrast, saturation, blur,
  temperature, tint, highlights, shadows, vignette and sharpen
- Apply one look to every clip with a single click
- Keyframed scale / position / rotation / opacity on the main clip
- 6 transitions, 0.25x – 4x speed, 9 motion presets (zoom, pan, shake, pulse…)
- Speed ramps: draggable speed curve per clip (slow-mo, hold-then-go, punch)
  with real time remapping in the preview and the export
- Overlay blend modes (screen, multiply, overlay, soft-light, …),
  chroma key, keyframed transforms and 8 overlay rows
- Video layers: add a full-frame second video track with cover / contain /
  stretch framing, its own audio, blend mode and “bring forward / send back”
- AI background removal on any clip or layer, running on your device
  (Xenova/modnet via transformers.js, nothing is uploaded)
- Shape masks (circle, box, linear) with feather, invert, rotation and
  keyframes — on clips and layers, identical in preview and export
- Auto reframe: tracks the subject on your device and keyframes the pan so
  16:9 footage fits a 9:16 project without losing the person
- Sticker & shape library: emoji stickers and vector shapes (circle, box,
  triangle, star, arrow, speech bubble) in any colour, added as layers
- Subtitles: import and export `.srt` (also reads `.vtt`) next to auto captions
- Project backup: save / restore the whole project as one JSON file, media
  included, so a project can move between browsers
- Audio-only export: MP3, M4A (AAC) or WAV, mixed from every track
- Freeze frame: hold the frame under the playhead as a full-frame still
- Reverse clip: play any clip backwards (audio stays muted to match export)
- Keyframe easing per key: smooth, ease in, ease out or linear
- Text-based editing: transcribe the timeline on-device, click words to cut
  them and every track closes the gap ("select fillers" for um / uh / like)
- Templates: Reels Pop, Podcast Clip, YouTube Cinematic, Product Promo and
  Minimal Story apply the aspect, look, captions and transitions in one click
- Brand kit: logo, three colours and two fonts saved in the browser, applied
  to captions or dropped into the video as a layer
- Auto ducking: music drops under dialogue in the preview and the export,
  driven by an on-device speech envelope of the main track
- Sequences: drop another project into the timeline as one named group (its
  media is linked, not re-encoded), fold that group into a single bar, and save
  a group back out as its own project — no media is ever copied
- Volume line: draw the level straight onto a clip (add points, drag, remove),
  start from a preset (fade in / out / both, dip, swell, punch) and copy it to
  every clip in one step —
  the preview and the export follow the same curve, and a split keeps it intact
- Auto duck line: writes the dip under speech straight onto the music track as
  editable automation (attack and release included) instead of a fixed setting
- Multicam audio lock: keep one camera's sound under every angle change, so
  cutting speakers never doubles or drops the room audio
- Cuts on the pause: one tap nudges every cut into the nearest silence, so
  automatic edits stop clipping the first consonant of a line
- J / L cuts: slide a clip's sound up to 1.5 s early or late against its
  picture, or apply a preset (soft / podcast / cinematic) to a single cut or to
  every cut at once — the preview mixes it with Web Audio and the export matches
- LUT import: load `.cube` looks (1D or 3D) and apply them per clip on the GPU
  in the preview and the export
- Fit to a length: retime the whole edit (or just the picked clips) to 15 / 30 /
  60 / 90 seconds or any length you type — content is never cut, only sped up or
  slowed down
- Platform presets: Reels / Shorts, YouTube 4K or 1080p, square, 4:5 and 21:9
  set the frame shape, size and frame rate in one click (the active preset is
  highlighted)
- Project check: verify every clip still has its media, see how much space the
  browser holds and clean up files nothing points at any more
- Android app: the same static build wrapped with Capacitor (`MOBILE.md`) —
  installable PWA in the browser, APK for the Play Store
- Custom easing curves: every keyframe (camera moves and layer animation) takes
  a real cubic-bezier — four presets or your own x1/y1/x2/y2, overshoot
  included — and the preview and the export read the same curve
- Auto B-roll: the quiet gaps of a talking video get covered by your own spare
  clips and images as full-frame cutaways — nothing is cut, the voice keeps
  playing, and one undo takes it all back
- Mirror a shot: flip the picture left to right (selfie footage) without
  touching its camera move — the preview and every export use the same sign
- Punch every cut: a quick zoom into each new shot (normal / tight / normal, or
  every shot) with the size, pan and rotation of your own camera moves kept
- Target size: cap the export at 8 / 16 / 25 / 50 MB (a WhatsApp status, an
  email attachment) and the bitrate is worked backwards from the length — with a
  warning and a one-tap smaller resolution when the cap is too tight
- Speed up pauses: the quiet gaps play at 2× / 3× / 4× on a speed ramp and the
  speech drops back to normal the instant somebody talks — nothing is deleted,
  so looks, transitions and volume stay exactly where they were
- Linked sequences: a project inserted as a sequence remembers where it came
  from, so ⟳ re-reads the source project and swaps the run in place (one undo) —
  the rest of the edit keeps its order
- Relink lost media: a project opened without its files keeps the whole cut as
  offline placeholders — pick each file again (or a whole folder at once, matched
  by name) and only the part the new file no longer covers is trimmed
- Track locks: V / A / T chips lock the picture, music or text track against
  trims, moves, splits and deletes — a refused edit says so in a toast instead
  of silently doing nothing
- Export portion: press I / O (or the buttons) to mark in/out at the playhead —
  drag the marks on the ruler to adjust them —
  the range is shaded on the timeline and exports just that part (GIF and the
  audio / stem exports too) —
  captions, music, overlays and adjustment layers move with it
- Export pause/resume: hold a long render and pick it up where it stopped
- Animation copy/paste: copy camera moves or overlay keyframes and paste them
  onto another clip, stretched to its length
- Version history: snapshots every three minutes, on tab hide, or on demand, with
  one-click restore of the edit list and project settings
- Live session: co-edit the same project from another tab on the device; edits
  sync over a BroadcastChannel and media comes from the local cache
- Phone layout: bottom tab sheets, taller transport buttons, pinch-to-zoom on the
  timeline and safe-area spacing
- Highlight reel: one click scores every scene by speech and beat hits, keeps the
  best until the target length, and cuts the rest
- Look library + plugin hook: save the current grade as a named look, or add one
  from a script with `window.Cutroom.registerLook({ name, fx })`
- Masks keep working through transitions (both sides are composited with cutout
  and shape masks)
- Stabilise: frame-to-frame motion is estimated at 96px and baked into transform
  keyframes with a small zoom, all on the device
- Split-screen presets: side-by-side, stacked or picture-in-picture between a clip
  and its top layer
- GIF export: animated GIFs rendered and LZW-encoded in the browser, with no
  server and no extra library
- Preview softness: blur the preview without touching the export, and mask
  feathers fall back to a software blur on browsers without canvas filters
- Fast proxy preview: edit at up to 854px wide with heavy effects skipped, then
  export at full quality
- Telugu UI: switch the editor between English and తెలుగు; the choice is remembered
- Editable shortcuts: rebind play, split, text, delete, undo, redo, copy, paste
  and duplicate
- Speed curve easing: linear, smooth, ease-in or ease-out between ramp keys
- Compound clips: a named group shows as one bar on the timeline and selects
  together
- Clip reordering: drag the ⠿ grip on a clip to move it anywhere in the timeline
- Pen mask: click freeform points in the preview to cut a custom shape, or start
  from a box preset
- Multi-select and groups: shift-click clips, group them so they select together,
  then duplicate or delete the whole block
- Adjustment layers: a timed grade/filter layer that colours every clip under
  it, previewed with a backdrop filter and baked into the export
- Caption translation: NLLB-200 in the browser turns captions and titles into
  20+ languages, keeping every timing
- Offline narration: MMS voices speak a typed script into the audio track, with
  Telugu, Hindi, Tamil and more
- Voice enhance: a dialogue chain (rumble cut, mud dip, presence and air lift,
  gentle levelling) applied to clip and overlay audio in the preview and export
- Loudness normalisation: every export is measured with ITU-R BS.1770
  K-weighting and brought to -14 / -16 / -19 / -23 LUFS with a -0.2 dBFS peak
  guard, so the mix is as loud as social and podcast platforms expect
- Noise reduction: spectral denoise learns the hiss/hum floor from the quietest
  fifth of each clip and gates it out on the device, mild or strong
- Auto audio crossfade: hard cuts get a 60 ms equal-gain crossfade and micro
  fades, so dialogue joins no longer click
- Stems: export dialogue (clip sound, voice-over, voice enhance) and
  music/effects as separate files that keep the mix balance
- Motion tracking: pins an image or video layer to whatever sits under it,
  template matching frame to frame on the device and writing keyframes
- Media search: type “dog on a beach” and CLIP ranks your clips by what is in
  the picture; falls back to filename matching when the model is unavailable
- Privacy blur: any shape mask can blur what is inside it (faces, plates,
  number plates, bystanders) instead of cutting it out — segments and layers
- Beat-matched ramps: “Match next beat” eases a clip's speed so it ends exactly
  on the next beat marker
- Multicam switcher: sync any number of cameras by their audio, cut between
  angles with the number keys while it plays, or let “Auto cut on speaker”
  find who is talking and build the cuts for you
- Multicam audio sync: “Sync audio with previous clip” compares both clips'
  loudness envelopes on the device and shifts the in/out points to line up
- Style packs: export your looks and project settings to one JSON file and
  import them on another device
- Crash recovery: the session marker survives a crash and the work comes back
  from the one-minute autosnapshot
- Magic edit: one button cuts the dead air, adds karaoke captions
  and applies the right template — all on the device
  no server; the sample keypair is for testing only
- House style: save the look on any clip to the brand kit and re-apply it with
  the brand colours and font in one click
- Help drawer: four-step tour, live shortcut cheat sheet and the privacy note
- Teleprompter: paste a script and it scrolls over the camera while recording
  (never in the exported video), speed and size adjustable
- Templates from the project library: pick one when creating a project and
  every clip you import afterwards inherits the look, speed and transitions
- Background colour: fill the bars of a vertical export instead of black
- Storyboard: frame strip of the timeline with drag-to-reorder thumbnails
- Preview guides: rule-of-thirds and title-safe overlays, remembered per browser
- History panel: every undo step with a plain-language name, click to jump back
  or forward to it
- Colour match: grade a shot to match the one before it, sampled on-device
- Batch export: render the same edit for Reels, feed, portrait and YouTube in
  one run, with per-format progress and downloads
- Record: camera or screen capture straight into the timeline, with a 3-2-1
  countdown and pause / resume, and drop video /
  audio / images anywhere in the editor to import
- Your own templates: save the open project as a template — with a thumbnail
  straight from the clip — and it shows up in every project's library
- Templates: six one-tap recipes (talking head, karaoke reel, product promo,
  podcast clip, travel vlog, beat montage) set the format, look, transitions
  and audio defaults
- Demo project: “Try a demo project” draws three clips on-device with a canvas
  and MediaRecorder, so the editor has something to play and export instantly
- Share sheet: send a finished export straight to WhatsApp / Instagram when the
  browser supports the Web Share API
- Storage guard: the media panel warns before the browser runs out of space
- First-run checklist in the media panel tracks add → style → caption → export
- Project search and sorting in the library
- Project posters: the library shows the first frame of each project, read from
  IndexedDB on the device
- Project library at `/projects`: many projects per browser with rename,
  duplicate, delete and a storage meter; autosave never overwrites them
- Roll edits: hold Alt while dragging a clip edge to move the shared cut point
  between two clips without changing the length of the sequence
- Bookmarks: colour-coded markers on the ruler that snap, seek on click and
  delete with Alt-click; right-click a clip for split, duplicate, copy and
  delete
- Background export: the render lives in a store, so the dialog can be closed
  while a floating monitor keeps the progress, pause and cancel controls
- Editing proxies: 480p WebCodecs copies of each clip keep scrubbing smooth on
  phones, while exports always read the originals
- Colour scopes: live waveform plus RGB histogram over the preview, a WB
  eyedropper that fixes casts from one click, and a LUT strength slider
- Portrait mode: the on-device matte keeps the subject sharp and blurs the
  background, in the preview and in the export
- Caption presets: six subtitle styles (broadcast, streaming, TikTok, karaoke
  gold and box, editorial) applied to every caption at once, with auto-fit
  shrinking long lines so nothing leaves the frame
- Command palette: ⌘K / Ctrl+K runs any action by name, fuzzy matched
- Installable PWA: service worker caches the editor shell, so it opens offline
  after the first visit
- Scene detection: finds shot changes on-device, drops them as violet markers
  that snap, and cuts the timeline at every scene in one click

**Text & captions**
- Pixel accurate text renderer shared by the preview and the exporter
- Outlines, background plates, alignment, letter spacing, line height, shadow,
  UPPERCASE, 10 style presets, in / out animations (fade, slide, pop, typewriter)
- AI auto captions with Whisper — word level timestamps and karaoke highlighting
- Apply one style to every caption at once

**Audio**
- Real decoded waveforms on the timeline
- Fade in / fade out on music clips and video clips
- Per clip volume, voiceover recording
- Auto cut silence: removes dead air while keeping looks and transitions
- Beat sync: local beat detection with BPM, markers on the timeline, snap to
  beats and “cut timeline at beats” (every 1 / 2 / 4 / 8 beats)

**Export**
- MP4 (H.264) or WebM (VP9)
- 480p → 4K, 24 / 30 / 60 fps, four quality levels with a size estimate
- Audio mixed with fades in an OfflineAudioContext
- 100% free. No watermark. No signup. Your videos never leave your device.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Space` | Play / pause |
| `S` | Split at playhead |
| `T` | Add text |
| `Delete` / `Backspace` | Delete selection |
| `Ctrl/Cmd + Z` / `Shift + Z` | Undo / redo |
| `Ctrl/Cmd + C` / `V` / `D` | Copy / paste / duplicate |
| `←` / `→` | Nudge playhead 0.1s (hold `Shift` for 1s) |
| `Home` / `End` | Jump to start / end |
| `Ctrl/Cmd + wheel` | Zoom timeline |

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. Chrome or Edge is recommended: export uses
WebCodecs, and the AI captions use WebGPU when it is available.

> `npm install` needs `--ignore-scripts` in some sandboxes because the ONNX
> runtime postinstall tries to reach NuGet. The browser build does not need it.

## How it works

```
src/
  app/                 Next.js pages (landing + /editor)
  components/editor/   UI: timeline, preview, panels, dialogs
  engine/
    exporter.ts        Offscreen render + WebCodecs encode (mediabunny)
    textRender.ts      Canvas text / karaoke renderer (preview + export)
    captions.ts        Whisper pipeline, word timings -> caption overlays
    silence.ts         Audio analysis -> silence removal
    persist.ts         IndexedDB auto-save (project + media blobs)
  lib/                 Pure helpers: timeline, grade, fx, animation, peaks…
  store/               Zustand stores (editor, plan, project)
```

The preview and the exporter intentionally share the same maths
(`lib/timeline`, `lib/xform`, `lib/grade`, `engine/textRender`) so what you see
is what you get.

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for what is next: speed curves, multi-track
video, background removal, beat sync, auto reframe and templates.

## Configuration

Set `NEXT_PUBLIC_SITE_URL` to your production domain so that canonical URLs,
`robots.txt` and `sitemap.xml` use the real domain instead of the default
`https://cutroom.example`. Copy `.env.example` to `.env.local` and edit it:

```
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

The `prebuild` script (`node scripts/gen-seo.mjs`) regenerates
`public/robots.txt` and `public/sitemap.xml` from `NEXT_PUBLIC_SITE_URL`
before every production build, so they never drift from the real domain.
