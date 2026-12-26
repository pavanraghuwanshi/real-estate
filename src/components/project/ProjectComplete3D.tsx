"use client";

/**
 * 3D pieces of the "Complete Project Page" design. CSS transforms only (no
 * WebGL). They lie flat when the agency switches 3D off or the visitor
 * prefers reduced motion.
 */

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useScroll, useSpring, useTransform } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { SiteImage } from "@/components/portal/SiteImage";
import { Tower3D, tint, useSite3D } from "@/components/portal/site-ui";
import type { ViewerImage } from "@/components/project/ImageViewer";

/** Blueprint floor running away to the horizon, for dark panels. */
export function GridFloor() {
  const line = "rgba(255,255,255,0.13)";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 overflow-hidden [perspective:900px]">
      <div
        className="absolute -inset-x-1/2 top-0 h-[260%] origin-top [transform:rotateX(62deg)]"
        style={{
          backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
          backgroundPosition: "center top",
          maskImage: "linear-gradient(to bottom, transparent, #000 70%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 70%)",
        }}
      />
    </div>
  );
}

export const darkPanelStyle: React.CSSProperties = {
  background: `radial-gradient(ellipse at 82% 12%, ${tint(38, "var(--brass)")}, transparent 58%), linear-gradient(135deg, var(--deep-green), var(--ink-green))`,
};

const STRIPS = 10;
const HOLD_MS = 5500;
const mod = (a: number, b: number) => ((a % b) + b) % b;

/**
 * Hero built like a rotating roadside hoarding: the picture is cut into
 * three-sided strips that turn one after another to show the next picture.
 * Without 3D it is a plain picture with the same buttons.
 */
export function HoardingHero({
  images,
  alt,
  top,
  children,
}: {
  images: string[];
  alt: string;
  top?: React.ReactNode;
  children: React.ReactNode;
}) {
  const is3d = useSite3D();
  const board = useRef<HTMLDivElement>(null);
  const inView = useInView(board);
  const [turn, setTurn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const n = images.length;
  const playing = is3d && n > 1 && !paused;

  useEffect(() => {
    if (!playing || hovered || !inView) return;
    const timer = setTimeout(() => setTurn((t) => t + 1), HOLD_MS);
    return () => clearTimeout(timer);
  }, [playing, hovered, inView, turn]);

  const control =
    "grid size-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-white hover:text-slate-900 cursor-pointer";
  // distance from the middle of a three-sided strip to its faces
  const depth = `calc(100cqw / ${STRIPS} * 0.2887)`;

  return (
    <div
      ref={board}
      className="relative isolate flex min-h-[600px] flex-col justify-between overflow-hidden rounded-[28px] text-white sm:rounded-[40px] lg:min-h-[max(620px,min(76dvh,760px))]"
      style={darkPanelStyle}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {n === 0 ? (
        <>
          <GridFloor />
          {is3d && (
            <div className="absolute right-[6%] top-[6%] hidden lg:block">
              <Tower3D scale={1.1} />
            </div>
          )}
        </>
      ) : is3d ? (
        <div
          role="img"
          aria-label={alt}
          className="absolute inset-0 -z-10 flex bg-slate-950 [container-type:inline-size] [perspective:1600px]"
        >
          {Array.from({ length: STRIPS }, (_, i) => (
            <div
              key={i}
              className="hoarding-strip relative h-full flex-1 [transform-style:preserve-3d]"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div
                className="absolute inset-0 transition-transform duration-[1100ms] ease-[cubic-bezier(0.65,0,0.2,1)] [transform-style:preserve-3d]"
                style={{
                  transform: `translateZ(calc(-1 * ${depth})) rotateY(${-120 * turn}deg)`,
                  transitionDelay: `${i * 70}ms`,
                }}
              >
                {[turn - 1, turn, turn + 1].map((t) => {
                  // a hidden side takes the next picture before it turns to the front
                  const side = mod(t, 3);
                  if (n === 1 && t !== turn) return null;
                  return (
                    <div
                      key={side}
                      className="absolute inset-0 overflow-hidden bg-slate-900 [backface-visibility:hidden]"
                      style={{ transform: `rotateY(${side * 120}deg) translateZ(${depth})` }}
                    >
                      <div
                        className="absolute inset-y-0"
                        style={{ width: `${STRIPS * 100}%`, left: `${-i * 100}%` }}
                      >
                        <SiteImage src={images[mod(t, n)]} alt="" sizes="(max-width: 1400px) 100vw, 1400px" eager={t === 0} />
                      </div>
                      <span className="absolute inset-y-0 right-0 w-px bg-black/25" />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="absolute inset-0 -z-10">
          <SiteImage src={images[mod(turn, n)]} alt={alt} sizes="(max-width: 1400px) 100vw, 1400px" eager />
        </div>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.72)_38%,rgba(0,0,0,0.12)_72%,rgba(0,0,0,0.35)_100%)]"
      />

      <div className="flex items-start justify-between gap-4 p-4 sm:p-7">
        <div className="min-w-0">{top}</div>
        {n > 1 && (
          <div className="flex shrink-0 gap-2">
            {is3d && (
              <button
                type="button"
                aria-label={paused ? "Play pictures" : "Pause pictures"}
                onClick={() => setPaused((p) => !p)}
                className={control}
              >
                {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
              </button>
            )}
            <button type="button" aria-label="Previous picture" onClick={() => setTurn((t) => t - 1)} className={`${control} max-sm:hidden`}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next picture" onClick={() => setTurn((t) => t + 1)} className={control}>
              <ChevronRight className="size-5" />
            </button>
          </div>
        )}
      </div>
      <div className="p-5 pt-40 sm:p-9 sm:pt-40 lg:p-12 lg:pt-32">{children}</div>
    </div>
  );
}

/** Dark sheet with fine drawing-paper lines and corner marks, like an architect's drawing. */
export function BlueprintSheet({ children }: { children: React.ReactNode }) {
  const line = "rgba(255,255,255,0.06)";
  return (
    <div className="relative overflow-hidden rounded-[28px] p-3 text-white sm:p-5" style={darkPanelStyle}>
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
          backgroundSize: "20px 20px",
        }}
      />
      <div className="relative border border-white/25">
        {["-left-1 -top-1", "-right-1 -top-1", "-bottom-1 -left-1", "-bottom-1 -right-1"].map((corner) => (
          <span key={corner} aria-hidden className={`absolute size-2 bg-white ${corner}`} />
        ))}
        {children}
      </div>
    </div>
  );
}

/** Lies back like a floor plate and stands up straight as the visitor scrolls to it. */
export function ScrollDeck({ children }: { children: React.ReactNode }) {
  const is3d = useSite3D();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.35"] });
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 24 });
  const rotateX = useTransform(p, [0, 1], [52, 0]);
  const rotateZ = useTransform(p, [0, 1], [-16, 0]);
  const scale = useTransform(p, [0, 1], [0.84, 1]);
  return (
    <div ref={ref} className="relative">
      <motion.div style={is3d ? { transformPerspective: 1300, rotateX, rotateZ, scale } : undefined}>{children}</motion.div>
    </div>
  );
}

const FLOORS = 12;
const SIZE = 116;
const STEP = 17;
const FLOOR_HEIGHT = 13;

/** Tower whose finished floors are solid and remaining floors are outlines. */
export function BuildProgress3D({ percent }: { percent: number }) {
  const is3d = useSite3D();
  if (!is3d) return null;
  const raw = Math.round((percent / 100) * FLOORS);
  // only 0% looks untouched and only 100% looks finished
  const done = percent >= 100 ? FLOORS : percent <= 0 ? 0 : Math.min(FLOORS - 1, Math.max(1, raw));

  return (
    <div aria-hidden className="relative h-[270px] w-full select-none [perspective:1100px]">
      <div
        className="absolute bottom-[46px] left-1/2 h-0 w-0"
        style={{ transformStyle: "preserve-3d", transform: "rotateX(-20deg)" }}
      >
        <motion.div
          className="h-0 w-0"
          style={{ transformStyle: "preserve-3d" }}
          animate={{ rotateY: [-52, -26, -52] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        >
          <div
            className="absolute rounded-full"
            style={{
              width: 300,
              height: 300,
              left: -150,
              top: -150,
              transform: "rotateX(90deg)",
              background: `radial-gradient(circle, ${tint(40, "var(--brass)")}, transparent 66%)`,
            }}
          />
          {Array.from({ length: FLOORS }, (_, i) => {
            const solid = i < done;
            const face: React.CSSProperties = {
              position: "absolute",
              left: -SIZE / 2,
              width: SIZE,
              border: solid ? "1px solid rgba(255,255,255,0.35)" : `1px dashed ${tint(45)}`,
            };
            const windows =
              "repeating-linear-gradient(90deg, transparent 0 10px, rgba(255,255,255,0.28) 10px 20px)";
            return (
              <motion.div
                key={i}
                className="absolute h-0 w-0"
                style={{ transformStyle: "preserve-3d" }}
                initial={{ y: -i * STEP - 90, opacity: 0 }}
                whileInView={{ y: -i * STEP, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              >
                <div
                  style={{
                    ...face,
                    top: -FLOOR_HEIGHT,
                    height: FLOOR_HEIGHT,
                    transform: `translateZ(${SIZE / 2}px)`,
                    background: solid ? `${windows}, color-mix(in srgb, var(--ink-green) 78%, white)` : undefined,
                  }}
                />
                <div
                  style={{
                    ...face,
                    top: -FLOOR_HEIGHT,
                    height: FLOOR_HEIGHT,
                    transform: `rotateY(90deg) translateZ(${SIZE / 2}px)`,
                    background: solid ? `${windows}, var(--deep-green)` : undefined,
                  }}
                />
                <div
                  style={{
                    ...face,
                    top: -FLOOR_HEIGHT - SIZE / 2,
                    height: SIZE,
                    transform: "rotateX(90deg)",
                    background: solid ? "color-mix(in srgb, var(--brass) 35%, white)" : undefined,
                  }}
                />
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}

/** Picture carousel in depth: swipe, arrows or thumbnails; the front picture opens full screen. */
export function Coverflow({ images, onOpen }: { images: ViewerImage[]; onOpen: (index: number) => void }) {
  const is3d = useSite3D();
  const [active, setActive] = useState(0);
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const n = images.length;
  const go = (step: number) => setActive((a) => (a + step + n) % n);

  // keep the chosen thumbnail in view without moving the page
  useEffect(() => {
    const el = strip.current;
    const thumb = el?.children[active] as HTMLElement | undefined;
    if (el && thumb) el.scrollTo({ left: thumb.offsetLeft - (el.clientWidth - thumb.clientWidth) / 2, behavior: "smooth" });
  }, [active]);

  const arrow =
    "grid size-11 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white cursor-pointer";

  return (
    <div>
      <div
        className="relative aspect-[4/3] touch-pan-y overflow-hidden sm:aspect-[2/1] [perspective:1200px]"
        onPointerDown={(e) => {
          startX.current = e.clientX;
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const moved = startX.current === null ? 0 : e.clientX - startX.current;
          startX.current = null;
          if (n > 1 && Math.abs(moved) > 40) {
            swiped.current = true;
            go(moved < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => (startX.current = null)}
      >
        {images.map((image, i) => {
          const half = Math.floor(n / 2);
          const offset = ((i - active + n + half) % n) - half;
          const far = Math.abs(offset);
          if (far > 2) return null;
          return (
            <button
              key={image.url}
              type="button"
              draggable={false}
              tabIndex={offset === 0 ? 0 : -1}
              aria-hidden={offset !== 0}
              aria-label={image.caption}
              onClick={() => {
                if (swiped.current) return;
                if (offset === 0) onOpen(i);
                else setActive(i);
              }}
              className={`absolute bottom-[9%] top-[3%] left-1/2 w-[84%] overflow-hidden rounded-[24px] bg-slate-200 shadow-[0_20px_30px_-18px_rgba(15,23,42,0.5)] transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none sm:w-[64%] ${
                offset === 0 ? "cursor-zoom-in" : "cursor-pointer"
              }`}
              style={{
                zIndex: 10 - far,
                opacity: far === 2 ? 0 : 1,
                pointerEvents: far === 2 ? "none" : undefined,
                transform: `translateX(calc(-50% + ${offset * 46}%)) translateZ(${-far * 190}px) rotateY(${
                  is3d ? -Math.sign(offset) * 38 : 0
                }deg)`,
              }}
            >
              <SiteImage src={image.url} alt="" sizes="(max-width: 640px) 84vw, 45vw" className="pointer-events-none object-cover" />
              {offset !== 0 && <span className="absolute inset-0 bg-slate-950/35" />}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700" aria-live="polite">
          {images[active].caption}{" "}
          <span className="tabular-nums text-slate-500">
            {active + 1} / {n}
          </span>
        </p>
        {n > 1 && (
          <>
            <button type="button" aria-label="Previous picture" onClick={() => go(-1)} className={arrow}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next picture" onClick={() => go(1)} className={arrow}>
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {n > 2 && (
        <div
          ref={strip}
          className="relative mt-3 flex gap-2.5 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, i) => (
            <button
              key={image.url}
              type="button"
              aria-label={`${image.caption} ${i + 1}`}
              aria-current={i === active}
              onClick={() => setActive(i)}
              className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-[12px] bg-slate-200 transition-opacity cursor-pointer ${
                i === active ? "ring-2 ring-slate-900 ring-offset-2" : "opacity-60 hover:opacity-100"
              }`}
            >
              <SiteImage src={image.url} alt="" sizes="80px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
