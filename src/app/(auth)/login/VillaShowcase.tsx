'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Rotate3d } from 'lucide-react';

const isLargeScreen = () =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;

// Start downloading the 3D code as soon as this module loads, in parallel with hydration.
const scenePromise = isLargeScreen() ? import('./villaScene') : null;

/**
 * Interactive 3D villa backdrop for the login brand panel.
 * Only loads on large screens, where the panel is visible.
 */
export function VillaShowcase({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !isLargeScreen()) return;

    let cleanup: (() => void) | undefined;
    let cancelled = false;
    // The wall switch remembers whether the lights were left on.
    const savedOn = window.localStorage.getItem('villa-lights') === 'on';
    // Build the scene only once the browser is idle, so the form is ready to type into first.
    const whenIdle = () =>
      new Promise<void>((resolve) =>
        'requestIdleCallback' in window
          ? window.requestIdleCallback(() => resolve(), { timeout: 1200 })
          : setTimeout(resolve, 200)
      );
    (scenePromise ?? import('./villaScene'))
      .then(async (mod) => {
        await whenIdle();
        return mod;
      })
      .then(({ createVillaScene }) => {
        if (cancelled) return;
        try {
          const scene = createVillaScene(el, {
            initialLightsOn: savedOn,
            onLightsChange: (on) => window.localStorage.setItem('villa-lights', on ? 'on' : 'off'),
            onReady: () => setReady(true),
            onInteract: () => setTouched(true),
            onSky: ({ daylight }) => {
              // Lets the panel's text shading lighten by day so the blue sky shows through.
              el.parentElement?.style.setProperty('--daylight', daylight.toFixed(2));
            },
          });
          cleanup = scene.dispose;
        } catch {
          // WebGL unavailable: the gradient behind stays as the fallback.
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <>
      <div
        ref={ref}
        aria-hidden="true"
        className={`transition-opacity duration-700 ease-out ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
      />
      <div
        className={`pointer-events-none absolute right-6 top-6 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/40 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur-md transition-opacity duration-700 ${
          ready && !touched ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <Rotate3d className="h-3.5 w-3.5" />
        Drag to explore · Scroll to zoom
      </div>
    </>
  );
}

