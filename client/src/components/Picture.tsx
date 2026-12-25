import { useEffect, useRef } from 'react';
import type { Media } from '../../../shared/schema.ts';
import { asset, finePointer, hasWebGL, isPlaceholder, reducedMotion } from '../lib/env.ts';

type Props = {
  media: Media | null;
  hover?: Media | null;
  sizes?: string;
  priority?: boolean;
  drift?: number;
  liquid?: boolean;
  reveal?: boolean;
  delay?: number;
  className?: string;
  /** Element whose hover drives the effect. Defaults to the picture. */
  hoverWithin?: string;
};

export function Picture({ media, hover, sizes = '100vw', priority, drift, liquid = true, reveal = true, delay, className = '', hoverWithin }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hoverSrc = hover?.type === 'image' && hover.url ? asset(hover.thumb || hover.url) : null;
  const effect = liquid && media?.type === 'image';

  // The WebGL code is only fetched when an image that uses it comes close to the screen.
  useEffect(() => {
    if (!effect || !finePointer() || reducedMotion() || !hasWebGL()) return;
    let off: (() => void) | undefined;
    let gone = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        import('../gl/stage.ts')
          .then(({ attach }) => {
            if (gone || !frame.current || !canvas.current || !img.current) return;
            const area = (hoverWithin && frame.current.closest<HTMLElement>(hoverWithin)) || frame.current;
            off = attach(frame.current, canvas.current, img.current, hoverSrc, area);
          })
          .catch(() => {}); // the plain image is already on screen
      },
      { rootMargin: '300px' },
    );
    io.observe(frame.current!);
    return () => {
      gone = true;
      io.disconnect();
      off?.();
    };
  }, [effect, hoverSrc, hoverWithin, media?.url]);

  useEffect(() => {
    const el = video.current;
    if (!el || reducedMotion()) return;
    const io = new IntersectionObserver(([e]) => void (e.isIntersecting ? el.play().catch(() => {}) : el.pause()));
    io.observe(el);
    return () => io.disconnect();
  }, [media?.url]);

  return (
    <div className={`pic ${className}`} ref={frame} {...(reveal && { 'data-mask': '', 'data-delay': delay })}>
      {media && (
        <div className="pic-move">
          <div className={drift ? 'pic-fill pic-drift' : 'pic-fill'} {...(drift && { 'data-drift': drift })}>
            {media.type === 'video' ? (
              <video ref={video} src={asset(media.url)} muted loop playsInline preload="metadata" controls={reducedMotion()} aria-label={media.alt || undefined} />
            ) : (
              <img
                ref={img}
                src={asset(media.url)}
                srcSet={media.thumb && media.width && media.width > 900 ? `${asset(media.thumb)} 800w, ${asset(media.url)} ${media.width}w` : undefined}
                sizes={sizes}
                width={media.width}
                height={media.height}
                alt={media.alt}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                draggable={false}
              />
            )}
            {effect && <canvas ref={canvas} aria-hidden="true" />}
          </div>
        </div>
      )}
      {isPlaceholder(media) && <span className="pic-note">Placeholder</span>}
    </div>
  );
}
