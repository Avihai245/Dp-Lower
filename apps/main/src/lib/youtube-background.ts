'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * For a muted YouTube background behind a hero: when to mount it, and whether it is actually playing yet.
 *
 * - It is mounted right after hydration (plus `delayMs`, 0 by default), so the video starts as soon as YouTube can play
 *   it; the page's text and poster are already painted by then.
 * - Until the player reports that it is playing, the caller keeps the frame invisible: a YouTube frame is black while
 *   it loads, and on a phone in low-power mode it never plays at all, so the poster stays in view instead of a black box.
 *   The player only reports its state through the iframe API (`enablejsapi=1`), after a "listening" message.
 */
export function useYoutubeBackground(delayMs = 0) {
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // right after hydration: the player starts loading at once (the page's own content is already on screen)
    const timer = window.setTimeout(() => setMounted(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  useEffect(() => {
    if (!mounted) return;
    const onMessage = (e: MessageEvent) => {
      if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
      if (e.source !== frameRef.current?.contentWindow) return;
      let data: { event?: string; info?: unknown } | null = null;
      try {
        data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      const info = data?.info as { playerState?: number } | number | undefined;
      const state = typeof info === 'number' ? info : info?.playerState;
      if ((data?.event === 'onStateChange' || data?.event === 'infoDelivery') && state === 1) setPlaying(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [mounted]);

  /** onLoad of the iframe: ask the player to send its state changes */
  const onFrameLoad = () => {
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'hero-bg', channel: 'widget' }), '*');
  };

  return { mounted, playing, frameRef, onFrameLoad };
}

/** the embed address with the iframe API turned on, for this page's origin */
export function withJsApi(src: string): string {
  if (typeof window === 'undefined') return src;
  return `${src}&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;
}
