import type { Media, PublicData } from '../shared/schema.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Safe inside a <script> element. */
const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

/** Adds per-page metadata and the page's content to the built index.html, so nothing flashes or shifts on load. */
export function renderPage(template: string, data: PublicData, pathname: string, origin: string) {
  const { site, projects } = data;
  const base = (site.seo.siteUrl || origin).replace(/\/$/, '');
  const slug = /^\/work\/([^/]+)\/?$/.exec(pathname)?.[1];
  const project = slug ? projects.find((p) => p.slug === slug) : undefined;
  const known = pathname === '/' || /^\/work\/?$/.test(pathname) || Boolean(project);

  let title = site.seo.title;
  let description = site.seo.description;
  let image: Media | null = site.seo.ogImage ?? site.hero.portrait;
  if (project) {
    title = project.seoTitle || `${project.title}, ${project.category} by ${site.profile.name}`;
    description = project.seoDescription || project.tagline;
    image = project.cover ?? image;
  } else if (known && pathname !== '/') {
    title = `Work by ${site.profile.name}`;
  } else if (!known) {
    title = `Page not found, ${site.profile.name}`;
  }

  const url = base + (pathname === '/' ? '/' : pathname.replace(/\/$/, ''));
  const imageUrl = image?.type === 'image' && image.url ? new URL(image.url, base).href : '';
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.profile.name,
    jobTitle: site.profile.role,
    url: base,
    sameAs: site.socials.map((s) => s.url).filter(Boolean),
  };
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    imageUrl && `<meta property="og:image" content="${esc(imageUrl)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    (site.seo.noindex || !known || data.preview) && `<meta name="robots" content="noindex">`,
    `<script type="application/ld+json">${json(person)}</script>`,
  ];
  const html = template
    .replace(/<title>.*?<\/title>/s, () => head.filter(Boolean).join('\n    '))
    .replace('<!--data-->', () => `<script type="application/json" id="data">${json(data)}</script>`);
  return { html, status: known ? 200 : 404 };
}
