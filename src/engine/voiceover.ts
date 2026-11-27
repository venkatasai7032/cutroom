let recorder: MediaRecorder | null = null;
let stream: MediaStream | null = null;
let chunks: Blob[] = [];

function audioBufferToWav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels;
  const len = buf.length * ch * 2;
  const ab = new ArrayBuffer(44 + len);
  const v = new DataView(ab);
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, "RIFF");
  v.setUint32(4, 36 + len, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true);
  v.setUint32(28, buf.sampleRate * ch * 2, true);
  v.setUint16(32, ch * 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, len, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < buf.length; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

export async function startVoiceover(): Promise<void> {
  // Never leave a stale mic session hot: drop any previous capture first.
  if (stream || recorder) {
    try {
      stream?.getTracks().forEach((t) => t.stop());
    } catch {
      // best effort
    }
    recorder = null;
    stream = null;
    chunks = [];
  }
  const s = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  stream = s;
  chunks = [];
  let r: MediaRecorder;
  try {
    r = new MediaRecorder(s);
  } catch (e) {
    // Recorder could not be created — release the mic before throwing.
    s.getTracks().forEach((t) => t.stop());
    stream = null;
    throw e;
  }
  recorder = r;
  r.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  r.start();
}

export function stopVoiceover(): Promise<{ url: string; duration: number } | null> {
  return new Promise((resolve) => {
    const r = recorder;
    if (!r || r.state === "inactive") {
      // Already stopped — release the mic and report nothing.
      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch {
        // best effort
      }
      recorder = null;
      stream = null;
      chunks = [];
      resolve(null);
      return;
    }
    r.onstop = async () => {
      stream?.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: r.mimeType });
      recorder = null;
      stream = null;
      try {
        const ctx = new AudioContext();
        const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
        await ctx.close();
        resolve({
          url: URL.createObjectURL(audioBufferToWav(decoded)),
          duration: decoded.duration,
        });
      } catch {
        resolve(null);
      }
    };
    r.stop();
  });
}