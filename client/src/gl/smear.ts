import { CanvasTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import gsap from 'gsap';

/** A word printed on a surface that behaves like wet ink. The pointer drags a coarse grid; the grid bends the print. */

const COLS = 112;
const ROWS = 56;

const fragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uWord, uField;
  uniform vec3 uInk, uPaper;
  void main() {
    vec2 d = texture2D(uField, vUv).xy;
    float ink = 0.0;
    // Sampling along the drag path gives the smear its body instead of just moving the letters.
    // The per-pixel offset hides the steps between samples.
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    for (int i = 0; i < 32; i++) {
      float t = (float(i) + jitter) / 32.0;
      ink = max(ink, texture2D(uWord, vUv - d * t).a);
    }
    float moved = texture2D(uWord, vUv - d).a;
    float amount = smoothstep(0.0, 0.05, length(d));
    gl_FragColor = vec4(mix(uPaper, uInk, mix(moved, ink, amount * 0.85)), 1.0);
  }
`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function createSmear(canvas: HTMLCanvasElement, opts: { word: string; ink: string; paper: string }) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  const print = document.createElement('canvas');
  const ctx = print.getContext('2d')!;
  let word = opts.word;
  let keep = false;
  let running = false;
  let asleep = true;
  let last: { x: number; y: number } | null = null;

  const field = new Float32Array(COLS * ROWS * 2);
  const half = new Uint16Array(COLS * ROWS * 4);
  const fieldTex = new DataTexture(half, COLS, ROWS, RGBAFormat, HalfFloatType);
  fieldTex.minFilter = fieldTex.magFilter = LinearFilter;
  let wordTex = new CanvasTexture(print);

  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fragment,
    depthTest: false,
    uniforms: { uWord: { value: wordTex }, uField: { value: fieldTex }, uInk: { value: rgb(opts.ink) }, uPaper: { value: rgb(opts.paper) } },
  });
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function drawWord() {
    const w = canvas.width;
    const h = canvas.height;
    print.width = w;
    print.height = h;
    ctx.fillStyle = '#000';
    ctx.textBaseline = 'alphabetic';
    const text = word || ' ';
    const font = (s: number) => `700 ${s}px "Manrope Variable", sans-serif`;
    ctx.letterSpacing = '0px';
    ctx.font = font(100);
    const m = ctx.measureText(text);
    const tight = 0.05 * 100 * Math.max(0, text.length - 1);
    const size = Math.min((w * 0.88 * 100) / Math.max(40, m.width - tight), h * 0.8);
    ctx.font = font(size);
    ctx.letterSpacing = `${-0.05 * size}px`;
    const b = ctx.measureText(text);
    const x = (w - (b.actualBoundingBoxRight - b.actualBoundingBoxLeft * -1)) / 2 + b.actualBoundingBoxLeft;
    ctx.fillText(text, x, (h + b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
    wordTex.dispose();
    wordTex = new CanvasTexture(print);
    wordTex.minFilter = LinearFilter;
    wordTex.generateMipmaps = false;
    material.uniforms.uWord.value = wordTex;
    asleep = false;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    drawWord();
  }

  /** x and y run 0 to 1 from the top left. */
  function drag(x: number, y: number) {
    if (!last) {
      last = { x, y };
      return;
    }
    const dx = x - last.x;
    const dy = y - last.y;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx * aspect, dy) / 0.03));
    for (let s = 1; s <= steps; s++) {
      const px = last.x + (dx * s) / steps;
      const py = last.y + (dy * s) / steps;
      const radius = 0.15;
      const x0 = Math.max(0, Math.floor((px - radius * 2.4 / aspect) * COLS));
      const x1 = Math.min(COLS - 1, Math.ceil((px + radius * 2.4 / aspect) * COLS));
      for (let j = 0; j < ROWS; j++) {
        const v = 1 - (j + 0.5) / ROWS;
        const oy = v - py;
        if (Math.abs(oy) > radius * 2.4) continue;
        for (let i = x0; i <= x1; i++) {
          const ox = ((i + 0.5) / COLS - px) * aspect;
          const f = Math.exp(-(ox * ox + oy * oy) / (radius * radius * 0.5));
          const k = (j * COLS + i) * 2;
          field[k] = gsap.utils.clamp(-0.5, 0.5, field[k] + (dx / steps) * f * 0.85);
          field[k + 1] = gsap.utils.clamp(-0.6, 0.6, field[k + 1] - (dy / steps) * f * 0.85);
        }
      }
    }
    last = { x, y };
    asleep = false;
  }

  function tick(_t: number, delta: number) {
    if (asleep) return;
    let peak = 0;
    const decay = keep || last ? 1 : Math.exp(-delta * 0.0016);
    for (let i = 0, n = COLS * ROWS; i < n; i++) {
      const x = (field[i * 2] *= decay);
      const y = (field[i * 2 + 1] *= decay);
      peak = Math.max(peak, Math.abs(x), Math.abs(y));
      half[i * 4] = DataUtils.toHalfFloat(x);
      half[i * 4 + 1] = DataUtils.toHalfFloat(y);
    }
    fieldTex.needsUpdate = true;
    renderer.render(scene, camera);
    if (peak < 0.0004) field.fill(0);
    if (peak < 0.0004 || (keep && !last)) asleep = true;
  }

  const at = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
  };
  let hint: gsap.core.Tween | null = null;
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || e.buttons) {
      hint?.kill();
      drag(...at(e));
    }
  };
  const release = () => {
    last = null;
    asleep = false;
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  document.fonts.load('700 100px "Manrope Variable"').then(drawWord);

  return {
    setWord(v: string) {
      word = v;
      drawWord();
    },
    setKeep(v: boolean) {
      keep = v;
      asleep = false;
    },
    setInk(ink: string, paper: string) {
      material.uniforms.uInk.value = rgb(ink);
      material.uniforms.uPaper.value = rgb(paper);
      asleep = false;
    },
    /** Off-screen, the loop is fully stopped. */
    run(on: boolean) {
      if (on === running) return;
      running = on;
      if (on) gsap.ticker.add(tick);
      else gsap.ticker.remove(tick);
    },
    /** Shows once what the surface does, by dragging a curve through the word. */
    hint() {
      const p = { t: 0 };
      hint = gsap.to(p, {
        t: 1, duration: 1.5, ease: 'power2.inOut',
        onUpdate: () => drag(0.16 + p.t * 0.66, 0.5 + Math.sin(p.t * 6.2) * 0.2),
        onComplete: release,
        onInterrupt: release,
      });
    },
    png: () => new Promise<Blob | null>((done) => {
      renderer.render(scene, camera);
      canvas.toBlob(done, 'image/png');
    }),
    destroy() {
      hint?.kill();
      ro.disconnect();
      gsap.ticker.remove(tick);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', release);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      wordTex.dispose();
      fieldTex.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
export type Smear = ReturnType<typeof createSmear>;
