import { useRef, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import type { Project as P } from '../../../shared/schema.ts';
import { Arrow, Label, Magnetic, Roll } from '../components/bits.tsx';
import { Picture } from '../components/Picture.tsx';
import { useData } from '../lib/data.tsx';
import { useMotion } from '../lib/motion.ts';
import { TLink } from '../lib/transition.tsx';
import { NotFound } from './Work.tsx';

const Paras = ({ text }: { text: string }) => text.split(/\n{2,}/).filter(Boolean).map((t, i) => <p key={i}>{t}</p>);
const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export function ProjectPage() {
  const { slug } = useParams();
  const { projects } = useData();
  const i = projects.findIndex((p) => p.slug === slug);
  if (i < 0) return <NotFound />;
  const n = projects.length;
  return <Case key={slug} p={projects[i]} prev={projects[(i - 1 + n) % n]} next={projects[(i + 1) % n]} many={n > 1} />;
}

function Case({ p, prev, next, many }: { p: P; prev: P; next: P; many: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useMotion(ref);
  const facts: [string, ReactNode][] = [
    ['Client', p.client],
    ['Industry', p.industry],
    ['My role', p.role],
    ['Year', p.year],
    ['Delivered', p.deliverables.length ? <ul>{p.deliverables.map((d) => <li key={d}>{d}</li>)}</ul> : ''],
    ['Website', p.liveUrl && <a href={p.liveUrl} target="_blank" rel="noopener noreferrer">{host(p.liveUrl)}<Arrow out /></a>],
    ['Code', p.githubUrl && <a href={p.githubUrl} target="_blank" rel="noopener noreferrer">GitHub<Arrow out /></a>],
  ];
  const [lead, rest] = splitGallery(p.gallery);

  return (
    <article className="case" ref={ref}>
      <header className="wrap page case-head">
        {p.category && <Label>{p.category}</Label>}
        <h1 className="h-page" data-chars>{p.title}</h1>
        {p.tagline && <p className="case-tag" data-lines>{p.tagline}</p>}
      </header>
      <div className="wrap"><Picture media={p.hero ?? p.cover} className="case-hero" priority drift={6} delay={0.2} /></div>

      <section className="wrap block case-over">
        <div>
          {p.overviewHeading && <h2 className="h-lead" data-lines>{p.overviewHeading}</h2>}
          <div className="prose"><Paras text={p.overview} /></div>
        </div>
        <dl className="facts">
          {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><div className="rule" data-rule /><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </section>

      <Gallery items={lead} />

      {p.objectives.length > 0 && (
        <section className="wrap block split">
          <Label as="h2">Objectives</Label>
          <ul className="goals">{p.objectives.map((o) => <li key={o}><div className="rule" data-rule /><p>{o}</p></li>)}</ul>
        </section>
      )}

      {p.insight.heading && (
        <section className="insight">
          <div className="wrap"><h2 data-lines>{p.insight.heading}</h2><div className="prose"><Paras text={p.insight.body} /></div></div>
        </section>
      )}

      {p.process.length > 0 && (
        <section className="wrap block split">
          <Label as="h2">Process</Label>
          <ol className="steps">
            {p.process.map((s, i) => (
              <li key={i}>
                <div className="rule" data-rule />
                <span className="step-n" aria-hidden="true">{i + 1}</span>
                <div><h3>{s.title}</h3><div className="prose"><Paras text={s.body} /></div>{s.media && <Picture media={s.media} className="step-pic" drift={5} />}</div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <Gallery items={rest} />

      {p.technologies.length > 0 && (
        <section className="wrap block split">
          <Label as="h2">Built with</Label>
          <p className="stack" data-lines>{p.technologies.join(', ')}</p>
        </section>
      )}

      {p.outcome.heading && (
        <section className="wrap block split">
          <Label as="h2">Outcome</Label>
          <div><h3 className="h-lead" data-lines>{p.outcome.heading}</h3><div className="prose"><Paras text={p.outcome.body} /></div></div>
        </section>
      )}

      {(p.credits.length > 0 || p.liveUrl) && (
        <div className="wrap case-end">
          {p.credits.length > 0 && <dl>{p.credits.map((c) => <div key={c.label}><dt>{c.label}</dt><dd>{c.value}</dd></div>)}</dl>}
          {p.liveUrl && <Magnetic pull={0.2}><a className="btn btn-big" href={p.liveUrl} target="_blank" rel="noopener noreferrer"><Roll>Visit the site</Roll><Arrow out /></a></Magnetic>}
        </div>
      )}

      {many && (
        <nav className="wrap pager" aria-label="More projects">
          <div className="rule" data-rule />
          <TLink to={`/work/${prev.slug}`} label={prev.title} className="pager-prev"><span>Previous</span><b><Roll>{prev.title}</Roll></b></TLink>
          <TLink to={`/work/${next.slug}`} label={next.title} className="pager-next" data-cursor="Next">
            <div><span>Next</span><b><Roll>{next.title}</Roll></b></div>
            <Picture media={next.cover} hover={next.hoverImage} hoverWithin=".pager-next" sizes="40vw" />
          </TLink>
        </nav>
      )}
    </article>
  );
}

/** The first row of the gallery sits by the overview; everything else follows the process. */
function splitGallery(g: P['gallery']) {
  const n = g[0]?.size === 'half' && g[1]?.size === 'half' ? 2 : 1;
  return [g.slice(0, n), g.slice(n)];
}

const Gallery = ({ items }: { items: P['gallery'] }) =>
  items.length ? (
    <div className="wrap gallery">
      {items.map((g, i) => g.media && (
        <figure key={i} className={g.size}>
          <Picture media={g.media} drift={g.size === 'full' ? 6 : 4} sizes={g.size === 'full' ? '100vw' : '50vw'} />
          {g.caption && <figcaption>{g.caption}</figcaption>}
        </figure>
      ))}
    </div>
  ) : null;
