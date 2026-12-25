import { useEffect, useLayoutEffect, useRef } from 'react';
import { Magnetic, Arrow, ResumeButton, Roll, SocialLink } from '../components/bits.tsx';
import { Mark } from '../components/Nav.tsx';
import { Picture } from '../components/Picture.tsx';
import { useData } from '../lib/data.tsx';
import { finePointer, reducedMotion } from '../lib/env.ts';
import { gsap, useMotion } from '../lib/motion.ts';
import { TLink } from '../lib/transition.tsx';

export function Hero() {
  const { site } = useData();
  const { hero, profile } = site;
  const ref = useRef<HTMLElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  // Any name fills the full width: measure the word, then size it so that word + ring = container.
  useLayoutEffect(() => {
    const el = word.current!;
    const row = el.parentElement!;
    const fit = () => {
      const probe = document.createElement('span');
      probe.className = 'hero-probe';
      probe.textContent = hero.wordmark;
      row.appendChild(probe);
      const em = probe.getBoundingClientRect().width / 100;
      probe.remove();
      const size = row.clientWidth / (em + (hero.symbol ? 0.5 : 0));
      row.style.fontSize = `${Math.min(size, window.innerHeight * 0.5)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(row);
    return () => ro.disconnect();
  }, [hero.wordmark, hero.symbol]);

  useMotion(ref);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-word .mark', { scale: 0, rotate: -140, duration: 1.4, delay: 0.55, ease: 'expo.out' });
      gsap.to('.hero-word', { yPercent: 38, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } });
    }, ref.current!);
    return () => ctx.revert();
  }, []);

  // The portrait follows the pointer by a few pixels.
  useEffect(() => {
    if (!finePointer() || reducedMotion()) return;
    const root = ref.current!;
    const el = root.querySelector('.hero-lean');
    const x = gsap.quickTo(el, 'x', { duration: 1.1, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 1.1, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      x((e.clientX / innerWidth - 0.5) * -26);
      y((e.clientY / innerHeight - 0.5) * -18);
    };
    root.addEventListener('pointermove', move);
    return () => root.removeEventListener('pointermove', move);
  }, []);

  const contact = site.sections.some((s) => s.id === 'contact' && s.visible);
  return (
    <section className="hero wrap" ref={ref} aria-labelledby="hero-title">
      <h1 className="hero-word" id="hero-title" aria-label={`${profile.name}, ${profile.role}`}>
        <span ref={word} aria-hidden="true" data-chars data-delay="0.1">{hero.wordmark}</span>
        {hero.symbol && <Mark text={hero.symbol} />}
      </h1>
      <div className="hero-body">
        <div className="hero-intro">
          <Picture media={profile.avatar} className="hero-avatar" sizes="140px" priority liquid={false} delay={0.6} />
          <div>
            <p data-lines>{hero.intro}</p>
            <div className="hero-actions">
              {contact && (
                <Magnetic pull={0.25}><TLink to="/#contact" className="link-out"><Roll>{hero.ctaLabel}</Roll><Arrow out /></TLink></Magnetic>
              )}
              {profile.resume && <ResumeButton />}
            </div>
          </div>
        </div>
        <div className="hero-social">{site.socials.map((s) => <SocialLink key={s.url} {...s} />)}</div>
        <div className="hero-portrait"><div className="hero-lean">
          <Picture media={hero.portrait} sizes="(min-width: 760px) 32vw, 70vw" priority delay={0.35} />
        </div></div>
      </div>
    </section>
  );
}
