import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import type { Media } from '../../../shared/schema.ts';
import { api, bytes, upload, type MediaRow } from './api.ts';
import { useToast } from './ui.tsx';

/** Forms are described as data. One renderer draws every form in the admin. */
export type Field = {
  key: string;
  label: string;
  type?: 'text' | 'area' | 'number' | 'toggle' | 'select' | 'media' | 'pdf' | 'lines' | 'list' | 'group' | 'color';
  hint?: string;
  rows?: number;
  half?: boolean;
  options?: { value: string; label: string }[];
  fields?: Field[];
  /** list: which key names each row, the word for one row, and an empty row */
  title?: string;
  noun?: string;
  blank?: Record<string, unknown>;
  max?: number;
};
type Errors = Record<string, string>;
type Obj = Record<string, any>;

export function Fields({ fields, value, onChange, errors, path = '' }: { fields: Field[]; value: Obj; onChange: (v: any) => void; errors: Errors; path?: string }) {
  return (
    <div className="fields">
      {fields.map((f) => (
        <One key={f.key} f={f} value={value[f.key]} onChange={(v) => onChange({ ...value, [f.key]: v })} errors={errors} path={path ? `${path}.${f.key}` : f.key} />
      ))}
    </div>
  );
}

function One({ f, value, onChange, errors, path }: { f: Field; value: any; onChange: (v: any) => void; errors: Errors; path: string }) {
  const id = useId();
  const error = errors[path];
  const common = { id, 'aria-invalid': Boolean(error), 'aria-describedby': `${id}-h` };
  const note = (
    <p className={error ? 'hint bad' : 'hint'} id={`${id}-h`}>{error || f.hint}</p>
  );
  const box = (control: React.ReactNode) => (
    <div className={f.half ? 'f half' : 'f'} data-path={path}>
      <label htmlFor={id}>{f.label}</label>
      {control}
      {note}
    </div>
  );
  switch (f.type) {
    case 'area':
      return box(<textarea {...common} rows={f.rows ?? 3} value={value} onChange={(e) => onChange(e.target.value)} />);
    case 'number':
      return box(<input {...common} type="number" min={0} value={value} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />);
    case 'color':
      return box(
        <div className="color">
          <input type="color" aria-label={`${f.label} picker`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} />
          <input {...common} value={value} onChange={(e) => onChange(e.target.value)} />
        </div>,
      );
    case 'select':
      return box(<select {...common} value={value} onChange={(e) => onChange(e.target.value)}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>);
    case 'lines':
      return box(<Lines id={id} value={value} onChange={onChange} rows={f.rows} />);
    case 'toggle':
      return (
        <div className={f.half ? 'f half' : 'f'}>
          <label className="toggle"><input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} /><span>{f.label}</span></label>
          {note}
        </div>
      );
    case 'media':
      return <div className="f" data-path={path}><span className="f-label">{f.label}</span><MediaField value={value} onChange={onChange} /><p className="hint">{f.hint}</p></div>;
    case 'pdf':
      return <div className="f" data-path={path}><span className="f-label">{f.label}</span><PdfField value={value} onChange={onChange} /><p className="hint">{f.hint}</p></div>;
    case 'group':
      return (
        <fieldset className="f group"><legend>{f.label}</legend><Fields fields={f.fields!} value={value} onChange={onChange} errors={errors} path={path} /></fieldset>
      );
    case 'list':
      return <List f={f} value={value} onChange={onChange} errors={errors} path={path} />;
    default:
      return box(<input {...common} value={value} onChange={(e) => onChange(e.target.value)} />);
  }
}

/** One entry per line. Keeps the raw text while typing, so a new empty line isn't swallowed. */
function Lines({ id, value, onChange, rows = 4 }: { id: string; value: string[]; onChange: (v: string[]) => void; rows?: number }) {
  const [raw, setRaw] = useState(value.join('\n'));
  const clean = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
  useEffect(() => {
    setRaw((r) => (clean(r).join('\n') === value.join('\n') ? r : value.join('\n')));
  }, [value]);
  return <textarea id={id} rows={rows} value={raw} onChange={(e) => { setRaw(e.target.value); onChange(clean(e.target.value)); }} />;
}

export const move = <T,>(list: T[], from: number, to: number) => {
  const out = [...list];
  out.splice(to, 0, out.splice(from, 1)[0]);
  return out;
};

export const Movers = ({ i, n, onMove, name }: { i: number; n: number; onMove: (to: number) => void; name: string }) => (
  <span className="movers">
    <button type="button" disabled={i === 0} onClick={() => onMove(i - 1)} aria-label={`Move ${name} up`}><svg viewBox="0 0 12 12"><path d="M2 8l4-4 4 4" /></svg></button>
    <button type="button" disabled={i === n - 1} onClick={() => onMove(i + 1)} aria-label={`Move ${name} down`}><svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" /></svg></button>
  </span>
);

function List({ f, value, onChange, errors, path }: { f: Field; value: Obj[]; onChange: (v: Obj[]) => void; errors: Errors; path: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const noun = f.noun ?? 'item';
  const bad = (i: number) => Object.keys(errors).some((k) => k.startsWith(`${path}.${i}.`));
  return (
    <div className="f list" data-path={path}>
      <span className="f-label">{f.label}</span>
      {f.hint && <p className="hint">{f.hint}</p>}
      {errors[path] && <p className="hint bad">{errors[path]}</p>}
      <ol>
        {value.map((row, i) => {
          const isOpen = open === i || bad(i);
          const name = String(row[f.title!] || '') || `New ${noun}`;
          return (
            <li key={i} className={bad(i) ? 'bad' : ''}>
              <div className="list-row">
                <button type="button" className="list-name" aria-expanded={isOpen} onClick={() => setOpen(open === i ? null : i)}>{row.media?.type === 'image' && f.title === 'caption' && <img src={row.media.thumb || row.media.url} alt="" />}{name}</button>
                <Movers i={i} n={value.length} name={name} onMove={(to) => { onChange(move(value, i, to)); setOpen(null); }} />
                <button type="button" className="x" aria-label={`Remove ${name}`} onClick={() => { onChange(value.filter((_, j) => j !== i)); setOpen(null); }}>Remove</button>
              </div>
              {isOpen && <Fields fields={f.fields!} value={row} errors={errors} path={`${path}.${i}`} onChange={(v) => onChange(value.map((r, j) => (j === i ? v : r)))} />}
            </li>
          );
        })}
      </ol>
      {value.length < (f.max ?? 99) && (
        <button type="button" className="b" onClick={() => { onChange([...value, structuredClone(f.blank!)]); setOpen(value.length); }}>Add {noun}</button>
      )}
    </div>
  );
}

const toMedia = (m: MediaRow, alt = ''): Media => ({ url: m.url, thumb: m.thumb, type: m.type as 'image' | 'video', width: m.width, height: m.height, alt });

function useUpload(kind: 'media' | 'pdf', onDone: (m: MediaRow) => void) {
  const [percent, setPercent] = useState<number | null>(null);
  const toast = useToast();
  const send = async (file?: File | null) => {
    if (!file) return;
    setPercent(0);
    try {
      onDone(await upload(file, kind, setPercent));
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setPercent(null);
  };
  return { percent, send };
}

const Preview = ({ m }: { m: Media }) =>
  m.type === 'video' ? <video src={m.url} muted playsInline preload="metadata" /> : <img src={m.thumb || m.url} alt="" />;

function MediaField({ value, onChange }: { value: Media | null; onChange: (m: Media | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [library, setLibrary] = useState(false);
  const [over, setOver] = useState(false);
  const altId = useId();
  const { percent, send } = useUpload('media', (m) => onChange(toMedia(m, value && !value.url.startsWith('/placeholders/') ? value.alt : '')));
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    send(e.dataTransfer.files[0]);
  };
  return (
    <div className={over ? 'media over' : 'media'} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <div className="media-view">{value ? <Preview m={value} /> : <span>Drop a file here</span>}{percent !== null && <progress max={100} value={percent}>{percent}%</progress>}</div>
      <div className="media-side">
        <div className="row">
          <button type="button" className="b" disabled={percent !== null} onClick={() => input.current!.click()}>{percent !== null ? `Uploading ${percent}%` : value ? 'Replace' : 'Upload'}</button>
          <button type="button" className="b" onClick={() => setLibrary(true)}>Choose from media</button>
          {value && <button type="button" className="x" onClick={() => onChange(null)}>Remove</button>}
        </div>
        {value && (
          <div className="f"><label htmlFor={altId}>Describe it for people who can’t see it</label><input id={altId} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} /></div>
        )}
        <input ref={input} type="file" hidden accept="image/*,video/mp4,video/webm" onChange={(e) => { send(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {library && <Library onClose={() => setLibrary(false)} onPick={(m) => { onChange(toMedia(m)); setLibrary(false); }} />}
    </div>
  );
}

function Library({ onPick, onClose }: { onPick: (m: MediaRow) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<MediaRow[] | null>(null);
  const toast = useToast();
  useEffect(() => {
    box.current!.showModal();
    api<MediaRow[]>('/media').then((r) => setRows(r.filter((m) => m.type !== 'pdf')), (e) => { toast(e.message, 'bad'); onClose(); });
  }, []);
  return (
    <dialog ref={box} className="dialog" onClose={onClose}>
      <div className="dialog-top"><h2>Choose from media</h2><button type="button" className="b" onClick={() => box.current!.close()}>Close</button></div>
      {rows?.length === 0 && <p>Nothing uploaded yet. Close this and use Upload instead.</p>}
      <ul className="tiles">
        {rows?.map((m) => <li key={m._id}><button type="button" onClick={() => onPick(m)}><Preview m={toMedia(m)!} /><span>{m.name}</span></button></li>)}
      </ul>
    </dialog>
  );
}

type Resume = { url: string; filename: string; updatedAt: string } | null;
function PdfField({ value, onChange }: { value: Resume; onChange: (v: Resume) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState(0);
  const { percent, send } = useUpload('pdf', (m) => {
    setSize(m.size);
    onChange({ url: m.url, filename: m.name, updatedAt: new Date().toISOString() });
  });
  return (
    <div className="pdf">
      {value ? (
        <p><a href={value.url} target="_blank" rel="noreferrer">{value.filename}</a>{size > 0 && <span> {bytes(size)}</span>}</p>
      ) : (
        <p>No résumé yet. The download button stays hidden until you publish one.</p>
      )}
      <div className="row">
        <button type="button" className="b" disabled={percent !== null} onClick={() => input.current!.click()}>{percent !== null ? `Uploading ${percent}%` : value ? 'Replace PDF' : 'Upload PDF'}</button>
        {value && <button type="button" className="x" onClick={() => onChange(null)}>Remove</button>}
      </div>
      <input ref={input} type="file" hidden accept="application/pdf" onChange={(e) => { send(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
