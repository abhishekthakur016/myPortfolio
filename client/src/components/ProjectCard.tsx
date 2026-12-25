import type { Project } from '../../../shared/schema.ts';
import { TLink } from '../lib/transition.tsx';
import { Arrow, Magnetic, Roll } from './bits.tsx';
import { Picture } from './Picture.tsx';

export function ProjectCard({ project: p, wide }: { project: Project; wide: boolean }) {
  return (
    <li className={wide ? 'card card-wide' : 'card'}>
      <TLink to={`/work/${p.slug}`} label={p.title} data-cursor="View" className="card-link">
        <Picture media={p.cover} hover={p.hoverImage} hoverWithin=".card-link" sizes={wide ? '(min-width: 760px) 90vw, 100vw' : '(min-width: 760px) 45vw, 100vw'} />
        <div className="card-foot">
          <h3><Roll>{p.title}</Roll></h3>
          {p.category && <span className="tag">{p.category}</span>}
          <Magnetic pull={0.5} className="card-go"><span className="pill"><Arrow /></span></Magnetic>
        </div>
      </TLink>
    </li>
  );
}

/** Two columns. With an odd number of projects the last one takes the full width. */
export const ProjectGrid = ({ projects }: { projects: Project[] }) => (
  <ul className="cards">
    {projects.map((p, i) => <ProjectCard key={p.slug} project={p} wide={projects.length % 2 === 1 && i === projects.length - 1} />)}
  </ul>
);
