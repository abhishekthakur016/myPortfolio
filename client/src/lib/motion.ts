import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { reducedMotion } from './env.ts';

gsap.registerPlugin(ScrollTrigger, SplitText);

const when = (trigger: Element, start = 'top 86%') => ({ trigger, start, once: true });

/**
 * Markup asks for motion with data attributes and this wires it up:
 *   data-lines            text rises out of its own line, one line at a time
 *   data-chars            the same, one letter at a time
 *   data-mask             an image is uncovered from the bottom edge
 *   data-rule             a line draws itself from the left
 *   data-count            a number counts up to its value
 *   data-drift="12"       the element moves against the scroll, by that % of its height
 * Text and controls without an attribute stay still on purpose.
 */
function wire(root: Element) {
  const all = (sel: string) => gsap.utils.toArray<HTMLElement>(root.querySelectorAll(sel));

  for (const el of all('[data-lines]')) {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'ln',
      autoSplit: true,
      onSplit: (s) => gsap.from(s.lines, { yPercent: 112, duration: 1.15, ease: 'expo.out', stagger: 0.09, scrollTrigger: when(el) }),
    });
  }
  for (const el of all('[data-chars]')) {
    const delay = Number(el.dataset.delay) || 0;
    SplitText.create(el, {
      type: 'words,chars',
      mask: 'chars',
      charsClass: 'ch',
      autoSplit: true,
      onSplit: (s) => gsap.from(s.chars, { yPercent: 115, duration: 1.2, delay, ease: 'expo.out', stagger: 0.035, scrollTrigger: when(el, 'top 95%') }),
    });
  }
  for (const el of all('[data-mask]')) {
    const delay = Number(el.dataset.delay) || 0;
    const tl = gsap.timeline({ delay, scrollTrigger: when(el, 'top 90%') });
    tl.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut', clearProps: 'clipPath' });
    const inner = el.querySelector('.pic-move');
    if (inner) tl.fromTo(inner, { scale: 1.35 }, { scale: 1, duration: 1.6, ease: 'expo.out', clearProps: 'transform' }, 0.25);
  }
  for (const el of all('[data-rule]')) {
    gsap.from(el, { scaleX: 0, transformOrigin: 'left', duration: 1.2, ease: 'expo.inOut', scrollTrigger: when(el, 'top 95%') });
  }
  for (const el of all('[data-count]')) {
    const end = Number(el.dataset.count);
    const state = { v: 0 };
    el.textContent = '0';
    gsap.to(state, { v: end, duration: 1.6, ease: 'power3.out', scrollTrigger: when(el), onUpdate: () => void (el.textContent = Math.round(state.v).toLocaleString('en-IN')) });
  }
  gsap.matchMedia(root).add('(min-width: 760px)', () => {
    for (const el of all('[data-drift]')) {
      const by = Number(el.dataset.drift);
      gsap.fromTo(el, { yPercent: -by }, { yPercent: by, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    }
  });
}

export function useMotion(ref: RefObject<HTMLElement | null>, key: unknown = null) {
  useLayoutEffect(() => {
    if (!ref.current || reducedMotion()) return;
    const root = ref.current;
    const ctx = gsap.context(() => wire(root), root);
    return () => ctx.revert();
  }, [ref, key]);
}

export { gsap, ScrollTrigger };
