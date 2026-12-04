import type { Fx } from "../store/editorStore";

/** WebGL2-based video effects pack.
 *
 * Each effect is a fragment shader operating on a single full-screen quad.
 * Effects are applied in sequence to a source canvas/video frame. All shaders
 * receive `uImage` (the input texture), `uRes` (resolution), `uTime` (seconds),
 * and `uIntensity` (0-1). Results are drawn to an offscreen canvas which is
 * then drawn back to the destination canvas by the caller.
 */

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BLIT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
out vec4 fragColor;
void main() {
  fragColor = texture(uImage, vUv);
}`;

// ---- glitch: random horizontal line shifts + chromatic channel offset ----
const GLITCH_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
out vec4 fragColor;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  vec2 uv = vUv;
  float i = uIntensity;
  float h = hash(uv + uTime * 5.0);
  float shift = i * 0.02 * (h - 0.5);
  vec4 c = texture(uImage, uv + vec2(shift, 0.0));
  float r = texture(uImage, uv + vec2(i * 0.005, 0.0)).r;
  float g = texture(uImage, uv).g;
  float b = texture(uImage, uv - vec2(i * 0.005, 0.0)).b;
  fragColor = vec4(r, g, b, c.a);
  if (hash(uv * 10.0 + uTime * 10.0) > 0.98) {
    float band = i * 0.1;
    vec2 off = vec2(hash(uv * 5.0 + uTime) * 2.0 - 1.0, 0.0) * band;
    fragColor = texture(uImage, uv + off);
  }
}`;

// ---- rgb split: offset red/green/blue channels ----
const RGB_SPLIT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  vec2 uv = vUv;
  float i = uIntensity * 0.015;
  float r = texture(uImage, uv + vec2(-i, 0.0)).r;
  float g = texture(uImage, uv + vec2(0.0, 0.0)).g;
  float b = texture(uImage, uv + vec2(i, 0.0)).b;
  vec4 c = texture(uImage, uv);
  fragColor = vec4(r, g, b, c.a);
}`;

// ---- vhs: chromatic aberration + scanlines + color bleed ----
const VHS_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
out vec4 fragColor;
float noise(vec2 uv) {
  return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec2 uv = vUv;
  float i = uIntensity;
  // chromatic aberration
  float offset = i * 0.008;
  float r = texture(uImage, uv + vec2(offset, 0.0)).r;
  float g = texture(uImage, uv).g;
  float b = texture(uImage, uv - vec2(offset, 0.0)).b;
  // scanlines
  float scan = sin(uv.y * uRes.y * 0.3) * 0.5 + 0.5;
  scan = pow(scan, 8.0) * i * 0.3;
  // noise
  float n = noise(uv * 2.0 + uTime) * i * 0.05;
  vec3 col = vec3(r, g, b) * (1.0 - scan) + n;
  // color bleed toward edges
  vec2 center = vec2(0.5);
  float dist = distance(uv, center);
  col = mix(col, col * 0.5, dist * i * 0.3);
  fragColor = vec4(col, 1.0);
}`;

// ---- film grain: random noise overlay ----
const FILM_GRAIN_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uTime;
uniform float uIntensity;
out vec4 fragColor;
float noise(vec2 uv) {
  return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec4 c = texture(uImage, vUv);
  float grain = (noise(vUv * 4.0 + uTime) - 0.5) * uIntensity * 0.15;
  fragColor = vec4(c.rgb + grain, c.a);
}`;

// ---- pixelate: downscale and upscale ----
const PIXELATE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  float i = uIntensity;
  float pixelSize = mix(1.0, 64.0, i * i);
  vec2 uv = floor(vUv * uRes / pixelSize) * pixelSize / uRes;
  fragColor = texture(uImage, uv);
}`;

// ---- mirror: horizontal flip ----
const MIRROR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  vec2 uv = vUv;
  if (uIntensity > 0.5) uv.x = 1.0 - uv.x;
  fragColor = texture(uImage, uv);
}`;

// ---- zoom punch: radial zoom toward center ----
const ZOOM_PUNCH_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  vec2 uv = vUv - 0.5;
  float dist = length(uv);
  float zoom = 1.0 + uIntensity * 2.0;
  vec2 sampleUv = uv * zoom + 0.5;
  vec4 c = texture(uImage, sampleUv);
  if (any(greaterThan(sampleUv, vec2(1.0))) || any(lessThan(sampleUv, vec2(0.0)))) {
    c = vec4(0.0);
  }
  fragColor = c;
}`;

// ---- shake: random offset ----
const SHAKE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uIntensity;
out vec4 fragColor;
uniform sampler2D uImage;
void main() {
  float i = uIntensity;
  vec2 offset = vec2(
    sin(uTime * 30.0) * i * 0.01,
    cos(uTime * 25.0) * i * 0.01
  );
  fragColor = texture(uImage, vUv + offset);
}`;

// ---- light leak: procedural colored light streaks ----
const LIGHT_LEAK_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
out vec4 fragColor;
float noise(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec4 c = texture(uImage, vUv);
  vec2 uv = vUv;
  float i = uIntensity;
  // Moving light streaks
  float streak = sin((uv.x * 2.0 + uTime) * 3.14159) * 0.5 + 0.5;
  streak = pow(streak, 4.0);
  vec3 leakColor = vec3(1.0, 0.6, 0.2);
  // Second streak
  float streak2 = cos((uv.y * 2.0 - uTime * 0.7) * 3.14159) * 0.5 + 0.5;
  streak2 = pow(streak2, 5.0);
  vec3 leakColor2 = vec3(0.2, 0.6, 1.0);
  vec3 leak = mix(leakColor, leakColor2, 0.5) * (streak + streak2 * 0.5) * i * 0.6;
  // Noise overlay
  float n = noise(uv * 3.0 + uTime) * i * 0.1;
  c.rgb = mix(c.rgb, c.rgb + leak + n, i * 0.7);
  fragColor = vec4(c.rgb, c.a);
}`;

// ---- vignette ----
const VIGNETTE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  vec4 c = texture(uImage, vUv);
  vec2 uv = vUv - 0.5;
  float dist = length(uv);
  float vignette = smoothstep(0.8, 0.2, dist);
  c.rgb *= 1.0 - vignette * uIntensity * 0.6;
  fragColor = c;
}`;

// ---- blur-zoom: radial blur toward center ----
const BLUR_ZOOM_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform float uIntensity;
out vec4 fragColor;
void main() {
  vec2 center = vec2(0.5);
  vec2 dir = vUv - center;
  float dist = length(dir);
  float samples = 8.0 + uIntensity * 12.0;
  float i = uIntensity;
  vec3 col = vec3(0.0);
  for (float s = 0.0; s < samples; s++) {
    float t = s / samples;
    vec2 offset = dir * t * i * 0.3;
    col += texture(uImage, center + offset).rgb;
  }
  col /= samples;
  fragColor = vec4(col, texture(uImage, vUv).a);
}`;

type EffectKind =
  | "glitch"
  | "rgb-split"
  | "vhs"
  | "film-grain"
  | "pixelate"
  | "mirror"
  | "zoom-punch"
  | "shake"
  | "light-leak"
  | "vignette"
  | "blur-zoom";

const FRAG_SHADERS: Record<EffectKind, string> = {
  "glitch": GLITCH_FRAG,
  "rgb-split": RGB_SPLIT_FRAG,
  "vhs": VHS_FRAG,
  "film-grain": FILM_GRAIN_FRAG,
  "pixelate": PIXELATE_FRAG,
  "mirror": MIRROR_FRAG,
  "zoom-punch": ZOOM_PUNCH_FRAG,
  "shake": SHAKE_FRAG,
  "light-leak": LIGHT_LEAK_FRAG,
  "vignette": VIGNETTE_FRAG,
  "blur-zoom": BLUR_ZOOM_FRAG,
};

class WebglFxRenderer {
  canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private imageTex: WebGLTexture | null = null;
  private locImage: WebGLUniformLocation | null = null;
  private locRes: WebGLUniformLocation | null = null;
  private locTime: WebGLUniformLocation | null = null;
  private locIntensity: WebGLUniformLocation | null = null;
  private currentKind: EffectKind | null = null;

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
    this.initProgram(gl);
  }

  get ok(): boolean {
    return !!this.gl && !!this.program;
  }

  private initProgram(gl: WebGL2RenderingContext): void {
    const vs = this.compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = this.compile(gl, gl.FRAGMENT_SHADER, BLIT_FRAG);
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

    this.locImage = gl.getUniformLocation(program, "uImage");
    this.locRes = gl.getUniformLocation(program, "uRes");
    this.locTime = gl.getUniformLocation(program, "uTime");
    this.locIntensity = gl.getUniformLocation(program, "uIntensity");
  }

  private compile(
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

  private switchKind(kind: EffectKind): void {
    const gl = this.gl;
    if (!gl || !this.program || this.currentKind === kind) return;
    // Re-link with the new fragment shader
    gl.detachShader(
      this.program,
      gl.getAttachedShaders(this.program)![1]
    );
    const fs = this.compile(gl, gl.FRAGMENT_SHADER, FRAG_SHADERS[kind]);
    if (!fs) return;
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) return;
    gl.useProgram(this.program);
    this.locImage = gl.getUniformLocation(this.program, "uImage");
    this.locRes = gl.getUniformLocation(this.program, "uRes");
    this.locTime = gl.getUniformLocation(this.program, "uTime");
    this.locIntensity = gl.getUniformLocation(
      this.program,
      "uIntensity"
    );
    this.currentKind = kind;
  }

  /** Apply an effect to `source`, drawing into `this.canvas` sized w x h. */
  render(
    source: TexImageSource,
    kind: EffectKind,
    intensity: number,
    w: number,
    h: number,
    time = 0
  ): HTMLCanvasElement | null {
    const gl = this.gl;
    if (!gl || !this.program || !this.ok) return null;
    this.switchKind(kind);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao!);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex!);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source
    );

    const k = Math.max(0, Math.min(1, intensity / 100));
    if (this.locRes)
      gl.uniform2f(this.locRes, w, h);
    if (this.locTime) gl.uniform1f(this.locTime, time);
    if (this.locIntensity) gl.uniform1f(this.locIntensity, k);
    if (this.locImage) gl.uniform1i(this.locImage, 0);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }
}

let renderer: WebglFxRenderer | null = null;

/** Pure helper: true when a segment's Fx has any WebGL effect intensity > 0. */
export function hasWebglFx(fx: Fx | undefined): fx is Fx {
  if (!fx) return false;
  return (
    (fx.glitch ?? 0) > 0 ||
    (fx.rgbSplit ?? 0) > 0 ||
    (fx.vhs ?? 0) > 0 ||
    (fx.filmGrain ?? 0) > 0 ||
    (fx.pixelate ?? 0) > 0 ||
    (fx.mirror ?? 0) > 0 ||
    (fx.zoomPunch ?? 0) > 0 ||
    (fx.shake ?? 0) > 0 ||
    (fx.lightLeak ?? 0) > 0 ||
    (fx.blurZoom ?? 0) > 0
  );
}

export function renderWebglFx(
  source: TexImageSource,
  kind: EffectKind,
  intensity: number,
  w: number,
  h: number,
  time = 0
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (intensity <= 0) return null;
  if (!renderer) renderer = new WebglFxRenderer();
  if (!renderer.ok) return null;
  return renderer.render(source, kind, intensity, w, h, time);
}

export type { EffectKind };
