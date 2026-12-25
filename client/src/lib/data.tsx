import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import type { PublicData } from '../../../shared/schema.ts';
import { DEMO } from './env.ts';

const Data = createContext<PublicData | null>(null);

export function useData() {
  const data = use(Data);
  if (!data) throw new Error('useData needs DataProvider');
  return data;
}

function embedded(): PublicData | null {
  const el = document.getElementById('data');
  return el?.textContent ? JSON.parse(el.textContent) : null;
}

/** The server puts the content in the page, so there is normally nothing to wait for. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(embedded);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (data) return;
    const load = DEMO
      ? import('../../../shared/seed.ts').then((s): PublicData => ({ site: s.seedSite, projects: s.seedProjects }))
      : fetch(`/api/site${location.search.includes('preview=1') ? '?preview=1' : ''}`).then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json();
        });
    load.then(setData, () => setFailed(true));
  }, [data]);

  useEffect(() => {
    if (data) document.documentElement.style.setProperty('--accent', data.site.theme.accent);
  }, [data]);

  if (failed) {
    return (
      <main className="plain-page">
        <p>The page couldn’t load its content.</p>
        <button className="btn" onClick={() => location.reload()}>Try again</button>
      </main>
    );
  }
  return data && <Data value={data}>{children}</Data>;
}
