'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import './ScrollExpand.css';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

export interface ScrollExpandProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  mediaType?: 'image' | 'video';
  poster?: string;
  alt?: string;
  title?: string;
  scrollHint?: string;
  startWidth?: number;
  startHeight?: number;
  startRadius?: number;
  endRadius?: number;
  mediaZoom?: number;
  scrollDistance?: number;
  holdDistance?: number;
  smoothing?: number;
  overlayScrim?: number;
  useWindowScroll?: boolean;
  enabled?: boolean;
  contentAlwaysVisible?: boolean;
  children?: React.ReactNode;
}

export default function ScrollExpand({
  src = '',
  mediaType = 'image',
  poster = '',
  alt = '',
  title = '',
  scrollHint = '',
  startWidth = 42,
  startHeight = 58,
  startRadius = 24,
  endRadius = 0,
  mediaZoom = 1.35,
  scrollDistance = 1.2,
  holdDistance = 0.35,
  smoothing = 0.1,
  overlayScrim = 0.45,
  useWindowScroll = false,
  enabled = true,
  contentAlwaysVisible = false,
  children,
  className = '',
  style,
  ...rest
}: ScrollExpandProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null);
  const titleRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    startWidth,
    startHeight,
    startRadius,
    endRadius,
    mediaZoom,
    scrollDistance,
    holdDistance,
    smoothing,
    overlayScrim,
    useWindowScroll,
    enabled,
    contentAlwaysVisible,
  });

  propsRef.current = {
    startWidth,
    startHeight,
    startRadius,
    endRadius,
    mediaZoom,
    scrollDistance,
    holdDistance,
    smoothing,
    overlayScrim,
    useWindowScroll,
    enabled,
    contentAlwaysVisible,
  };

  const applyProgress = useCallback((p: number) => {
    const frame = frameRef.current;
    const media = mediaRef.current;
    if (!frame || !media) return;
    const c = propsRef.current;

    const e = smoothstep(0, 1, p);
    const w = c.startWidth + (100 - c.startWidth) * e;
    const h = c.startHeight + (100 - c.startHeight) * e;
    const ix = Math.max(0, (100 - w) / 2);
    const iy = Math.max(0, (100 - h) / 2);
    const r = c.startRadius + (c.endRadius - c.startRadius) * e;
    frame.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}% round ${r}px)`;

    media.style.transform = `scale(${c.mediaZoom + (1 - c.mediaZoom) * e})`;

    if (scrimRef.current) {
      scrimRef.current.style.opacity = c.contentAlwaysVisible
        ? `${c.overlayScrim}`
        : `${c.overlayScrim * e}`;
    }

    if (titleRef.current) {
      const out = smoothstep(0.4, 0.88, p);
      titleRef.current.style.opacity = `${1 - out}`;
      titleRef.current.style.transform = `translate3d(0, ${-28 * out}px, 0) scale(${1 + 0.06 * out})`;
    }

    if (hintRef.current) {
      const gone = smoothstep(0, 0.12, p);
      hintRef.current.style.opacity = `${1 - gone}`;
      hintRef.current.style.transform = `translate3d(0, ${8 * gone}px, 0)`;
    }

    if (overlayRef.current) {
      if (c.contentAlwaysVisible) {
        overlayRef.current.style.opacity = '1';
        overlayRef.current.style.transform = 'none';
        overlayRef.current.style.pointerEvents = 'auto';
        overlayRef.current.style.visibility = 'visible';
      } else {
        const inn = smoothstep(0.68, 1, p);
        overlayRef.current.style.opacity = `${inn}`;
        overlayRef.current.style.transform = `translate3d(0, ${18 * (1 - inn)}px, 0)`;
        const interactive = inn > 0.05;
        overlayRef.current.style.pointerEvents = interactive ? 'auto' : 'none';
        overlayRef.current.style.visibility = interactive ? 'visible' : 'hidden';
      }
    }
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!root || !track || !stage) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let lastTs = 0;
    let current = 0;
    let target = 0;
    let stageH = 0;
    let running = false;

    const getNavOffset = () => {
      const c = propsRef.current;
      if (!c.useWindowScroll) return 0;
      const header = document.querySelector('header');
      return header ? header.getBoundingClientRect().height : 0;
    };

    const measure = () => {
      const c = propsRef.current;
      const navOffset = getNavOffset();
      const baseH = c.useWindowScroll ? Math.max(320, window.innerHeight - navOffset) : root.clientHeight;
      if (baseH <= 0) return;

      stage.style.top = c.useWindowScroll ? `${navOffset}px` : '0px';

      const effectiveScroll = reduceMotion ? 0 : Math.max(0, c.scrollDistance);
      const effectiveHold = reduceMotion ? 0 : Math.max(0, c.holdDistance);

      if (c.contentAlwaysVisible && overlayRef.current) {
        const contentH = overlayRef.current.scrollHeight;
        stageH = Math.max(baseH, contentH + 32);
        stage.style.minHeight = `${stageH}px`;
        stage.style.height = 'auto';
        track.style.height = `${stageH + baseH * effectiveScroll + baseH * effectiveHold}px`;
      } else {
        stageH = baseH;
        stage.style.height = `${stageH}px`;
        track.style.height = `${stageH * (1 + effectiveScroll + effectiveHold)}px`;
      }

      const w = root.clientWidth || stageH;
      stage.style.setProperty('--se-title-size', `${clamp(w * 0.065, 22, 72)}px`);
    };

    const readProgress = () => {
      const c = propsRef.current;
      if (!c.enabled || reduceMotion) return 1;
      const navOffset = getNavOffset();
      const baseH = c.useWindowScroll ? Math.max(320, window.innerHeight - navOffset) : root.clientHeight;
      const span = Math.max(1, baseH * Math.max(0.01, c.scrollDistance));
      if (c.useWindowScroll) {
        const top = track.getBoundingClientRect().top - navOffset;
        return clamp(-top / span, 0, 1);
      }
      return clamp(root.scrollTop / span, 0, 1);
    };

    const tick = (ts: number) => {
      const c = propsRef.current;
      const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 1 / 60;
      lastTs = ts;
      const k = c.smoothing <= 0 ? 1 : 1 - Math.exp(-dt / Math.max(0.01, c.smoothing));
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.0004) {
        current = target;
        running = false;
        lastTs = 0;
      }
      applyProgress(current);
      raf = running ? requestAnimationFrame(tick) : 0;
    };

    const kick = () => {
      if (running) return;
      running = true;
      lastTs = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      target = readProgress();
      if (propsRef.current.smoothing <= 0 || reduceMotion) {
        current = target;
        applyProgress(current);
        return;
      }
      kick();
    };

    const onResize = () => {
      measure();
      target = readProgress();
      current = target;
      applyProgress(current);
    };

    measure();
    target = readProgress();
    current = target;
    applyProgress(current);

    const scroller: Window | HTMLDivElement = useWindowScroll ? window : root;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(root);
    if (overlayRef.current) ro.observe(overlayRef.current);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [applyProgress, useWindowScroll, enabled, scrollDistance, holdDistance, contentAlwaysVisible]);

  return (
    <div
      ref={rootRef}
      className={`scroll-expand ${useWindowScroll ? '' : 'scroll-expand--scroller'} ${className}`.trim()}
      style={style}
      {...rest}
    >
      <div ref={trackRef} className="scroll-expand__track">
        <div ref={stageRef} className="scroll-expand__stage">
          <div ref={frameRef} className="scroll-expand__frame">
            {mediaType === 'video' ? (
              <video
                ref={(el) => {
                  mediaRef.current = el;
                }}
                className="scroll-expand__media"
                src={src}
                poster={poster}
                autoPlay
                muted
                loop
                playsInline
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={(el) => {
                  mediaRef.current = el;
                }}
                className="scroll-expand__media"
                src={src}
                alt={alt}
                draggable={false}
              />
            )}
            <div ref={scrimRef} className="scroll-expand__scrim" />
            {children ? (
              <div
                ref={overlayRef}
                className={`scroll-expand__overlay ${
                  contentAlwaysVisible ? 'scroll-expand__overlay--flow' : ''
                }`}
              >
                {children}
              </div>
            ) : null}
            {scrollHint ? (
              <div ref={hintRef} className="scroll-expand__hint">
                {scrollHint}
              </div>
            ) : null}
          </div>
          {title ? (
            <div ref={titleRef} className="scroll-expand__title font-display">
              {title}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
