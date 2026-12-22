'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Full-bleed 3D villa backdrop for the login brand panel.
 * three.js is loaded lazily, and only on large screens where the panel is visible.
 */
export function VillaShowcase({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia('(min-width: 1024px)').matches) return;

    let cleanup: (() => void) | undefined;
    let cancelled = false;
    import('./villaScene')
      .then(({ createVillaScene }) => {
        if (cancelled) return;
        try {
          cleanup = createVillaScene(el, { onReady: () => setReady(true) });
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
    <div
      ref={ref}
      aria-hidden="true"
      className={`transition-opacity duration-[1500ms] ease-out ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
