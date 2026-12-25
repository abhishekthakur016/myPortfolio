import { useEffect, useRef, type ReactNode } from 'react';
import { finePointer, reducedMotion } from '../lib/env.ts';
import { gsap } from '../lib/motion.ts';

/** Leans towards the pointer and springs back. */
export function Magnetic({ children, pull = 0.3, className = '' }: { children: ReactNode; pull?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!finePointer() || reducedMotion()) return;
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const ox = Number(gsap.getProperty(el, 'x'));
      const oy = Number(gsap.getProperty(el, 'y'));
      x((e.clientX - (r.left - ox + r.width / 2)) * pull);
      y((e.clientY - (r.top - oy + r.height / 2)) * pull);
    };
    const leave = () => {
      x(0);
      y(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.killTweensOf(el);
    };
  }, [pull]);
  return <span className={`magnetic ${className}`} ref={ref}>{children}</span>;
}

/** Text that rolls to an identical copy when its link or button is hovered. */
export const Roll = ({ children }: { children: string }) => (
  <span className="roll" data-text={children}>
    <span>{children}</span>
  </span>
);

export const Plus = () => (
  <svg className="i-plus" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10" /></svg>
);
export const Arrow = ({ out = false }: { out?: boolean }) => (
  <svg className={out ? 'i-arrow i-out' : 'i-arrow'} viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h15M11.5 1.5 16 6l-4.5 4.5" /></svg>
);

export const Label = ({ children, as: As = 'p', id }: { children: ReactNode; as?: 'p' | 'h2'; id?: string }) => (
  <As className="label" id={id}><Plus />{children}</As>
);

const ICONS: Record<string, string> = {
  github: 'M8 .8a7.2 7.2 0 0 0-2.3 14c.4.1.5-.1.5-.3v-1.3c-2 .4-2.4-.9-2.4-.9-.4-.8-.8-1.1-.8-1.1-.7-.4 0-.4 0-.4.7 0 1.1.7 1.1.7.6 1.1 1.7.8 2.1.6 0-.5.2-.8.4-1-1.6-.2-3.3-.8-3.3-3.6 0-.8.3-1.4.8-1.9-.1-.2-.4-1 .1-2 0 0 .6-.2 2 .7a6.700 6.700 0 0 1 3.600 0c1.400-.9 2-.7 2-.7.400 1 .100 1.800.100 2 .500.500.700 1.100.700 1.900 0 2.800-1.700 3.400-3.300 3.600.300.200.500.700.500 1.300v2c0 .2.100.400.500.3A7.200 7.200 0 0 0 8 .8Z',
  linkedin: 'M1.500 5.600h2.700v8.600H1.500zM2.850 1.400a1.560 1.560 0 1 1 0 3.120 1.560 1.560 0 0 1 0-3.120M6 5.600h2.600v1.200c.400-.700 1.300-1.400 2.600-1.400 2.700 0 3.200 1.800 3.200 4.100v4.700h-2.700V10c0-1 0-2.300-1.400-2.300S8.700 8.800 8.700 9.900v4.300H6z',
};
export function SocialLink({ label, url }: { label: string; url: string }) {
  const icon = ICONS[label.toLowerCase()];
  return (
    <a className="social" href={url} target="_blank" rel="noopener noreferrer">
      {icon && <svg viewBox="0 0 16 16" aria-hidden="true"><path d={icon} /></svg>}
      {label}
    </a>
  );
}

export const ResumeButton = ({ className = '' }: { className?: string }) => (
  <Magnetic pull={0.2}>
    <a className={`resume ${className}`} href="/resume" download>
      <span>Download résumé</span>
      <svg viewBox="0 0 16 18" aria-hidden="true">
        <g className="resume-arrow"><path d="M8 1v10M4 7.500 8 11.500l4-4" /></g>
        <path className="resume-tray" d="M1 12v4.500h14V12" />
      </svg>
    </a>
  </Magnetic>
);
