import type { Media } from '../../../shared/schema.ts';

export const DEMO = import.meta.env.MODE === 'demo';

const matches = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const reducedMotion = () => matches('(prefers-reduced-motion: reduce)');
export const finePointer = () => matches('(hover: hover) and (pointer: fine)');

let webgl: boolean | undefined;
export function hasWebGL() {
  if (webgl === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2');
    webgl = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return webgl;
}

/** The static demo is served from a subfolder, so root-relative files need a relative path there. */
export const asset = (url: string) => (DEMO && url.startsWith('/') ? `.${url}` : url);
export const isPlaceholder = (m: Media | null | undefined) => Boolean(m?.url.startsWith('/placeholders/'));
