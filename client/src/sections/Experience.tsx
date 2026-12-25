import { useRef } from 'react';
import type { Site } from '../../../shared/schema.ts';
import { Label, ResumeButton } from '../components/bits.tsx';
import { useMotion } from '../lib/motion.ts';

export function Experience({ site }: { site: Site }) {
  const ref = useRef<HTMLElement>(null);
  useMotion(ref);
  const { label, heading, items } = site.experience;
  return (
    <section className="wrap block" id="experience" ref={ref}>
      <div className="split">
        <Label>{label}</Label>
        <div>
          <h2 className="h-lead" data-lines>{heading}</h2>
          <ol className="exp">
            {items.map((x, i) => (
              <li key={i}>
                <div className="rule" data-rule />
                <p className="exp-when">{[x.start, x.end].filter(Boolean).join(' to ')}</p>
                <div><h3>{x.title}</h3><p>{x.place}</p>{x.body && <p className="exp-body">{x.body}</p>}</div>
              </li>
            ))}
          </ol>
          {site.profile.resume && <ResumeButton />}
        </div>
      </div>
    </section>
  );
}
