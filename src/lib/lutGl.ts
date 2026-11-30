import { lookupLut, type ParsedCube } from "./cube";

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform highp sampler3D uLut;
uniform float uStrength;
out vec4 fragColor;
void main() {
  vec4 src = texture(uImage, vUv);
  vec3 c = clamp(src.rgb, 0.0, 1.0);
  vec3 mapped = texture(uLut, c).rgb;
  fragColor = vec4(mix(c, mapped, uStrength), src.a);
}`;

class LutRenderer {
  canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private imageTex: WebGLTexture | null = null;
  private lutTex: WebGLTexture | null = null;
  private lutKey = "";
  private lutSize = 0;

  constructor() {
    this.canvas = document.createElement("canvas");
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    this.gl = gl;
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    this.program = program;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.vao = vao;

    this.imageTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  get ok() {
    return !!this.gl && !!this.program;
  }

  private uploadLut(lut: ParsedCube) {
    const gl = this.gl;
    if (!gl) return;
    const key = `${lut.size}|${lut.name}|${lut.data.length}`;
    if (key === this.lutKey) return;
    const bytes = new Uint8Array(lut.data.length);
    for (let i = 0; i < lut.data.length; i++) {
      bytes[i] = Math.round(Math.min(1, Math.max(0, lut.data[i])) * 255);
    }
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGB8,
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGB,
      gl.UNSIGNED_BYTE,
      bytes
    );
    this.lutKey = key;
    this.lutSize = lut.size;
  }

  render(
    source: TexImageSource,
    w: number,
    h: number,
    lut: ParsedCube,
    strength = 1
  ): HTMLCanvasElement | null {
    const gl = this.gl;
    if (!gl || !this.program) return null;
    this.uploadLut(lut);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source as TexImageSource
    );
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);

    const uImage = gl.getUniformLocation(this.program, "uImage");
    const uLut = gl.getUniformLocation(this.program, "uLut");
    const uStrength = gl.getUniformLocation(this.program, "uStrength");
    gl.uniform1i(uImage, 0);
    gl.uniform1i(uLut, 1);
    gl.uniform1f(uStrength, Math.max(0, Math.min(1, strength)));

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }
}

function compile(
  gl: WebGL2RenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
  return sh;
}

let renderer: LutRenderer | null = null;
let disabled = false;

/** Applies a LUT to an image source with WebGL2. Returns null if unavailable. */
export function renderLut(
  source: TexImageSource,
  w: number,
  h: number,
  lut: ParsedCube,
  strength = 1
): HTMLCanvasElement | null {
  if (disabled || typeof document === "undefined") return null;
  if (!renderer) renderer = new LutRenderer();
  if (!renderer.ok) {
    disabled = true;
    return null;
  }
  return renderer.render(source, w, h, lut, strength);
}

/** Slow CPU fallback for browsers without WebGL2 (small frames only). */
export function renderLutCpu(
  source: CanvasImageSource,
  w: number,
  h: number,
  lut: ParsedCube,
  strength = 1
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || w * h > 1_500_000) return null;
  const src = document.createElement("canvas");
  src.width = w;
  src.height = h;
  const sctx = src.getContext("2d", { willReadFrequently: true });
  if (!sctx) return null;
  sctx.drawImage(source, 0, 0, w, h);
  const img = sctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [r, g, b] = lookupLut(lut, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
    const k = Math.max(0, Math.min(1, strength));
    const mix = (src: number, mapped: number) =>
      Math.round((src / 255 + (mapped - src / 255) * k) * 255);
    d[i] = mix(d[i]!, r);
    d[i + 1] = mix(d[i + 1]!, g);
    d[i + 2] = mix(d[i + 2]!, b);
  }
  sctx.putImageData(img, 0, 0);
  return src;
}

/** Convenience: WebGL first, CPU fallback second. */
export function applyLut(
  source: CanvasImageSource,
  w: number,
  h: number,
  lut: ParsedCube,
  strength = 1
): HTMLCanvasElement | null {
  if (typeof w !== "number" || w < 1 || h < 1) return null;
  if (strength <= 0) return null;
  return (
    renderLut(source as TexImageSource, w, h, lut, strength) ??
    renderLutCpu(source, w, h, lut, strength)
  );
}
