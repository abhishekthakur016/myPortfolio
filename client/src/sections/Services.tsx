import { useRef, useState } from 'react';
import type { Site } from '../../../shared/schema.ts';
import { Label, Plus } from '../components/bits.tsx';
import { ScrollTrigger, useMotion } from '../lib/motion.ts';

export function Services({ site }: { site: Site }) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(0);
  useMotion(ref);
  const { label, heading, items } = site.services;
  return (
    <section className="wrap block" id="services" ref={ref}>
      <div className="split">
        <Label>{label}</Label>
        <h2 className="h-lead" data-lines>{heading}</h2>
      </div>
      <ul className="acc">
        {items.map((s, i) => (
          <li key={s.title} className={i === open ? 'open' : ''}>
            <div className="rule" data-rule />
            <h3>
              <button id={`svc-${i}`} aria-expanded={i === open} aria-controls={`svc-p-${i}`} onClick={() => setOpen(i === open ? -1 : i)}>
                <span>{s.title}</span><Plus />
              </button>
            </h3>
            <div className="acc-body" id={`svc-p-${i}`} role="region" aria-labelledby={`svc-${i}`} inert={i !== open} onTransitionEnd={(e) => e.propertyName === 'grid-template-rows' && ScrollTrigger.refresh()}>
              <div><p>{s.body}</p></div>
            </div>
          </li>
        ))}
        <li aria-hidden="true"><div className="rule" data-rule /></li>
      </ul>
    </section>
  );
}
