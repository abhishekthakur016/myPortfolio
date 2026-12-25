import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { finePointer, reducedMotion } from '../lib/env.ts';
import { gsap } from '../lib/motion.ts';

/** A label that joins the normal pointer over things with data-cursor="View". The system pointer always stays. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    if (!finePointer() || reducedMotion()) return;
    const el = ref.current!;
    const text = el.firstElementChild!;
    const x = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
    let current: Element | null = null;
    const move = (e: PointerEvent) => {
      const host = (e.target as Element | null)?.closest?.('[data-cursor]') ?? null;
      if (host && !current) gsap.set(el, { x: e.clientX, y: e.clientY });
      x(e.clientX);
      y(e.clientY);
      if (host !== current) {
        current = host;
        if (host) text.textContent = host.getAttribute('data-cursor');
        el.classList.toggle('on', Boolean(host));
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      el.classList.remove('on');
    };
  }, [pathname]);
  return <div className="cursor" ref={ref} aria-hidden="true"><span /></div>;
}
