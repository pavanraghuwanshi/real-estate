import * as THREE from 'three';

/**
 * Real-time sky for the login villa: where the sun and moon are over India right now,
 * the moon's phase, and the lighting palette for that moment (night → blue hour →
 * sunset → golden hour → day).
 *
 * Scene orientation: the villa's front faces south (+z), so east is +x and north is −z.
 */

// Geographic centre of India; IST is defined on the 82.5°E meridian.
const LAT = 22.5;
const LON = 79.0;
const RAD = Math.PI / 180;
export const IST_OFFSET_MS = 5.5 * 3600 * 1000;

/** Sun elevation/azimuth (radians; azimuth clockwise from north) — NOAA low-precision formulae. */
function solarPosition(date: Date) {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
  const H = (gmst * 15 + LON) * RAD - ra;
  const lat = LAT * RAD;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { el, az };
}

const toDir = ({ el, az }: { el: number; az: number }) =>
  new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();

/** 0 = new moon, 0.5 = full moon (mean synodic month from a known new moon). */
function moonPhase(date: Date) {
  const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  return (((days / 29.530588853) % 1) + 1) % 1;
}

type Palette = {
  top: string; mid: string; horizon: string; glow: string;
  sunColor: string; sunI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  exposure: number; interior: number; env: number; stars: number;
};

// Keyed by sun elevation in degrees; values in between are blended.
const KEYS: [number, Palette][] = [
  [-18, { top: '#02040b', mid: '#081029', horizon: '#141a35', glow: '#000000', sunColor: '#ffb36b', sunI: 0,
    hemiSky: '#26325c', hemiGround: '#0a0b0e', hemiI: 0.4, exposure: 1.15, interior: 1.35, env: 0.35, stars: 1 }],
  [-8, { top: '#0a1230', mid: '#233061', horizon: '#4b3f66', glow: '#b0605a', sunColor: '#ffb36b', sunI: 0,
    hemiSky: '#3b4880', hemiGround: '#15131a', hemiI: 0.6, exposure: 1.1, interior: 1.25, env: 0.5, stars: 0.35 }],
  [0, { top: '#1a2f66', mid: '#59709f', horizon: '#e0a27a', glow: '#ff9a55', sunColor: '#ffb36b', sunI: 1.2,
    hemiSky: '#8a98c8', hemiGround: '#3e3424', hemiI: 0.9, exposure: 1.0, interior: 1.05, env: 0.7, stars: 0 }],
  [8, { top: '#1d3a74', mid: '#6b8cc4', horizon: '#c9a892', glow: '#ffb877', sunColor: '#ffd6a8', sunI: 2.6,
    hemiSky: '#a9bde6', hemiGround: '#4f4632', hemiI: 1.15, exposure: 1.0, interior: 1.0, env: 0.8, stars: 0 }],
  [25, { top: '#1f56b5', mid: '#5b95da', horizon: '#b9d5ee', glow: '#fff3dc', sunColor: '#fff1dc', sunI: 4.4,
    hemiSky: '#b8d0f2', hemiGround: '#4d4a36', hemiI: 0.9, exposure: 0.9, interior: 0.15, env: 1.0, stars: 0 }],
];

const c = (hex: string) => new THREE.Color(hex);

function blend(elDeg: number) {
  let i = 0;
  while (i < KEYS.length - 2 && elDeg > KEYS[i + 1][0]) i++;
  const [e0, a] = KEYS[i];
  const [e1, b] = KEYS[i + 1];
  const t = THREE.MathUtils.smoothstep(elDeg, e0, e1);
  const col = (k: keyof Palette) => c(a[k] as string).lerp(c(b[k] as string), t);
  const num = (k: keyof Palette) => THREE.MathUtils.lerp(a[k] as number, b[k] as number, t);
  return {
    top: col('top'), mid: col('mid'), horizon: col('horizon'), glow: col('glow'),
    sunColor: col('sunColor'), sunI: num('sunI'),
    hemiSky: col('hemiSky'), hemiGround: col('hemiGround'), hemiI: num('hemiI'),
    exposure: num('exposure'), interior: num('interior'), env: num('env'), stars: num('stars'),
  };
}

export type SkyState = ReturnType<typeof getSkyState>;

export type SkyPeriod =
  | 'Night' | 'Dawn' | 'Sunrise' | 'Morning' | 'Midday' | 'Afternoon' | 'Golden hour' | 'Sunset' | 'Dusk';

/** What the sky shows, in words, plus the IST clock time — for the on-screen chip. */
export function describeSky(date: Date, sunElevationDeg: number) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const h = ist.getUTCHours();
  const m = ist.getUTCMinutes();
  const am = h < 12;
  const e = sunElevationDeg;
  let period: SkyPeriod;
  if (e < -6) period = 'Night';
  else if (e < 0) period = am ? 'Dawn' : 'Dusk';
  else if (e < 8) period = am ? 'Sunrise' : 'Sunset';
  else if (e < 20) period = am ? 'Morning' : 'Golden hour';
  else period = h < 11 ? 'Morning' : h < 14 ? 'Midday' : 'Afternoon';
  const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${am ? 'AM' : 'PM'}`;
  return { period, time, daylight: THREE.MathUtils.smoothstep(e, -6, 15) };
}

export function getSkyState(date: Date) {
  const sun = solarPosition(date);
  const phase = moonPhase(date);
  // The moon follows roughly the sun's path, lagging it by its phase (≈24.8 h per cycle).
  const moon = solarPosition(new Date(date.getTime() - phase * 24.84 * 3600 * 1000));
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const elDeg = sun.el / RAD;
  return {
    ...blend(elDeg),
    sunDir: toDir(sun),
    sunElevationDeg: elDeg,
    moonDir: toDir(moon),
    // Where the moon is *drawn*. From India it crosses the southern sky, which is behind the
    // default camera (it looks at the south-facing front). So it is drawn at the mirrored
    // position in the northern sky, behind the house, and lower so it sits inside the frame.
    // Its phase is real, and moonlight still comes from its true direction (moonDir).
    moonSkyDir: toDir({ el: moon.el > 0 ? (3 + (moon.el / RAD) * 0.13) * RAD : moon.el, az: Math.PI - moon.az }),
    moonElevationDeg: moon.el / RAD,
    moonPhase: phase,
    moonIllumination: illumination,
  };
}

/**
 * The moment to show: now, or a test time from `?time=HH:MM` (IST, today) in the page URL.
 */
export function currentSkyDate(): Date {
  const now = new Date();
  const override = new URLSearchParams(window.location.search).get('time');
  const m = override?.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return now;
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const utcMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), +m[1], +m[2]) - IST_OFFSET_MS;
  return new Date(utcMs);
}
