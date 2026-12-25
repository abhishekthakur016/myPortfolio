export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(message: string, status = 0, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** Any 401 sends the person back to the login screen without losing the page they were on. */
let onSignedOut = () => {};
export const setSignedOut = (fn: () => void) => void (onSignedOut = fn);

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers: { 'X-Requested-With': 'portfolio', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Can’t reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/login') onSignedOut();
    throw new ApiError(data.error || 'The server didn’t accept that. Try again.', res.status, data.fields);
  }
  return data;
}

export type MediaRow = { _id: string; url: string; thumb?: string; type: 'image' | 'video' | 'pdf'; name: string; size: number; width?: number; height?: number; createdAt: string };

export function upload(file: File, kind: 'media' | 'pdf', progress: (percent: number) => void) {
  return new Promise<MediaRow>((done, fail) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin/media?kind=${kind}`);
    xhr.setRequestHeader('X-Requested-With', 'portfolio');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => progress(e.lengthComputable ? Math.round((e.loaded / e.total) * 100) : 0);
    xhr.onload = () => {
      if (xhr.status === 201) return done(xhr.response);
      if (xhr.status === 401) onSignedOut();
      fail(new ApiError(xhr.response?.error || 'The upload failed. Your host may limit file size.', xhr.status));
    };
    xhr.onerror = () => fail(new ApiError('The upload was interrupted. Try again.'));
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export const when = (d: string | Date) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const bytes = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
