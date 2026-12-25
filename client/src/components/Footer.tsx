import { useRef } from 'react';
import { useData } from '../lib/data.tsx';
import { useMotion } from '../lib/motion.ts';
import { scrollToTarget } from '../lib/scroll.ts';
import { Arrow, Magnetic, ResumeButton, Roll, SocialLink } from './bits.tsx';

export function Footer() {
  const { site } = useData();
  const ref = useRef<HTMLElement>(null);
  useMotion(ref);
  const { profile } = site;
  return (
    <footer className="footer wrap" ref={ref}>
      <div className="rule" data-rule />
      <a className="footer-mail" href={`mailto:${profile.email}`}><Roll>{profile.email}</Roll></a>
      <div className="footer-row">
        <div className="footer-links">
          {site.socials.map((s) => <SocialLink key={s.url} {...s} />)}
          {profile.phone && <a className="social" href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a>}
        </div>
        {profile.resume && <ResumeButton />}
        <Magnetic>
          <button className="to-top" onClick={() => scrollToTarget(0)}>Back to top<span><Arrow /></span></button>
        </Magnetic>
      </div>
      <p className="footer-legal">© {new Date().getFullYear()} {profile.name}</p>
    </footer>
  );
}
