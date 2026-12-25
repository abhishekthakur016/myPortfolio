import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router-dom';

type Tone = 'ok' | 'bad';
const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});
export const useToast = () => use(ToastContext);

export function Toasts({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; tone: Tone; id: number } | null>(null);
  const show = useCallback((text: string, tone: Tone = 'ok') => setToast({ text, tone, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === 'bad' ? 8000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-zone" role="status">
        {toast && <p key={toast.id} className={`toast ${toast.tone}`}>{toast.text}<button onClick={() => setToast(null)} aria-label="Dismiss">×</button></p>}
      </div>
    </ToastContext>
  );
}

/** Asks in place: the first press arms it, the second does it. */
export function Confirm({ children, ask, onConfirm, className = 'b b-quiet' }: { children: ReactNode; ask: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!armed) return;
    ref.current?.focus();
    const t = setTimeout(() => setArmed(false), 6000);
    return () => clearTimeout(t);
  }, [armed]);
  return armed ? (
    <span className="confirm">
      <button type="button" ref={ref} className="b b-danger" onClick={() => { setArmed(false); onConfirm(); }}>{ask}</button>
      <button type="button" className="b b-quiet" onClick={() => setArmed(false)}>Cancel</button>
    </span>
  ) : (
    <button type="button" className={className} onClick={() => setArmed(true)}>{children}</button>
  );
}

/** Warns before unsaved changes are lost, on links inside the admin and when closing the tab. */
export function LeaveGuard({ dirty, within }: { dirty: boolean; within?: string }) {
  const blocker = useBlocker(({ nextLocation }) => dirty && !(within && nextLocation.pathname.startsWith(within)));
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);
  useEffect(() => {
    if (blocker.state === 'blocked') box.current?.showModal();
    else box.current?.close();
  }, [blocker.state]);
  return (
    <dialog ref={box} className="dialog small" onCancel={() => blocker.reset?.()}>
      <h2>Leave without saving?</h2>
      <p>Your latest changes on this page aren’t saved.</p>
      <div className="row">
        <button className="b b-main" onClick={() => blocker.reset?.()}>Stay here</button>
        <button className="b" onClick={() => blocker.proceed?.()}>Leave and lose changes</button>
      </div>
    </dialog>
  );
}

export const Status = ({ live, changed }: { live: boolean; changed: boolean }) => (
  <span className={`status ${!live ? 'off' : changed ? 'mid' : 'on'}`}>{!live ? 'Draft' : changed ? 'Unpublished changes' : 'Published'}</span>
);
