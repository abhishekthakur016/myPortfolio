import type { ReactNode } from 'react';
import type { SectionId } from '../../../shared/schema.ts';
import { useData } from '../lib/data.tsx';
import { About } from '../sections/About.tsx';
import { Contact } from '../sections/Contact.tsx';
import { Experience } from '../sections/Experience.tsx';
import { Hero } from '../sections/Hero.tsx';
import { Play } from '../sections/Play.tsx';
import { Services } from '../sections/Services.tsx';
import { Skills } from '../sections/Skills.tsx';
import { WorkGrid } from '../sections/WorkGrid.tsx';

/** Order and visibility come from the admin panel. */
export function Home() {
  const { site, projects } = useData();
  const parts: Record<SectionId, ReactNode> = {
    about: <About site={site} />,
    skills: <Skills site={site} projects={projects} />,
    work: <WorkGrid site={site} projects={projects} />,
    services: <Services site={site} />,
    experience: <Experience site={site} />,
    play: <Play site={site} />,
    contact: <Contact site={site} />,
  };
  return (
    <>
      <Hero />
      {site.sections.filter((s) => s.visible).map((s) => <div key={s.id} className={`slot-${s.id}`}>{parts[s.id]}</div>)}
    </>
  );
}
