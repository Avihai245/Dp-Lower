'use client';
import { s, useMediaQuery } from '@dpl/ui';
import { useYoutubeBackground, withJsApi } from '@/lib/youtube-background';

const VIDEO_ID = '52rCx7iQeFo';
/** the prototype's embed, parameter for parameter: muted, looped, no controls, starts at 2:37 */
const EMBED_URL =
  `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&mute=1&controls=0&loop=1&playlist=${VIDEO_ID}` +
  '&start=157&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0';

/**
 * The muted looping YouTube background of the hero, on every screen size (muted and inline, so phones play it too),
 * mounted once the page has loaded and the browser is idle, so it never competes with the first paint, and shown only once
 * it is actually playing (until then, and on phones that do not autoplay, the poster stays). Not at all for visitors who
 * ask for reduced motion. The 16:9 frame is scaled to cover the hero and is kept out of the tab order.
 */
export function HeroVideo({ title }: { title: string }) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { mounted, playing, frameRef, onFrameLoad } = useYoutubeBackground();

  if (!mounted || reducedMotion) return null;
  return (
    <div
      aria-hidden="true"
      data-hero-video
      style={s(
        'position: absolute; top: 50%; left: 50%; width: 177.78vh; height: 56.25vw; min-width: 100%; min-height: 100%; transform: translate(-50%, -50%); pointer-events: none; transition: opacity 700ms ease /* noflip */',
      )}
      data-playing={playing || undefined}
    >
      <iframe
        ref={frameRef}
        onLoad={onFrameLoad}
        src={withJsApi(EMBED_URL)}
        title={title}
        tabIndex={-1}
        loading="eager"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        style={s('position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none')}
      />
    </div>
  );
}
