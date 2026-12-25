import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useData } from '../lib/data.tsx';
import { reducedMotion } from '../lib/env.ts';
import { gsap } from '../lib/motion.ts';
import { lockScroll } from '../lib/scroll.ts';
import { TLink } from '../lib/transition.tsx';
import { Magnetic, Plus, Roll, SocialLink } from './bits.tsx';

export function Nav() {
  const { site } = useData();
  const [open, setOpen] = useState(false);
  const [away, setAway] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  const shown = (id: string) => site.sections.some((s) => s.id === id && s.visible);
  const links = [
    { to: '/', text: 'Home' },
    ...(shown('about') ? [{ to: '/#about', text: 'About' }] : []),
    { to: '/work', text: 'Work' },
    ...(shown('contact') ? [{ to: '/#contact', text: 'Contact' }] : []),
  ];

  // Steps aside while reading down, returns on the way up.
  useEffect(() => {
    let y = window.scrollY;
    const onScroll = () => {
      const now = window.scrollY;
      if (Math.abs(now - y) < 6) return;
      setAway(now > y && now > 240);
      y = now;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    lockScroll(true);
    const el = menu.current!;
    const items = el.querySelectorAll<HTMLElement>('a');
    items[0]?.focus({ preventScroll: true });
    const tween = reducedMotion() ? null : gsap.fromTo(el.querySelectorAll('.menu-link span'), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
      if (e.key === 'Tab') {
        const stops = [toggle.current!, ...items];
        const i = stops.indexOf(document.activeElement as HTMLElement);
        const next = (i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
        e.preventDefault();
        stops[next].focus();
      }
    };
    const wide = matchMedia('(min-width: 760px)');
    const close = () => setOpen(false);
    wide.addEventListener('change', close);
    window.addEventListener('keydown', key);
    return () => {
      lockScroll(false);
      tween?.kill();
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <header className={`nav-wrap${away && !open ? ' away' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <div className="nav">
        <TLink to="/" className="logo" aria-label={`${site.profile.logo}, home`} onClick={close}>
          {site.profile.logo}
          {site.hero.symbol && <Mark text={site.hero.symbol} />}
        </TLink>
        <nav className="nav-links" aria-label="Main">
          {links.map((l) => (
            <TLink key={l.to} to={l.to} label={l.text} aria-current={l.to === pathname ? 'page' : undefined}><Roll>{l.text}</Roll></TLink>
          ))}
        </nav>
        {shown('contact') && (
          <Magnetic pull={0.18} className="nav-cta">
            <TLink to="/#contact" label="Contact" className="btn"><Roll>Contact now</Roll><Plus /></TLink>
          </Magnetic>
        )}
        <button ref={toggle} className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      <div id="menu" className="menu" ref={menu} hidden={!open}>
        <nav aria-label="Menu">
          {links.map((l) => (
            <TLink key={l.to} to={l.to} label={l.text} className="menu-link" onClick={() => { close(); lockScroll(false); }}><span>{l.text}</span></TLink>
          ))}
        </nav>
        <div className="menu-foot">
          <a href={`mailto:${site.profile.email}`}>{site.profile.email}</a>
          <div>{site.socials.map((s) => <SocialLink key={s.url} {...s} />)}</div>
        </div>
      </div>
    </header>
  );
}

/** The orange ring from the wordmark, small enough for the logo or as big as the headline. */
export const Mark = ({ text, className = '' }: { text: string; className?: string }) => (
  <span className={`mark ${className}`} aria-hidden="true"><b>{text}</b></span>
);
