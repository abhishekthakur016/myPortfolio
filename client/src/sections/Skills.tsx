import { useRef, useState } from 'react';
import type { Project, Site } from '../../../shared/schema.ts';
import { Label } from '../components/bits.tsx';
import { useMotion } from '../lib/motion.ts';
import { TLink } from '../lib/transition.tsx';

/** The list is the interface: pick a tool and the panel shows which projects it was used on. */
export function Skills({ site, projects }: { site: Site; projects: Project[] }) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState<number | null>(null);
  useMotion(ref);
  const { label, heading, items } = site.skills;
  const skill = active === null ? null : items[active];
  const used = skill ? projects.filter((p) => p.technologies.some((t) => t.toLowerCase() === skill.name.toLowerCase())) : [];

  return (
    <section className="skills wrap block" id="skills" ref={ref}>
      <div className="split">
        <div className="skills-side">
          <Label>{label}</Label>
          <div className="skills-panel" aria-live="polite">
            <h2>{skill ? skill.name : heading}</h2>
            <p>{skill ? skill.note : 'Pick a tool to see where I’ve used it.'}</p>
            {used.length > 0 && (
              <ul>{used.map((p) => <li key={p.slug}><TLink to={`/work/${p.slug}`} label={p.title}>{p.title}</TLink></li>)}</ul>
            )}
          </div>
        </div>
        <ul className={active === null ? 'skill-list' : 'skill-list picked'}>
          {items.map((s, i) => (
            <li key={s.name}>
              <button
                aria-pressed={i === active}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
              >
                {s.name}
              </button>
              {i < items.length - 1 && <span aria-hidden="true">,</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
