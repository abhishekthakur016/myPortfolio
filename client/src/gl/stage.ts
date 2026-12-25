import { Mesh, OrthographicCamera, LinearFilter, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector2, WebGLRenderer } from 'three';
import gsap from 'gsap';
import { scroll } from '../lib/scroll.ts';

/**
 * One WebGL context draws every image effect on the page.
 * Each image owns a small 2D canvas that lies exactly on top of its <img>. When something happens to the image
 * (pointer over it, fast scrolling), the shared renderer draws a frame and copies it across. When it settles,
 * the canvas hides and the plain <img> shows again. So idle images cost nothing.
 */

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uA, uB;
  uniform vec2 uCoverA, uCoverB, uMouse, uPush;
  uniform float uHover, uMix, uVelocity, uTime, uAspect;

  vec3 mod289(vec3 x) { return x - floor(x / 289.0) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x / 289.0) * 289.0; }
  vec3 permute(vec3 x) { return mod289((x * 34.0 + 1.0) * x); }
  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy)), x0 = v - i + dot(i, C.xx);
    vec2 i1 = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m *= m; m *= m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0, h = abs(x) - 0.5, a0 = x - floor(x + 0.5);
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  vec2 cover(vec2 uv, vec2 s) { return (uv - 0.5) * s + 0.5; }

  void main() {
    vec2 uv = vUv;
    vec2 toMouse = (uv - uMouse) * vec2(uAspect, 1.0);
    float near = exp(-dot(toMouse, toMouse) * 9.0) * uHover;
    float n = snoise(uv * 2.6 + uTime * 0.22);
    float n2 = snoise(uv * 5.0 - uTime * 0.16 + 7.0);

    vec2 liquid = vec2(n, n2) * 0.022 * near - uPush * near * 0.9;
    float bend = sin(uv.x * 3.14159265) * uVelocity * 0.075;
    vec2 d = liquid + vec2(0.0, bend);

    float edge = smoothstep(0.0, 1.0, uMix * 1.6 - (0.3 + 0.3 * n));
    vec2 swap = vec2(n2, n) * 0.09;
    vec2 a = clamp(uv + d + swap * edge, 0.0, 1.0);
    vec2 b = clamp(uv + d - swap * (1.0 - edge), 0.0, 1.0);

    float split = uVelocity * 0.012 + near * length(uPush) * 0.25;
    vec2 ca = cover(a, uCoverA);
    vec3 A = vec3(texture2D(uA, ca + vec2(0.0, split)).r, texture2D(uA, ca).g, texture2D(uA, ca - vec2(0.0, split)).b);
    vec3 B = texture2D(uB, cover(b, uCoverB)).rgb;
    gl_FragColor = vec4(mix(A, B, uMix > 0.001 ? edge : 0.0), 1.0);
  }
`;

type Item = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  source: HTMLImageElement | null;
  img2: HTMLImageElement | null;
  a: Texture | null;
  b: Texture | null;
  hover: number;
  mix: number;
  over: boolean;
  inView: boolean;
  shown: boolean;
  mouse: Vector2;
  target: Vector2;
  push: Vector2;
};

let renderer: WebGLRenderer | null = null;
let scene: Scene;
let camera: OrthographicCamera;
let geometry: PlaneGeometry;
let material: ShaderMaterial;
const items = new Set<Item>();

function open() {
  renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.setScissorTest(true);
  scene = new Scene();
  camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  geometry = new PlaneGeometry(2, 2);
  material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    depthTest: false,
    uniforms: {
      uA: { value: null }, uB: { value: null }, uCoverA: { value: new Vector2(1, 1) }, uCoverB: { value: new Vector2(1, 1) },
      uMouse: { value: new Vector2(0.5, 0.5) }, uPush: { value: new Vector2() }, uHover: { value: 0 }, uMix: { value: 0 },
      uVelocity: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
    },
  });
  scene.add(new Mesh(geometry, material));
  gsap.ticker.add(tick);
}

function close() {
  gsap.ticker.remove(tick);
  geometry.dispose();
  material.dispose();
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}

function texture(img: HTMLImageElement) {
  const t = new Texture(img);
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** Same maths as object-fit: cover, so the canvas and the <img> line up to the pixel. */
function cover(out: Vector2, img: HTMLImageElement, aspect: number) {
  const ia = img.naturalWidth / img.naturalHeight;
  out.set(Math.min(1, aspect / ia), Math.min(1, ia / aspect));
}

function hide(it: Item) {
  if (!it.shown) return;
  it.canvas.style.visibility = 'hidden';
  it.shown = false;
}

function tick(time: number, delta: number) {
  if (!renderer) return;
  const ease = 1 - Math.exp(-delta * 0.0075);
  const velocity = Math.abs(scroll.velocity) > 0.012 ? scroll.velocity : 0;

  for (const it of items) {
    it.hover += ((it.over ? 1 : 0) - it.hover) * ease;
    it.mix += ((it.over && it.img2 ? 1 : 0) - it.mix) * ease * 0.75;
    it.push.multiplyScalar(Math.exp(-delta * 0.006));
    it.mouse.lerp(it.target, 1 - Math.exp(-delta * 0.012));
    const live = it.inView && (it.hover > 0.004 || it.mix > 0.004 || velocity !== 0);
    if (!live || !it.source?.complete || !it.source.naturalWidth) {
      hide(it);
      continue;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(it.canvas.clientWidth * dpr);
    const h = Math.round(it.canvas.clientHeight * dpr);
    if (!w || !h) continue;
    if (it.canvas.width !== w || it.canvas.height !== h) {
      it.canvas.width = w;
      it.canvas.height = h;
    }
    const gl = renderer.domElement;
    if (gl.width < w || gl.height < h) renderer.setSize(Math.max(gl.width, w), Math.max(gl.height, h), false);

    it.a ??= texture(it.source);
    if (it.img2?.complete && it.img2.naturalWidth) it.b ??= texture(it.img2);
    const u = material.uniforms;
    u.uA.value = it.a;
    u.uB.value = it.b ?? it.a;
    cover(u.uCoverA.value, it.source, w / h);
    cover(u.uCoverB.value, it.b ? it.img2! : it.source, w / h);
    u.uMouse.value.copy(it.mouse);
    u.uPush.value.copy(it.push);
    u.uHover.value = it.hover;
    u.uMix.value = it.b ? it.mix : 0;
    u.uVelocity.value = velocity;
    u.uTime.value = time;
    u.uAspect.value = w / h;
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.render(scene, camera);
    it.ctx.drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h);
    if (!it.shown) {
      it.canvas.style.visibility = 'visible';
      it.shown = true;
    }
  }
}

export function attach(frame: HTMLElement, canvas: HTMLCanvasElement, img: HTMLImageElement, hoverSrc: string | null, hoverArea: HTMLElement) {
  if (!renderer) open();
  const it: Item = {
    canvas, ctx: canvas.getContext('2d')!, source: null, img2: null, a: null, b: null, hover: 0, mix: 0, over: false, inView: true, shown: false,
    mouse: new Vector2(0.5, 0.5), target: new Vector2(0.5, 0.5), push: new Vector2(),
  };
  items.add(it);

  // With srcset, an <img> reports a scaled size. A plain copy of the same cached file has the true one.
  const load = () => {
    const source = new Image();
    source.src = img.currentSrc || img.src;
    it.a?.dispose();
    it.a = null;
    it.source = source;
  };
  if (img.complete && img.naturalWidth) load();
  img.addEventListener('load', load);

  const point = (e: PointerEvent) => {
    const r = frame.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height] as const;
  };
  const enter = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (hoverSrc && !it.img2) {
      it.img2 = new Image();
      it.img2.decoding = 'async';
      it.img2.src = hoverSrc;
    }
    it.target.set(...point(e));
    it.mouse.copy(it.target);
    it.over = true;
  };
  const move = (e: PointerEvent) => {
    if (!it.over) return;
    const [x, y] = point(e);
    it.push.x = gsap.utils.clamp(-0.16, 0.16, it.push.x + (x - it.target.x) * 0.55);
    it.push.y = gsap.utils.clamp(-0.16, 0.16, it.push.y + (y - it.target.y) * 0.55);
    it.target.set(x, y);
  };
  const leave = () => void (it.over = false);
  hoverArea.addEventListener('pointerenter', enter);
  hoverArea.addEventListener('pointermove', move);
  hoverArea.addEventListener('pointerleave', leave);
  const io = new IntersectionObserver(([e]) => void (it.inView = e.isIntersecting));
  io.observe(frame);

  return () => {
    io.disconnect();
    img.removeEventListener('load', load);
    hoverArea.removeEventListener('pointerenter', enter);
    hoverArea.removeEventListener('pointermove', move);
    hoverArea.removeEventListener('pointerleave', leave);
    hide(it);
    it.a?.dispose();
    it.b?.dispose();
    items.delete(it);
    if (!items.size && renderer) close();
  };
}
