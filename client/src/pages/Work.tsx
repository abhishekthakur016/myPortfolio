import { useRef } from 'react';
import { ProjectGrid } from '../components/ProjectCard.tsx';
import { TLink } from '../lib/transition.tsx';
import { useData } from '../lib/data.tsx';
import { useMotion } from '../lib/motion.ts';

export function Work() {
  const { projects } = useData();
  const ref = useRef<HTMLDivElement>(null);
  useMotion(ref);
  return (
    <div className="wrap page" ref={ref}>
      <h1 className="h-page" data-chars>Work</h1>
      {projects.length ? <ProjectGrid projects={projects} /> : <p className="lede">No projects have been published yet.</p>}
    </div>
  );
}

export function NotFound() {
  const { projects } = useData();
  return (
    <div className="wrap page">
      <h1 className="h-page">Not here</h1>
      <p className="lede">This page doesn’t exist, or it has moved.</p>
      <p className="lost"><TLink to="/" className="btn">Go to the home page</TLink>{projects.length > 0 && <TLink to="/work" className="btn-line">See all projects</TLink>}</p>
    </div>
  );
}
