import { useRef, useState, type FormEvent } from 'react';
import { contactSchema, fieldErrors, type Site } from '../../../shared/schema.ts';
import { Label, Magnetic, Plus, Roll } from '../components/bits.tsx';
import { DEMO } from '../lib/env.ts';
import { useMotion } from '../lib/motion.ts';

const getToken = () => fetch('/api/contact/token').then((r) => r.json()).then((d) => d.token as string);

export function Contact({ site }: { site: Site }) {
  const ref = useRef<HTMLElement>(null);
  const token = useRef<Promise<string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [note, setNote] = useState('');
  useMotion(ref);
  const { label, heading, body, budgets, success } = site.contact;

  const begin = () => {
    if (!DEMO) token.current ??= getToken().catch(() => { token.current = null; return ''; });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const checked = contactSchema.safeParse(values);
    const show = (fields: Record<string, string>) => {
      setErrors(fields);
      const first = Object.keys(fields)[0];
      if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    };
    setNote('');
    if (!checked.success) return show(fieldErrors(checked.error));
    setErrors({});
    if (DEMO) return setNote('This is a preview, so nothing was sent. On the live site this message goes to the inbox.');
    setState('sending');
    try {
      begin();
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'portfolio' },
        body: JSON.stringify({ ...values, token: await token.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        form.reset();
        setNote(data.message || success);
        setState('sent');
        token.current = null;
        return;
      }
      if (data.code === 'token') {
        token.current = null;
        begin();
      }
      setNote(data.error || 'The message wasn’t sent. Try again in a minute.');
      if (data.fields) show(data.fields);
    } catch {
      setNote('You seem to be offline. Your message is still here, so send it again when you’re connected.');
    }
    setState('idle');
  };

  const field = (name: string, text: string, extra: Record<string, unknown> = {}) => (
    <Field name={name} text={text} error={errors[name]} clear={() => setErrors(({ [name]: _, ...rest }) => rest)} {...extra} />
  );

  return (
    <section className="contact wrap block" id="contact" ref={ref}>
      <Label>{label}</Label>
      <h2 className="h-huge" data-chars>{heading}</h2>
      <div className="split">
        <div className="contact-side">
          <p className="lede">{body}</p>
          <a href={`mailto:${site.profile.email}`}>{site.profile.email}</a>
          {site.profile.phone && <a href={`tel:${site.profile.phone.replace(/\s/g, '')}`}>{site.profile.phone}</a>}
        </div>
        <form className="form" noValidate onSubmit={submit} onFocus={begin}>
          {field('name', 'Full name', { autoComplete: 'name' })}
          {field('email', 'Email address', { type: 'email', autoComplete: 'email' })}
          {field('phone', 'Phone number (optional)', { type: 'tel', autoComplete: 'tel' })}
          <div className="field">
            <label htmlFor="f-budget">Project budget</label>
            <select id="f-budget" name="budget" defaultValue={budgets[0]}>{budgets.map((b) => <option key={b}>{b}</option>)}</select>
          </div>
          {field('subject', 'Subject', { wide: true })}
          {field('message', 'Message', { wide: true, area: true })}
          <div className="trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <div className="form-end">
            <Magnetic pull={0.2}>
              <button className="btn btn-big" disabled={state === 'sending'}>
                <Roll>{state === 'sending' ? 'Sending' : 'Send message'}</Roll><Plus />
              </button>
            </Magnetic>
            <p role="status" className={state === 'sent' ? 'ok' : ''}>{note}</p>
          </div>
        </form>
      </div>
    </section>
  );
}

function Field({ name, text, error, clear, wide, area, ...input }: { name: string; text: string; error?: string; clear: () => void; wide?: boolean; area?: boolean; type?: string; autoComplete?: string }) {
  const id = `f-${name}`;
  const shared = { id, name, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-e` : undefined, onInput: error ? clear : undefined };
  return (
    <div className={wide ? 'field wide' : 'field'}>
      <label htmlFor={id}>{text}</label>
      {area ? <textarea rows={4} {...shared} /> : <input {...input} {...shared} />}
      {error && <p className="field-error" id={`${id}-e`}>{error}</p>}
    </div>
  );
}
