import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Cursor } from './components/Cursor.tsx';
import { Footer } from './components/Footer.tsx';
import { Nav } from './components/Nav.tsx';
import { DataProvider, useData } from './lib/data.tsx';
import { startSmoothScroll } from './lib/scroll.ts';
import { TransitionProvider } from './lib/transition.tsx';
import './styles/site.css';

export function PublicLayout() {
  useEffect(startSmoothScroll, []);
  return (
    <DataProvider>
      <TransitionProvider><Shell /></TransitionProvider>
    </DataProvider>
  );
}

function Shell() {
  const { site, projects, preview } = useData();
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const slug = pathname.split('/work/')[1];
    const p = slug && projects.find((x) => x.slug === slug);
    document.title = p ? p.seoTitle || `${p.title}, ${p.category} by ${site.profile.name}` : pathname.startsWith('/work') ? `Work by ${site.profile.name}` : site.seo.title;
  }, [pathname, projects, site]);

  // Opening a shared link such as /#contact
  useEffect(() => {
    if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
  }, []);

  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1}><Outlet /></main>
      <Footer />
      <Cursor />
      {preview && <p className="preview-flag">Draft preview. Only you can see this.</p>}
    </>
  );
}
