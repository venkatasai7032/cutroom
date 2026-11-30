/** 16-bit PCM WAV encoding for generated speech and recorded audio. */
export function float32ToWav(
  samples: Float32Array,
  sampleRate: number,
  channels = 1
): Blob {
  const ch = Math.max(1, Math.min(2, channels));
  const frames = Math.floor(samples.length / ch);
  const dataSize = frames * ch * 2;
  const ab = new ArrayBuffer(44 + dataSize);
  const dv = new DataView(ab);
  const str = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) dv.setUint8(at + i, value.charCodeAt(i));
  };
  str(0, "RIFF");
  dv.setUint32(4, 36 + dataSize, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, ch, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * ch * 2, true);
  dv.setUint16(32, ch * 2, true);
  dv.setUint16(34, 16, true);
  str(36, "data");
  dv.setUint32(40, dataSize, true);
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, samples[i * ch + c]));
      dv.setInt16(at, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      at += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

export function wavDuration(blob: Blob, sampleRate: number, channels = 1): number {
  const frames = Math.max(0, (blob.size - 44) / (2 * Math.max(1, channels)));
  return frames / Math.max(1, sampleRate);
}
