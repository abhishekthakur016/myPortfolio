import { createContext, use, useCallback, useLayoutEffect, useRef, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { reducedMotion } from './env.ts';
import { gsap, ScrollTrigger } from './motion.ts';
import { lockScroll, scrollToTarget } from './scroll.ts';

type Go = (to: string, label?: string) => void;
const Transition = createContext<Go>(() => {});
export const useGo = () => use(Transition);

const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function land(hash: string) {
  const target = hash && document.getElementById(hash);
  scrollToTarget(target || 0, true);
  document.getElementById('main')?.focus({ preventScroll: true });
  ScrollTrigger.refresh();
}

/** A dark sheet covers the old page, carries the next page's name, and lifts off the new one. */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const busy = useRef(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const type = useNavigationType();

  const go = useCallback<Go>(
    async (to, label = '') => {
      const [path, hash = ''] = to.split('#');
      if ((path || '/') === pathname) {
        const target = hash && document.getElementById(hash);
        scrollToTarget(target || 0);
        return;
      }
      if (busy.current) return;
      if (reducedMotion()) {
        navigate(path || '/');
        await nextPaint();
        land(hash);
        return;
      }
      busy.current = true;
      lockScroll(true);
      name.current!.textContent = label;
      const el = sheet.current!;
      try {
        gsap.set(el, { display: 'grid', clipPath: 'inset(100% 0 0 0)' });
        await gsap
          .timeline()
          .to(el, { clipPath: 'inset(0% 0 0 0)', duration: 0.75, ease: 'expo.inOut' })
          .fromTo(name.current, { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: 'expo.out' }, 0.35);
        navigate(path || '/');
        await nextPaint();
        lockScroll(false);
        land(hash);
        await gsap
          .timeline()
          .to(name.current, { yPercent: -110, duration: 0.5, ease: 'expo.in' })
          .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 0.8, ease: 'expo.inOut' }, 0.2);
      } finally {
        gsap.set(el, { display: 'none' });
        lockScroll(false);
        busy.current = false;
      }
    },
    [navigate, pathname],
  );

  // Browser back and forward: the browser restores the position, so only the triggers need refreshing.
  useLayoutEffect(() => {
    if (type === 'POP') requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [pathname, type]);

  return (
    <Transition value={go}>
      {children}
      <div className="sheet" ref={sheet} aria-hidden="true">
        <div className="sheet-clip">
          <p ref={name} />
        </div>
      </div>
    </Transition>
  );
}

/** A real link, so it can be copied, opened in a new tab and followed without JavaScript events. */
export function TLink({ to, label, onClick, ...rest }: { to: string; label?: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const go = useGo();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to, label);
  };
  return <a href={to} onClick={click} {...rest} />;
}
