# AI features for Cutroom — what can run in the app, what can't, and how

> Written 2026-12-29. Origin: "everyone is moving to paid AI video/voice/
> thumbnail tools — but I saw a video where people generate AI videos for
> free using GitHub repos in Claude. Can we find powerful repos and
> connect them to our app so users can generate AI video, voice and
> thumbnails inside Cutroom?"
>
> Short answer: **voice — yes, fully in-app and free. Photo effects —
> yes. Text-to-video — not in a browser; it needs a GPU somewhere
> (the user's own PC or their own API key), and we say exactly how to
> wire that up below.**

---

## 1. The one principle that decides everything: where does the compute run?

Cutroom is a static browser app (Cloudflare Pages, no backend server).
Every "AI feature" boils down to *which machine does the heavy maths*:

| Compute location | Cost to us | What can run there |
|---|---|---|
| **User's browser/phone** (on-device) | ₹0 — model files download once, then work offline | Small/medium models: Whisper captions (already shipped), face detection (already shipped), Kokoro/Piper voices, depth estimation, style transfer, small translators |
| **User's own PC** (local server they run) | ₹0 for us — they run ComfyUI etc. on their GPU | Full-size video generation (Wan, LTX…) — *if* we can connect (see §4.2 caveats) |
| **Cloud GPU via API key** (BYOK — Bring Your Own Key) | ₹0 for us — user pays provider per generation | Full-size video/image generation (Replicate, fal.ai…) |
| **Our own server with GPU** | Real money, every month | Everything — but this is exactly the paid-plan trap the user wants to avoid. **Not recommended.** |

The YouTube "Claude + GitHub repos = free AI videos" workflow is
compute location #2: the creator's own PC has a GPU, and repos like
ComfyUI/Kokoro/Wan run there for free. Our app can offer the same
power either through #1 (small models, everyone, free) or #2/#3
(big models, power users, their hardware/key).

---

## 2. Verified GitHub/GitHub-adjacent candidates (checked 2026-12-29)

| Repo / model | Stars | License | What it is |
|---|---:|---|---|
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | 153,750 | **GPL-3.0** | The node-based AI image/video generation UI everyone uses locally. Runs Wan/LTX/FLUX workflows on your own GPU. |
| [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | 151,292 | MIT | Topic → script → voice → stock footage → subtitles → finished short video, fully automated pipeline. The exact shape of the viral "free AI video" repos. |
| [Wan2.1](https://github.com/Wan-Video/Wan2.1) | 17,851 | Apache-2.0 | Alibaba's open text-to-video / image-to-video models (1.3B–14B params). Needs a serious GPU. |
| [transformers.js](https://github.com/huggingface/transformers.js) | 16,542 | Apache-2.0 | Hugging Face's "run ML models in the browser" library. **Already in Cutroom's stack** (powers Whisper, face, CLIP, scene tools). |
| [LTX-Video](https://github.com/Lightricks/LTX-Video) | 11,899 | Apache-2.0 | Lightricks' fast text/image-to-video model; quicker to generate than Wan, still GPU-class. |
| [Kokoro](https://github.com/hexgrad/kokoro) | 11,197 | Apache-2.0 | 82M-param neural text-to-speech with startlingly human voices. The model behind most "free AI voice" demos right now. |
| [Piper](https://github.com/rhasspy/piper) | 11,362 | MIT | Fast local neural TTS (eSpeak-phonemizer + VITS), tiny models per voice, runs on CPU/WASM. The offline-voice workhorse. |
| [`onnx-community/Kokoro-82M-v1.0-ONNX`](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | — (HF) | Apache-2.0 | Kokoro converted to ONNX for browsers: **28 English voices** (American + British, male + female), fp32 326 MB / **q8 quantized 92 MB**, 1.59M downloads last month alone. Usable via the `kokoro-js` npm package or raw onnxruntime-web. |

License summary: everything we'd *bundle into the app* (Kokoro, Piper,
transformers.js, style/depth models) is Apache-2.0/MIT — safe to ship
commercially. ComfyUI is GPL-3.0: fine to *connect to* via its HTTP API
(what §4.2 proposes), but we must never bundle/redistribute its code.

---

## 3. Part A — Ideas that run fully inside the app (browser, on-device)

These need no server, no API key, no GPU. First use downloads the model
once (same pattern as Whisper today); after that everything works
offline. This is where Cutroom's architecture is strongest.

### A1. 🎙️ Neural voice (Kokoro / Piper) — *the* headline upgrade

- **What the user gets:** the current robotic TTS replaced/augmented
  with natural human voices — 28 English voices from Kokoro's ONNX
  build (plus more languages via multilingual Kokoro packs or Piper
  voices), speed control, voice preview. Generated clips drop straight
  onto the audio track like today's TTS.
- **Tech:** `kokoro-js` (npm) or `@huggingface/transformers` with
  `onnx-community/Kokoro-82M-v1.0-ONNX`, dtype `q8` (~92 MB download).
  Piper (WASM onnxruntime) as the lightweight/multilingual fallback —
  Piper's voice library is the largest open one (100+ languages; exact
  Telugu/Hindi voice availability to confirm at build time).
- **Why here:** 82M params is tiny next to Whisper medium (~1.5 GB class)
  which already runs in-app. Runs on CPU; WebGPU makes it faster.
- **Effort:** Medium. Model loader + voice picker UI + chunk long text
  (Kokoro's native context is ~510 phonemes per call — split by
  sentence) + progress/cancel states.
- **Risks:** first-download size on mobile data (mitigate: Wi-Fi hint +
  quantized model + "download voice pack" consent gate, same as beauty
  model consent today). English voices are proven; non-English quality
  varies by pack.

### A2. 🖼️ Photo → 2.5D "3D" video (depth-based pan/zoom)

- **What the user gets:** drop a still photo, get a video clip with
  real parallax — foreground and background move at different rates
  during a slow push-in/pan. This is the "3D photo" effect all over
  Reels/Shorts, generated from a single image.
- **Tech:** MiDaS depth estimation via transformers.js
  `depth-estimation` pipeline (single-image depth models ~50–100 MB,
  run fine in-browser), then warp the image over time with the
  existing canvas effects engine and bake to a timeline clip.
- **Effort:** Medium. Depth map generation is one pipeline call; the
  motion warp is canvas work we already do everywhere.
- **Risks:** warped edges can smear on complex scenes; keep movement
  subtle (small zoom range) for quality.

### A3. 🎨 AI style transfer for stills & thumbnails

- **What the user gets:** one-tap artistic styles (anime, comic,
  painting, mosaic…) on photos, B-roll stills and thumbnail frames.
- **Tech:** tiny ONNX fast-style-transfer models (Johnson-style nets
  are <10 MB each, onnxruntime-web runs them at interactive speed on
  CPU). A pack of 6–8 styles costs less download than one Whisper
  quantisation.
- **Effort:** Low–Medium. Model runner + style gallery UI; reuses the
  existing image-layer pipeline.
- **Risks:** style quality is "fun filter" grade, not FLUX grade —
  position it as creative filters, not generation.

### A4. ✍️ Auto titles, hooks & hashtags from the transcript

- **What the user gets:** after captions run, suggested video titles,
  a 1-line hook, and hashtag sets — especially for the Long→Shorts
  wizard (titles per short!).
- **Tech:** two tiers. Tier 1 (no model): keyword/phrase extraction
  from Whisper words (frequency, position, question/number hooks —
  the same signals as the new Shorts `hookScore`). Tier 2 (optional):
  a small instruct LLM via WebGPU (Qwen2.5-0.5B/1.5B-class ONNX,
  ~400 MB–1 GB) for readable rewriting; desktop-only practical.
- **Effort:** Low for tier 1. It is a pure function over data we
  already have.
- **Risks:** tier-1 output is keyword-soup; needs decent ranking
  heuristics + templates to feel "AI". Tier 2 needs the WebGPU gate.

### A5. 🌐 Caption translation (30+ languages)

- **What the user gets:** translate the whole caption track to Hindi,
  Spanish, etc. in one click (per-language pack download on demand).
- **Tech:** MarianMT/opus-mt translation models via transformers.js
  `translation` pipeline; quantized packs are a few hundred MB each.
  (Whisper's built-in translate only targets English.)
- **Effort:** Medium. Pipeline + language-pack management UI +
  re-timing translated lines into existing word timings where possible.
- **Risks:** download sizes per language; word-level karaoke timing
  can't survive translation — sentence-level captions for translated
  tracks.

### A6. 🧹 DeepFilterNet-grade browser denoising

- **What the user gets:** a much more natural "studio voice" cleanup
  than today's spectral denoise — speech-enhancement neural net
  running in-browser over clip audio at export.
- **Tech:** DeepFilterNet2 ONNX via onnxruntime-web (small model,
  chunked streaming inference; browser demos exist).
- **Effort:** Medium–High. Audio chunking/overlap-add plumbing is the
  fiddly part; model itself is small.
- **Risks:** long files on low-end phones (progress + cancel needed);
  can sound watery if over-applied — tie strength to the existing
  denoise mild/strong setting.

---

## 4. Part B — Ideas that need a GPU outside the browser

### B1. 🔑 BYOK AI video & image generation (Replicate / fal.ai)

- **What the user gets:** a settings page: paste your own Replicate or
  fal.ai API key → type a prompt → Wan2.1/LTX generates a real AI
  video clip (or FLUX generates a thumbnail image) → clip lands
  directly on the timeline. This is precisely what the GitHub-repo
  workflows do, packaged for non-technical creators.
- **Why BYOK:** keeps Cutroom's hosting free forever — the user pays
  the GPU provider per generation (~cents per short clip), we pay
  nothing. Keys stay in the user's browser storage; calls go
  browser → provider directly (CORS is supported by these APIs for
  token-auth requests; the key never touches a Cutroom server because
  there isn't one).
- **Effort:** Medium. Key settings UI + provider client + job polling
  + "insert into timeline" glue (all of which we have patterns for).
- **Risks:** provider pricing/ToS can change; generation latency and
  failures are the provider's, so UX must handle slow jobs gracefully.
  Must be clearly labelled "uses your own API key — charges apply".

### B2. 🖥️ Connect to a local ComfyUI on the user's PC

- **What the user gets:** zero-cost full generations on their own GPU
  — the YouTube workflow, but driven from Cutroom's timeline.
- **The catch (honest):** an HTTPS web page calling
  `http://127.0.0.1:8188` hits mixed-content + Private Network Access
  restrictions in modern browsers. Workarounds, in order of sanity:
  1. **Desktop companion app** (Tauri/Electron build of Cutroom, a
     future project) — localhost is trivially reachable, and Kokoro/
     ComfyUI could even be bundled sidecars.
  2. User exposes ComfyUI over HTTPS (e.g. `cloudflared tunnel`) and
     pastes the URL — works today, but it's a power-user setup.
  3. A tiny local bridge script (one Node/Python file) the user runs
     once — the "Claude + repos" crowd already does exactly this.
- **Effort:** High (mostly fighting browser sandboxing, not the API —
  ComfyUI's HTTP/WebSocket API is open and simple).
- **Licensing:** connecting via API is fine; do not bundle ComfyUI
  code (GPL-3.0).

### B3. 🎬 MoneyPrinterTurbo-style one-click pipeline

- **What the user gets:** "type a topic → get a finished short":
  script (template/LLM) → Kokoro voiceover (A1) → footage (stock
  search we already have via CLIP, or B1/B2 generation) → karaoke
  captions (already shipped) → export.
- **Why later:** every ingredient is a Part-A/B feature above; this is
  an assembly project, best done once A1 exists.
- **Effort:** High. Mostly UX orchestration, little new ML.

---

## 5. Comparison at a glance

| Idea | Runs where | First download | License-clean to bundle? | Effort | Verdict |
|---|---|---|---|---|---|
| A1 Kokoro/Piper voice | Browser | ~92 MB (q8) | ✅ Apache/MIT | Medium | **Build first** |
| A2 Photo 2.5D video | Browser | ~50–100 MB | ✅ Apache (MiDaS) | Medium | Build second |
| A3 Style transfer filters | Browser | <10 MB/style | ✅ (per-model check) | Low–Med | Quick win |
| A4 Auto titles/hashtags | Browser | 0 (tier 1) | ✅ n/a | Low | Quick win |
| A5 Caption translation | Browser | ~100s MB/lang | ✅ Apache (opus-mt) | Medium | When users ask |
| A6 DeepFilterNet denoise | Browser | small | ✅ MIT (Perceptual?) verify | Med–High | After A1 |
| B1 BYOK video/image gen | Cloud GPU, user's key | 0 | ✅ API use | Medium | Power-user flagship |
| B2 Local ComfyUI connect | User's PC GPU | 0 | ⚠️ API only, no bundling | High | Needs desktop app |
| B3 One-click pipeline | Mixed (A+B) | — | ✅ | High | Last, assembled from above |

---

## 6. Recommended roadmap

1. **Phase 1 — Kokoro voice (A1).** Biggest user-visible jump, fits the
   existing stack exactly, free for everyone forever. Replaces/augments
   today's robotic TTS.
2. **Phase 2 — Quick wins (A4 + A3, then A2).** Auto titles from the
   transcript (zero download), style filters, then 2.5D photo motion.
3. **Phase 3 — BYOK generation (B1).** Settings + provider clients for
   video (Wan/LTX) and thumbnail images (FLUX). This is the "powerful
   GitHub repos, connected to our app" ask — delivered the only way a
   static web app can.
4. **Phase 4 — optional/future.** Local ComfyUI via desktop companion
   (B2) and the one-click pipeline (B3) once the pieces exist.

---

## 7. Decision checklist (pick, then we build)

- [ ] Phase 1 (Kokoro voice) — go / modify / skip
- [ ] Phase 2 quick wins (auto titles, styles, 2.5D) — go / modify / skip
- [ ] Phase 3 BYOK (which provider first: Replicate / fal.ai / both?)
- [ ] Phase 4 desktop companion — worth exploring later? yes / no

## 8. Sources

- GitHub API repo metadata checked 2026-12-29 (stars/license/pushed):
  Comfy-Org/ComfyUI, harry0703/MoneyPrinterTurbo, Wan-Video/Wan2.1,
  Lightricks/LTX-Video, hexgrad/kokoro, rhasspy/piper,
  huggingface/transformers.js.
- Hugging Face model card `onnx-community/Kokoro-82M-v1.0-ONNX`
  (voices, quantisation sizes, `kokoro-js` usage), fetched 2026-12-29.
- Cutroom's own stack audit: `@huggingface/transformers` already powers
  Whisper captions, face beauty landmarks, CLIP search and scene
  detection on-device; `docs/TOOL_RESEARCH.md` for the feature-gap
  analysis this builds on.
