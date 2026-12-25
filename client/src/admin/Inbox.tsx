import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, when } from './api.ts';
import { Confirm, LeaveGuard, useToast } from './ui.tsx';

type Message = { _id: string; name: string; email: string; phone?: string; subject: string; budget?: string; message: string; read: boolean; archived: boolean; replies: { body: string; sentAt: string }[]; createdAt: string };

export function InboxPage({ onChange }: { onChange: () => void }) {
  const [params, setParams] = useSearchParams();
  const archived = params.get('archived') === '1';
  const openId = params.get('m');
  const [list, setList] = useState<Message[] | null>(null);
  const [mailReady, setMailReady] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const toast = useToast();

  useEffect(() => {
    setList(null);
    api(`/messages${archived ? '?archived=1' : ''}`).then((d) => { setList(d.items); setMailReady(d.mailReady); }, (e) => toast(e.message, 'bad'));
  }, [archived]);

  const m = list?.find((x) => x._id === openId);
  const swap = (next: Message) => setList((l) => l && l.map((x) => (x._id === next._id ? next : x)));

  useEffect(() => {
    if (m && !m.read) api<Message>(`/messages/${m._id}`, 'PATCH', { read: true }).then((n) => { swap(n); onChange(); }, () => {});
    // Only when a different message opens, so "Mark as unread" can stick.
  }, [m?._id]);

  const open = (id?: string) => {
    setReply('');
    setParams({ ...(archived && { archived: '1' }), ...(id && { m: id }) });
  };
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done);
      onChange();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };
  const drop = (id: string) => { setList((l) => l!.filter((x) => x._id !== id)); open(); };
  const send = async () => {
    setSending(true);
    await run(async () => { swap(await api(`/messages/${m!._id}/reply`, 'POST', { body: reply })); setReply(''); }, 'Reply sent');
    setSending(false);
  };

  return (
    <>
      <LeaveGuard dirty={reply.trim().length > 0} />
      <div className="top">
        <h1>Inbox</h1>
        <div className="row seg">
          <button className="b" aria-pressed={!archived} onClick={() => setParams({})}>Inbox</button>
          <button className="b" aria-pressed={archived} onClick={() => setParams({ archived: '1' })}>Archived</button>
        </div>
      </div>
      {list?.length === 0 && <p className="panel">{archived ? 'Nothing archived.' : 'No messages yet. They arrive here from the contact form.'}</p>}
      {list && list.length > 0 && (
        <div className={m ? 'inbox reading' : 'inbox'}>
          <ul>
            {list.map((x) => (
              <li key={x._id}>
                <button className={x.read ? '' : 'unread'} aria-current={x._id === openId} onClick={() => open(x._id)}>
                  <span><b>{x.name}</b><time>{when(x.createdAt)}</time></span>
                  <span>{x.subject}{x.replies.length > 0 && <i>Replied</i>}</span>
                </button>
              </li>
            ))}
          </ul>
          <article className="panel">
            {!m ? <p className="hint">Choose a message to read it.</p> : (
              <>
                <button className="back only-small" onClick={() => open()}>All messages</button>
                <h2>{m.subject}</h2>
                <dl>
                  <div><dt>From</dt><dd>{m.name}</dd></div>
                  <div><dt>Email</dt><dd><a href={`mailto:${m.email}`}>{m.email}</a></dd></div>
                  {m.phone && <div><dt>Phone</dt><dd><a href={`tel:${m.phone.replace(/[^+\d]/g, '')}`}>{m.phone}</a></dd></div>}
                  {m.budget && <div><dt>Budget</dt><dd>{m.budget}</dd></div>}
                  <div><dt>Received</dt><dd>{when(m.createdAt)}</dd></div>
                </dl>
                <p className="body">{m.message}</p>
                {m.replies.map((r, i) => <div className="sent" key={i}><p className="hint">You replied on {when(r.sentAt)}</p><p className="body">{r.body}</p></div>)}
                <div className="f">
                  <label htmlFor="reply">Reply to {m.name}</label>
                  <textarea id="reply" rows={6} value={reply} onChange={(e) => setReply(e.target.value)} disabled={!mailReady} />
                  {!mailReady && <p className="hint">Replies need the SMTP settings on the server. For now, <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>reply from your mail app</a>.</p>}
                </div>
                <div className="row">
                  <button className="b b-main" disabled={!mailReady || !reply.trim() || sending} onClick={send}>{sending ? 'Sending' : 'Send reply'}</button>
                  <button className="b" onClick={() => run(async () => swap(await api(`/messages/${m._id}`, 'PATCH', { read: !m.read })), m.read ? 'Marked as unread' : 'Marked as read')}>{m.read ? 'Mark as unread' : 'Mark as read'}</button>
                  <button className="b" onClick={() => run(async () => { await api(`/messages/${m._id}`, 'PATCH', { archived: !archived }); drop(m._id); }, archived ? 'Moved to the inbox' : 'Archived')}>{archived ? 'Move to inbox' : 'Archive'}</button>
                  <Confirm ask="Delete for good" onConfirm={() => run(async () => { await api(`/messages/${m._id}`, 'DELETE'); drop(m._id); }, 'Message deleted')}>Delete</Confirm>
                </div>
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
