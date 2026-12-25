import { useRef } from 'react';
import type { Site } from '../../../shared/schema.ts';
import { Label, Plus } from '../components/bits.tsx';
import { Picture } from '../components/Picture.tsx';
import { useMotion } from '../lib/motion.ts';

const Stat = ({ s }: { s: Site['about']['stats'][number] }) => (
  <div className="stat">
    <Plus />
    <p className="stat-n">{s.prefix}<span data-count={s.value}>{s.value.toLocaleString('en-IN')}</span>{s.suffix}</p>
    <div className="stat-foot"><div className="rule rule-accent" data-rule /><p>{s.label}</p></div>
  </div>
);

export function About({ site }: { site: Site }) {
  const ref = useRef<HTMLElement>(null);
  useMotion(ref);
  const { label, headline, body, stats, feature } = site.about;
  return (
    <section className="about wrap block" id="about" ref={ref}>
      <div className="split">
        <Label>{label}</Label>
        <div>
          <h2 className="h-lead" data-lines>{headline}</h2>
          {body && <p className="lede">{body}</p>}
        </div>
      </div>
      <div className={`trio trio-${stats.length}`}>
        {stats[0] && <Stat s={stats[0]} />}
          <div className="feature">
            <Picture media={feature.media} drift={5} sizes="(min-width: 760px) 32vw, 100vw" />
            <div className="feature-text"><p>{feature.title}</p><p>{feature.caption}</p></div>
          </div>
        {stats[1] && <Stat s={stats[1]} />}
      </div>
    </section>
  );
}
