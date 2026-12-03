import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pickAudioCodec } from "../src/engine/exporter.ts";

describe("pickAudioCodec", () => {
  it("mp4 prefers aac when supported", () => {
    const r = pickAudioCodec("mp4", { aac: true, opus: false, vorbis: false });
    assert.equal(r.codec, "aac");
    assert.equal(r.hasAudio, true);
  });

  it("mp4 falls back to opus when aac is not supported", () => {
    const r = pickAudioCodec("mp4", { aac: false, opus: true, vorbis: false });
    assert.equal(r.codec, "opus");
    assert.equal(r.hasAudio, true);
  });

  it("mp4 has no audio when neither aac nor opus is supported", () => {
    const r = pickAudioCodec("mp4", { aac: false, opus: false, vorbis: true });
    assert.equal(r.codec, null);
    assert.equal(r.hasAudio, false);
  });

  it("webm prefers opus when supported", () => {
    const r = pickAudioCodec("webm", { aac: false, opus: true, vorbis: false });
    assert.equal(r.codec, "opus");
    assert.equal(r.hasAudio, true);
  });

  it("webm falls back to vorbis when opus is not supported", () => {
    const r = pickAudioCodec("webm", { aac: false, opus: false, vorbis: true });
    assert.equal(r.codec, "vorbis");
    assert.equal(r.hasAudio, true);
  });

  it("webm has no audio when neither opus nor vorbis is supported", () => {
    const r = pickAudioCodec("webm", { aac: true, opus: false, vorbis: false });
    assert.equal(r.codec, null);
    assert.equal(r.hasAudio, false);
  });

  it("ignores unsupported codecs not in the candidate list", () => {
    const r = pickAudioCodec("mp4", { aac: false, opus: false, vorbis: true, flac: true });
    assert.equal(r.codec, null);
    assert.equal(r.hasAudio, false);
  });
});
