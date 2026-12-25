import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api, setSignedOut, when } from './api.ts';
import { ContentPage } from './Content.tsx';
import { InboxPage } from './Inbox.tsx';
import { MediaPage } from './MediaPage.tsx';
import { ProjectEditor, ProjectsPage } from './Projects.tsx';
import { Status, Toasts, useToast } from './ui.tsx';
import './admin.css';

export default function Admin() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    document.title = 'Admin';
    api('/me').then((d) => setEmail(d.email), () => setEmail(null));
    setSignedOut(() => setExpired(true));
  }, []);

  if (email === undefined) return null;
  if (!email) return <Login onDone={setEmail} />;
  return (
    <Toasts>
      <Shell email={email} onLogout={() => api('/logout', 'POST').finally(() => setEmail(null))} />
      {/* Logging in again over the page keeps unsaved work intact. */}
      {expired && <div className="relogin"><Login again onDone={() => setExpired(false)} /></div>}
    </Toasts>
  );
}

function Login({ onDone, again }: { onDone: (email: string) => void; again?: boolean }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      onDone((await api('/login', 'POST', { email: f.get('email'), password: f.get('password') })).email);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <main className="login adm">
      <form onSubmit={submit}>
        <h1>{again ? 'Log in again' : 'Log in'}</h1>
        {again && <p>Your session ended. Your unsaved work is still open behind this.</p>}
        <div className="f"><label htmlFor="l-email">Email</label><input id="l-email" name="email" type="email" autoComplete="username" required autoFocus /></div>
        <div className="f"><label htmlFor="l-pass">Password</label><input id="l-pass" name="password" type="password" autoComplete="current-password" required /></div>
        <p className="hint bad" role="alert">{error}</p>
        <button className="b b-main" disabled={busy}>{busy ? 'Checking' : 'Log in'}</button>
      </form>
    </main>
  );
}

function Shell({ email, onLogout }: { email: string; onLogout: () => void }) {
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();
  const refresh = useCallback(() => void api('/overview').then((o) => setUnread(o.unread), () => {}), []);
  useEffect(() => {
    refresh();
    window.scrollTo(0, 0);
  }, [pathname, refresh]);
  const links = [['/admin', 'Overview'], ['/admin/content', 'Content'], ['/admin/projects', 'Projects'], ['/admin/inbox', 'Inbox'], ['/admin/media', 'Media'], ['/admin/account', 'Account']];
  return (
    <div className="adm shell">
      <aside>
        <Link to="/admin" className="adm-logo">Admin</Link>
        <nav aria-label="Admin">
          {links.map(([to, text]) => (
            <NavLink key={to} to={to} end={to === '/admin'}>{text}{to === '/admin/inbox' && unread > 0 && <b aria-label={`${unread} unread`}>{unread}</b>}</NavLink>
          ))}
        </nav>
        <div className="aside-foot"><a href="/" target="_blank" rel="noreferrer">Open the site</a><button onClick={onLogout}>Log out</button></div>
      </aside>
      <main>
        <Routes>
          <Route index element={<Overview />} />
          <Route path="content/:tab?" element={<ContentPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectEditor key={pathname} />} />
          <Route path="inbox" element={<InboxPage onChange={refresh} />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="account" element={<Account email={email} />} />
          <Route path="*" element={<><h1>Not here</h1><p>This admin page doesn’t exist. <Link to="/admin">Go to the overview</Link></p></>} />
        </Routes>
      </main>
    </div>
  );
}

function Overview() {
  const [o, setO] = useState<any>(null);
  const toast = useToast();
  useEffect(() => void api('/overview').then(setO, (e) => toast(e.message, 'bad')), []);
  if (!o) return null;
  const drafts = o.projects.filter((p: any) => p.changed);
  return (
    <>
      <h1>Overview</h1>
      {!o.mailReady && <p className="notice">Email isn’t set up yet. Messages are saved in your inbox, but you won’t be notified and can’t reply from here. Add the SMTP settings to <code>.env</code> and restart the server.</p>}
      <section className="panel">
        <h2>Site content</h2>
        <div className="line"><span><Status live changed={o.siteChanged} /> Last published {when(o.publishedAt)}</span><Link className="b" to="/admin/content">Edit content</Link></div>
      </section>
      <section className="panel">
        <h2>Projects</h2>
        <div className="line"><span>{o.projects.filter((p: any) => p.live).length} published{drafts.length > 0 && `, ${drafts.length} with unpublished changes`}</span><Link className="b" to="/admin/projects/new">Add a project</Link></div>
        {drafts.length > 0 && <ul className="mini">{drafts.map((p: any) => <li key={p.id}><Link to={`/admin/projects/${p.id}`}>{p.draft.title}</Link><Status {...p} /></li>)}</ul>}
      </section>
      <section className="panel">
        <h2>Latest messages</h2>
        {o.latest.length ? <ul className="mini">{o.latest.map((m: any) => <li key={m._id}><Link to={`/admin/inbox?m=${m._id}`} className={m.read ? '' : 'unread'}>{m.name}: {m.subject}</Link><span>{when(m.createdAt)}</span></li>)}</ul> : <p>No messages yet. They arrive here from the contact form.</p>}
      </section>
    </>
  );
}

function Account({ email }: { email: string }) {
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get('next') !== f.get('repeat')) return setErrors({ repeat: 'The two new passwords don’t match' });
    try {
      await api('/password', 'POST', { current: f.get('current'), next: f.get('next') });
      form.reset();
      setErrors({});
      toast('Password changed. Other devices are logged out.');
    } catch (err: any) {
      setErrors(err.fields ?? {});
      if (!Object.keys(err.fields ?? {}).length) toast(err.message, 'bad');
    }
  };
  const input = (name: string, label: string, auto: string) => (
    <div className="f"><label htmlFor={name}>{label}</label><input id={name} name={name} type="password" autoComplete={auto} required /><p className="hint bad">{errors[name]}</p></div>
  );
  return (
    <>
      <h1>Account</h1>
      <p className="sub">Logged in as {email}</p>
      <form className="panel narrow" onSubmit={submit}>
        <h2>Change password</h2>
        {input('current', 'Current password', 'current-password')}
        {input('next', 'New password, 12 characters or more', 'new-password')}
        {input('repeat', 'New password again', 'new-password')}
        <button className="b b-main">Change password</button>
      </form>
    </>
  );
}
