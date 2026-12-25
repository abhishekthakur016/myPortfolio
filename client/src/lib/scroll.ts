import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reducedMotion } from './env.ts';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
/** Smoothed scroll speed, about -1 to 1. Read by the image shader. */
export const scroll = { velocity: 0 };

/** One clock for everything: GSAP's ticker drives Lenis, and Lenis tells ScrollTrigger where the page is. */
export function startSmoothScroll() {
  if (reducedMotion()) return () => {};
  const instance = new Lenis({ lerp: 0.11, anchors: false });
  lenis = instance;
  instance.on('scroll', ScrollTrigger.update);
  const tick = (time: number) => {
    instance.raf(time * 1000);
    const target = Math.max(-1, Math.min(1, instance.velocity / 60));
    scroll.velocity += (target - scroll.velocity) * 0.18;
    if (Math.abs(scroll.velocity) < 0.0005) scroll.velocity = 0;
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    instance.destroy();
    lenis = null;
    scroll.velocity = 0;
  };
}

export function scrollToTarget(target: HTMLElement | number, immediate = false) {
  if (immediate) lenis?.resize(); // a new page has a new height
  if (lenis) lenis.scrollTo(target, { immediate, force: true, duration: 1.3, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else if (typeof target === 'number') window.scrollTo(0, target);
  else target.scrollIntoView();
}

export const lockScroll = (on: boolean) => {
  if (on) lenis?.stop();
  else lenis?.start();
  document.documentElement.classList.toggle('locked', on);
};
