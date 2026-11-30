"use client";

/**
 * Demo project: three short clips generated on the device with a canvas and
 * MediaRecorder. No stock footage, no download, nothing leaves the browser —
 * just enough material for a first-run user to press play and export.
 */
import { createProject } from "./persist";
import { applyRecipe } from "./recipes";
import { useEditorStore } from "../store/editorStore";

const W = 1280;
const H = 720;
const CLIP_SECONDS = 3;

type Scene = {
  from: string;
  to: string;
  accent: string;
  title: string;
  subtitle: string;
};

const SCENES: Scene[] = [
  {
    from: "#0e7490",
    to: "#155e75",
    accent: "#67e8f9",
    title: "Cutroom",
    subtitle: "Edit in your browser",
  },
  {
    from: "#7c2d12",
    to: "#431407",
    accent: "#fdba74",
    title: "No uploads",
    subtitle: "Your footage stays here",
  },
  {
    from: "#4c1d95",
    to: "#2e1065",
    accent: "#c4b5fd",
    title: "Export 4K",
    subtitle: "Ready for Reels",
  },
];

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm",
    "video/mp4",
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // keep trying
    }
  }
  return "";
}

function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, t: number, index: number) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, scene.from);
  g.addColorStop(1, scene.to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Drifting rings, so the frame is never static and the encoder has motion.
  for (let i = 0; i < 5; i++) {
    const phase = t * 0.9 + i * 0.7;
    const x = W * (0.5 + 0.34 * Math.sin(phase + index));
    const y = H * (0.5 + 0.28 * Math.cos(phase * 1.3 + i));
    ctx.beginPath();
    ctx.arc(x, y, 60 + i * 26, 0, Math.PI * 2);
    ctx.strokeStyle = `${scene.accent}${i % 2 ? "33" : "22"}`;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "bold 92px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(scene.title, W / 2, H / 2 - 10);
  ctx.font = "40px system-ui, sans-serif";
  ctx.fillStyle = scene.accent;
  ctx.fillText(scene.subtitle, W / 2, H / 2 + 60);

  // Progress bar at the bottom keeps the eye moving.
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(W * 0.2, H - 72, W * 0.6, 8);
  ctx.fillStyle = scene.accent;
  ctx.fillRect(W * 0.2, H - 72, W * 0.6 * (t / CLIP_SECONDS), 8);
}

/** Records one animated scene into a video blob (real time, ~3 seconds). */
export async function makeDemoClip(index: number): Promise<Blob> {
  const scene = SCENES[index % SCENES.length]!;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  const stream = canvas.captureStream(30);

  let audioCtx: AudioContext | null = null;
  let osc: OscillatorNode | null = null;
  try {
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.06;
    osc = audioCtx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 220 + index * 110;
    osc.connect(gain).connect(dest);
    osc.start();
    for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
  } catch {
    // silent clip is fine
  }

  const mimeType = pickMime();
  if (!mimeType) {
    osc?.stop();
    void audioCtx?.close();
    throw new Error("This browser cannot record video from a canvas.");
  }

  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const start = performance.now();
  drawScene(ctx, scene, 0, index);
  const timer = window.setInterval(() => {
    const t = (performance.now() - start) / 1000;
    drawScene(ctx, scene, Math.min(CLIP_SECONDS, t), index);
  }, 1000 / 30);

  await new Promise<void>((resolve) => {
    rec.onstop = () => resolve();
    rec.start();
    window.setTimeout(() => rec.stop(), CLIP_SECONDS * 1000);
  });
  window.clearInterval(timer);
  try {
    osc?.stop();
    await audioCtx?.close();
  } catch {
    // ignore
  }
  for (const track of stream.getTracks()) track.stop();
  return new Blob(chunks, { type: mimeType.split(";")[0] });
}

function durationOf(url: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : CLIP_SECONDS);
    v.onerror = () => resolve(CLIP_SECONDS);
    v.src = url;
  });
}

/**
 * Builds a fresh “Demo project” with three generated clips, a title and the
 * talking-head recipe applied, so the editor has something to play instantly.
 */
export async function createDemoProject(onProgress?: (msg: string) => void): Promise<string> {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined") {
    throw new Error("This browser cannot generate the demo clips. Import a video instead.");
  }
  const project = await createProject("Demo project");
  const st = useEditorStore.getState();
  st.beginEdit();
  for (let i = 0; i < SCENES.length; i++) {
    onProgress?.(`Drawing demo clip ${i + 1} of ${SCENES.length}…`);
    const blob = await makeDemoClip(i);
    const url = URL.createObjectURL(blob);
    const duration = await durationOf(url);
    useEditorStore.getState().addClip({
      id: crypto.randomUUID(),
      name: `${SCENES[i]!.title} (demo).webm`,
      url,
      width: W,
      height: H,
      duration,
    });
  }
  onProgress?.("Styling the demo…");
  const editor = useEditorStore.getState();
  editor.addText();
  const textId = useEditorStore.getState().selectedTextId;
  if (textId) {
    useEditorStore.getState().updateText(textId, {
      text: "Your first Cutroom edit",
      start: 0,
      duration: 3,
      size: 9,
    });
    useEditorStore.getState().selectText(null);
  }
  applyRecipe("talking-head");
  useEditorStore.getState().setPlayhead(0);
  return project.id;
}
