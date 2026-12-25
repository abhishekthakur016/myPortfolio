import { useEffect, useRef, useState } from 'react';
import type { Site } from '../../../shared/schema.ts';
import { Label } from '../components/bits.tsx';
import { DEMO, hasWebGL, reducedMotion } from '../lib/env.ts';
import type { Smear } from '../gl/smear.ts';

const INK = '#111111';

export function Play({ site }: { site: Site }) {
  const { label, heading, body } = site.play;
  const accent = site.theme.accent;
  const start = site.play.word || 'Hello';
  const canvas = useRef<HTMLCanvasElement>(null);
  const smear = useRef<Smear | null>(null);
  const [word, setWord] = useState(start);
  const [keep, setKeep] = useState(false);
  const [ready, setReady] = useState(false);
  const latest = useRef(word);
  latest.current = word;

  useEffect(() => {
    if (!hasWebGL()) return;
    const el = canvas.current!;
    let gone = false;
    let hinted = reducedMotion();
    const io = new IntersectionObserver(
      async ([e]) => {
        if (e.isIntersecting && !smear.current) {
          try {
            const { createSmear } = await import('../gl/smear.ts');
            if (gone || smear.current) return;
            smear.current = createSmear(el, { word: latest.current, ink: INK, paper: accent });
            setReady(true);
          } catch {
            return; // the printed word underneath stays
          }
        }
        smear.current?.run(e.isIntersecting);
        if (e.intersectionRatio > 0.6 && !hinted && smear.current) {
          hinted = true;
          smear.current.hint();
        }
      },
      { rootMargin: '100px 0px', threshold: [0, 0.65] },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
      smear.current?.destroy();
      smear.current = null;
      setReady(false);
    };
  }, [accent]);

  const save = async () => {
    const blob = await smear.current?.png();
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${word.trim() || 'smear'}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  return (
    <section className="play block" id="play" aria-labelledby="play-title">
      <div className="wrap play-top">
        <Label>{label}</Label>
        <h2 id="play-title">{heading}</h2>
        <p>{body}</p>
      </div>
      <div className="play-stage" data-cursor={ready ? 'Drag' : undefined}>
        <p className="play-fallback" aria-hidden="true" hidden={ready}>{word}</p>
        <canvas ref={canvas} role="img" aria-label={`The word ${word}, printed large. Drag across it to smear the ink.`} style={{ opacity: ready ? 1 : 0 }} />
      </div>
      <div className="wrap play-bar">
        <label>
          <span>Your word</span>
          <input value={word} maxLength={12} autoComplete="off" spellCheck={false} onChange={(e) => { setWord(e.target.value); smear.current?.setWord(e.target.value); }} />
        </label>
        {ready && (
          <div>
            <button className="btn-line" aria-pressed={keep} onClick={() => { smear.current?.setKeep(!keep); setKeep(!keep); }}>{keep ? 'Let it settle' : 'Keep the smear'}</button>
            {!DEMO && <button className="btn" onClick={save}>Save as PNG</button>}
          </div>
        )}
      </div>
    </section>
  );
}
