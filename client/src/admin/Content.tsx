import { useEffect, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import type { Site } from '../../../shared/schema.ts';
import { api, when, type ApiError } from './api.ts';
import { Fields, move, Movers } from './Fields.tsx';
import { TABS } from './forms.ts';
import { Confirm, LeaveGuard, Status, useToast } from './ui.tsx';

type State = { draft: Site; changed: boolean; publishedAt: string; notifyEmail: string; mailReady: boolean };
const SECTION_NAMES: Record<string, string> = { about: 'About', skills: 'Skills', work: 'Work', services: 'Services', experience: 'Experience', play: 'Play', contact: 'Contact' };

const tabOf = (path: string) => {
  const root = path.split('.')[0];
  return TABS.find((t) => t.parts.some((p) => p.key === root || (p.key === '' && p.fields.some((f) => f.key === root)))) ?? TABS.at(-1)!;
};

export function ContentPage() {
  const { tab = 'profile' } = useParams();
  const [state, setState] = useState<State | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const take = (s: State) => {
    setState(s);
    setSite(s.draft);
    setErrors({});
  };
  useEffect(() => void api<State>('/site').then(take, (e) => toast(e.message, 'bad')), []);
  if (!state || !site) return null;

  const dirty = site !== state.draft;
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  const save = async (publish: boolean) => {
    setBusy(true);
    try {
      take(await api<State>('/site', 'PUT', { data: site, publish }));
      toast(publish ? 'Published' : 'Draft saved');
      return true;
    } catch (err) {
      const e = err as ApiError;
      setErrors(e.fields ?? {});
      const first = Object.keys(e.fields ?? {})[0];
      toast(first ? `Check the highlighted fields in ${tabOf(first).title}.` : e.message, 'bad');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const preview = async () => {
    const tabWindow = window.open('about:blank', '_blank');
    if (!dirty || (await save(false))) tabWindow!.location.href = '/?preview=1';
    else tabWindow?.close();
  };
  const discard = async () => {
    try {
      take(await api<State>('/site/discard', 'POST'));
      toast('Draft discarded. The form now matches the live site.');
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };

  return (
    <>
      <LeaveGuard dirty={dirty} within="/admin/content" />
      <div className="top">
        <div><h1>Content</h1><p className="sub"><Status live changed={state.changed || dirty} /> Last published {when(state.publishedAt)}</p></div>
        <div className="row">
          {(state.changed || dirty) && <Confirm ask="Discard all draft changes" onConfirm={discard}>Discard draft</Confirm>}
          <button className="b" onClick={preview} disabled={busy}>Preview</button>
          <button className="b" onClick={() => save(false)} disabled={busy || !dirty}>Save draft</button>
          <button className="b b-main" onClick={() => save(true)} disabled={busy || (!dirty && !state.changed)}>Publish</button>
        </div>
      </div>
      <div className="editor">
        <nav aria-label="Content" className="tabs">
          {TABS.map((t) => <NavLink key={t.id} to={`/admin/content/${t.id}`} className={t.id === current.id ? 'active' : Object.keys(errors).some((k) => tabOf(k) === t) ? 'has-error' : ''}>{t.title}</NavLink>)}
        </nav>
        <div key={current.id}>
          <h2 className="tab-title">{current.title}</h2>
          <p className="sub">{current.about}</p>
          {current.id === 'layout' && <Sections value={site.sections} onChange={(sections) => setSite({ ...site, sections })} />}
          {current.parts.map((p) => (
            <section className="panel" key={p.key}>
              {p.title && <h3>{p.title}</h3>}
              {p.key ? (
                <Fields fields={p.fields} errors={errors} path={p.key} value={(site as any)[p.key]} onChange={(v) => setSite({ ...site, [p.key]: v })} />
              ) : (
                <Fields fields={p.fields} errors={errors} value={site} onChange={setSite} />
              )}
            </section>
          ))}
          {current.id === 'contact' && <Notify start={state.notifyEmail} ready={state.mailReady} />}
        </div>
      </div>
    </>
  );
}

function Sections({ value, onChange }: { value: Site['sections']; onChange: (v: Site['sections']) => void }) {
  return (
    <section className="panel">
      <h3>Home page sections</h3>
      <p className="hint">The hero always comes first.</p>
      <ol className="sections">
        {value.map((s, i) => (
          <li key={s.id}>
            <label className="toggle"><input type="checkbox" role="switch" checked={s.visible} onChange={(e) => onChange(value.map((x) => (x.id === s.id ? { ...x, visible: e.target.checked } : x)))} /><span>{SECTION_NAMES[s.id]}</span></label>
            <Movers i={i} n={value.length} name={SECTION_NAMES[s.id]} onMove={(to) => onChange(move(value, i, to))} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Private setting: never part of the public content, and saved at once. */
function Notify({ start, ready }: { start: string; ready: boolean }) {
  const [email, setEmail] = useState(start);
  const toast = useToast();
  const save = () => api('/notify-email', 'PUT', { email }).then(() => toast('Notification address saved'), (e) => toast(e.message, 'bad'));
  return (
    <section className="panel">
      <h3>Notifications</h3>
      <div className="f half"><label htmlFor="notify">Send new messages to</label><input id="notify" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /><p className="hint">{ready ? 'Private. Saved straight away, not part of the draft.' : 'Private. Emails start once the SMTP settings are added on the server.'}</p></div>
      <button className="b" onClick={save} disabled={email === start}>Save address</button>
    </section>
  );
}
