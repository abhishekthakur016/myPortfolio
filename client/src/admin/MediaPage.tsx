import { useEffect, useRef, useState } from 'react';
import { api, bytes, upload, type MediaRow } from './api.ts';
import { Confirm, useToast } from './ui.tsx';

export function MediaPage() {
  const [rows, setRows] = useState<MediaRow[] | null>(null);
  const [busy, setBusy] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  useEffect(() => void api<MediaRow[]>('/media').then(setRows, (e) => toast(e.message, 'bad')), []);

  const send = async (files: File[]) => {
    let done = 0;
    for (const [i, file] of files.entries()) {
      try {
        const row = await upload(file, file.type === 'application/pdf' ? 'pdf' : 'media', (p) => setBusy(`Uploading ${i + 1} of ${files.length}, ${p}%`));
        setRows((r) => [row, ...(r ?? [])]);
        done++;
      } catch (e) {
        toast(`${file.name}: ${(e as Error).message}`, 'bad');
      }
    }
    setBusy('');
    if (done && done === files.length) toast(done === 1 ? 'File uploaded' : `${done} files uploaded`);
  };
  const remove = async (m: MediaRow) => {
    try {
      await api(`/media/${m._id}`, 'DELETE');
      setRows((r) => r!.filter((x) => x._id !== m._id));
      toast('File deleted');
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };
  return (
    <>
      <div className="top">
        <div><h1>Media</h1><p className="sub">Images are resized and converted to WebP when you upload them.</p></div>
        <button className="b b-main" disabled={Boolean(busy)} onClick={() => input.current!.click()}>{busy || 'Upload files'}</button>
        <input ref={input} type="file" multiple hidden accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => { send([...e.target.files!]); e.target.value = ''; }} />
      </div>
      {rows?.length === 0 && <p className="panel">Nothing uploaded yet. Upload images here, or straight from any image field.</p>}
      <ul className="tiles big">
        {rows?.map((m) => (
          <li key={m._id}>
            {m.type === 'image' ? <img src={m.thumb || m.url} alt="" loading="lazy" /> : m.type === 'video' ? <video src={m.url} muted preload="metadata" controls /> : <a className="doc" href={m.url} target="_blank" rel="noreferrer">PDF</a>}
            <p title={m.name}>{m.name}</p>
            <div className="line"><span className="hint">{bytes(m.size)}</span><Confirm className="x" ask="Delete" onConfirm={() => remove(m)}>Delete</Confirm></div>
          </li>
        ))}
      </ul>
    </>
  );
}
