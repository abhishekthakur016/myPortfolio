import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Project } from '../../../shared/schema.ts';
import { api, type ApiError } from './api.ts';
import { Fields, move, Movers } from './Fields.tsx';
import { BLANK_PROJECT, PROJECT_FORM } from './forms.ts';
import { Confirm, LeaveGuard, Status, useToast } from './ui.tsx';

type Row = { id: string; draft: Project; live: boolean; changed: boolean };

export function ProjectsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const toast = useToast();
  const load = () => api<Row[]>('/projects').then(setRows, (e) => toast(e.message, 'bad'));
  useEffect(() => void load(), []);
  if (!rows) return null;

  const reorder = async (next: Row[]) => {
    setRows(next);
    try {
      await api('/projects/order', 'PUT', { ids: next.map((r) => r.id) });
      toast('Order saved');
    } catch (e) {
      toast((e as Error).message, 'bad');
      load();
    }
  };
  return (
    <>
      <div className="top">
        <div><h1>Projects</h1><p className="sub">Drag a row, or use the arrows, to change the order. The new order goes live at once.</p></div>
        <Link className="b b-main" to="/admin/projects/new">Add a project</Link>
      </div>
      {rows.length === 0 && <p className="panel">No projects yet. Add your first one to fill the Work section.</p>}
      <ol className="projects">
        {rows.map((r, i) => (
          <li
            key={r.id}
            draggable
            className={drag === i ? 'dragging' : ''}
            onDragStart={() => setDrag(i)}
            onDragEnd={() => setDrag(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drag !== null && drag !== i && reorder(move(rows, drag, i))}
          >
            <div className="thumb">{r.draft.cover && (r.draft.cover.type === 'video' ? <video src={r.draft.cover.url} muted preload="metadata" /> : <img src={r.draft.cover.thumb || r.draft.cover.url} alt="" draggable={false} />)}</div>
            <Link to={`/admin/projects/${r.id}`}><b>{r.draft.title}</b><span>{r.draft.category}{r.draft.featured ? '' : ', not on the home page'}</span></Link>
            <Status live={r.live} changed={r.changed} />
            <Movers i={i} n={rows.length} name={r.draft.title} onMove={(to) => reorder(move(rows, i, to))} />
          </li>
        ))}
      </ol>
    </>
  );
}

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

export function ProjectEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const [row, setRow] = useState<Row | null>(isNew ? { id: '', draft: BLANK_PROJECT, live: false, changed: true } : null);
  const [data, setData] = useState<Project | null>(isNew ? BLANK_PROJECT : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [goTo, setGoTo] = useState('');

  const take = (r: Row) => {
    setRow(r);
    setData(r.draft);
    setErrors({});
  };
  useEffect(() => {
    if (!isNew) api<Row>(`/projects/${id}`).then(take, (e) => { toast(e.message, 'bad'); navigate('/admin/projects'); });
  }, []);
  useEffect(() => {
    if (goTo) navigate(goTo, { replace: true });
  }, [goTo]);
  if (!row || !data) return null;
  const dirty = data !== row.draft;

  const change = (next: Project) => {
    // The address follows the title until someone edits it.
    if (isNew && next.title !== data.title && data.slug === slugify(data.title)) next = { ...next, slug: slugify(next.title) };
    setData(next);
  };
  const save = async (publish: boolean) => {
    setBusy(true);
    try {
      const saved = await api<Row>(isNew ? '/projects' : `/projects/${id}`, isNew ? 'POST' : 'PUT', { data, publish });
      take(saved);
      toast(publish ? 'Published' : 'Draft saved');
      if (isNew) setGoTo(`/admin/projects/${saved.id}`);
      return saved;
    } catch (err) {
      const e = err as ApiError;
      setErrors(e.fields ?? {});
      toast(e.message, 'bad');
      const first = Object.keys(e.fields ?? {})[0];
      if (first) requestAnimationFrame(() => document.querySelector(`[data-path="${first}"]`)?.scrollIntoView({ block: 'center' }));
    } finally {
      setBusy(false);
    }
  };
  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };
  const preview = async () => {
    const win = window.open('about:blank', '_blank');
    const saved = dirty ? await save(false) : row;
    if (saved) win!.location.href = `/work/${saved.draft.slug}?preview=1`;
    else win?.close();
  };

  return (
    <>
      <LeaveGuard dirty={dirty && !goTo} />
      <div className="top">
        <div><p><Link to="/admin/projects" className="back">All projects</Link></p><h1>{data.title || 'New project'}</h1><p className="sub"><Status live={row.live} changed={row.changed || dirty} /></p></div>
        <div className="row">
          <button className="b" onClick={preview} disabled={busy || isNew && !dirty}>Preview</button>
          <button className="b" onClick={() => save(false)} disabled={busy || !dirty}>Save draft</button>
          <button className="b b-main" onClick={() => save(true)} disabled={busy || (!dirty && row.live && !row.changed)}>Publish</button>
        </div>
      </div>
      {PROJECT_FORM.map((s) => <section className="panel" key={s.title}><h2>{s.title}</h2><Fields fields={s.fields} value={data} onChange={change} errors={errors} /></section>)}
      {!isNew && (
        <section className="panel">
          <h2>Take it down</h2>
          <div className="row">
            {row.live && <button className="b" onClick={() => act(async () => { const r = await api<Row>(`/projects/${id}/unpublish`, 'POST'); setRow({ ...r, draft: row.draft }); toast('Unpublished. It’s still here as a draft.'); })}>Unpublish</button>}
            <Confirm className="b" ask="Delete this project for good" onConfirm={() => act(async () => { await api(`/projects/${id}`, 'DELETE'); setData(row.draft); toast('Project deleted'); setGoTo('/admin/projects'); })}>Delete project</Confirm>
          </div>
        </section>
      )}
    </>
  );
}
