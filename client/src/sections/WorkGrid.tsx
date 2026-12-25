import { useRef } from 'react';
import type { Project, Site } from '../../../shared/schema.ts';
import { Label, Magnetic, Plus, Roll } from '../components/bits.tsx';
import { ProjectGrid } from '../components/ProjectCard.tsx';
import { useMotion } from '../lib/motion.ts';
import { TLink } from '../lib/transition.tsx';

export function WorkGrid({ site, projects }: { site: Site; projects: Project[] }) {
  const ref = useRef<HTMLElement>(null);
  useMotion(ref);
  const featured = projects.filter((p) => p.featured);
  if (!featured.length) return null;
  return (
    <section className="wrap block" id="work" ref={ref}>
      <div className="work-top"><Label>{site.work.label}</Label><span aria-label={`${projects.length} projects`}>({projects.length})</span></div>
      <div className="work-head">
        <h2 className="h-huge" data-chars>{site.work.heading}</h2>
        <Magnetic pull={0.2}><TLink to="/work" label="Work" className="btn"><Roll>{site.work.button}</Roll><Plus /></TLink></Magnetic>
      </div>
      <ProjectGrid projects={featured} />
    </section>
  );
}
