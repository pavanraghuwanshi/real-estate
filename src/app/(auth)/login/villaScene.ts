import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { currentSkyDate, describeSky, getSkyState, IST_OFFSET_MS, type SkyPeriod, type SkyState } from './skyTime';

/**
 * Renders an interactive modern villa at dusk into `container`.
 * Drag to orbit, scroll to zoom; it slowly auto-rotates when idle.
 * If a real model exists at /models/villa.glb it replaces the built-in villa.
 * Returns a cleanup function that stops rendering and frees GPU resources.
 */
export function createVillaScene(
  container: HTMLElement,
  opts: {
    onReady?: () => void;
    onInteract?: () => void;
    onSky?: (info: { period: SkyPeriod; time: string; daylight: number }) => void;
    /** Called when the villa's light switch is flipped (in the scene or via setLights). */
    onLightsChange?: (on: boolean) => void;
    initialLightsOn?: boolean;
  } = {}
): { dispose: () => void; setLights: (on: boolean) => void } {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

  // ---------- Renderer ----------
  // Modest hardware (few cores / little memory) starts on lighter settings straight away.
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowEnd = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio, lowEnd ? 1 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The scene is static, so shadows are computed once rather than every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:none;';
  container.appendChild(canvas);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(o: T) => {
    disposables.push(o);
    return o;
  };

  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color('#c9a892');
  scene.fog = new THREE.Fog(HORIZON, 45, 150);

  // ---------- Sky: gradient, sun, moon with phase, stars (driven by IST time) ----------
  const skyGeo = track(new THREE.SphereGeometry(300, 48, 24));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color('#1d3a74') },
        mid: { value: new THREE.Color('#6b8cc4') },
        horizon: { value: HORIZON },
        glow: { value: new THREE.Color('#ffb877') },
        sunDir: { value: new THREE.Vector3(-0.7, 0.3, 0.6).normalize() },
        sunDisc: { value: 1 },
        moonDir: { value: new THREE.Vector3(0.5, 0.6, -0.6).normalize() },
        moonPhase: { value: 0.5 },
        moonVis: { value: 0 },
        stars: { value: 0 },
        time: { value: 0 },
      },
      vertexShader:
        'varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 glow;
        uniform vec3 sunDir; uniform float sunDisc;
        uniform vec3 moonDir; uniform float moonPhase; uniform float moonVis;
        uniform float stars; uniform float time;
        varying vec3 vPos;

        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        vec3 hash3(vec3 p) {
          return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
        }

        void main(){
          vec3 d = normalize(vPos);
          float y = d.y;
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, y));
          c = mix(c, top, smoothstep(0.22, 0.8, y));

          // Warm band on the horizon toward the sun.
          float toward = smoothstep(-0.4, 1.0, dot(normalize(d.xz + 1e-4), normalize(sunDir.xz + 1e-4)));
          c += glow * smoothstep(0.0, 0.04, y) * exp(-max(y - 0.04, 0.0) * 9.0) * toward * 0.55;

          // Sun: soft halo + disc.
          float sd = dot(d, sunDir);
          c += glow * pow(max(sd, 0.0), 180.0) * 0.6 * sunDisc;
          c += vec3(1.0, 0.95, 0.85) * smoothstep(0.99955, 0.9998, sd) * 6.0 * sunDisc;

          // Stars: sparse points on a 3D grid, twinkling, faded near the horizon.
          if (stars > 0.001) {
            vec3 cell = floor(d * 160.0);
            float h = hash(cell);
            if (h > 0.992) {
              vec3 star = normalize((cell + hash3(cell)) / 160.0);
              float dist = length(d - star);
              float tw = 0.65 + 0.35 * sin(time * (1.5 + h * 3.0) + h * 80.0);
              float b = smoothstep(0.0022, 0.0, dist) * tw * (0.5 + 0.5 * fract(h * 97.0));
              c += vec3(0.85, 0.9, 1.0) * b * stars * smoothstep(0.02, 0.12, y) * 3.0;
            }
          }

          // Moon: lit sphere showing the current phase, with a faint glow.
          if (moonVis > 0.001) {
            vec3 right = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
            vec3 up = cross(right, moonDir);
            float r = 0.034;
            vec2 uv = vec2(dot(d, right), dot(d, up)) / r;
            float md = dot(d, moonDir);
            float halo = pow(max(md, 0.0), 900.0) * 0.25 + pow(max(md, 0.0), 60.0) * 0.05;
            c += vec3(0.75, 0.8, 1.0) * halo * moonVis;
            if (md > 0.0 && dot(uv, uv) < 1.0) {
              vec3 n = vec3(uv, sqrt(1.0 - dot(uv, uv)));
              float a = 6.2831853 * moonPhase;
              vec3 L = vec3(sin(a), 0.0, -cos(a));
              float lit = smoothstep(-0.04, 0.08, dot(n, L));
              float maria = 0.82 + 0.18 * hash(floor(vec3(uv * 6.0, 1.0)));
              vec3 moonCol = vec3(0.97, 0.95, 0.9) * maria * (0.06 + 1.9 * lit);
              float edge = smoothstep(1.0, 0.92, dot(uv, uv));
              c = mix(c, moonCol, edge * moonVis);
            }
          }

          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Reflections come from the sky itself; rebuilt whenever the sky changes.
  const pmrem = track(new THREE.PMREMGenerator(renderer));
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  let envTex: THREE.Texture | null = null;
  const rebuildEnvironment = () => {
    const next = pmrem.fromScene(envScene, 0.02, 0.1, 1000).texture;
    envTex?.dispose();
    envTex = next;
    scene.environment = next;
  };

  // Lights whose brightness follows the time of day (interiors glow more at night).
  const interiorLights: { light: THREE.PointLight; base: number }[] = [];

  // ---------- Procedural textures ----------
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const canvasTex = (
    size: number,
    draw: (c: CanvasRenderingContext2D, s: number) => void,
    srgb = true
  ) => {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    draw(el.getContext('2d')!, size);
    const t = track(new THREE.CanvasTexture(el));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    return t;
  };
  const speckle = (c: CanvasRenderingContext2D, s: number, base: string, amt: number, n: number) => {
    c.fillStyle = base;
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      const v = rand(-amt, amt);
      c.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      c.fillRect(rand(0, s), rand(0, s), rand(1, 3), rand(1, 3));
    }
  };
  const boards = (c: CanvasRenderingContext2D, s: number, count: number, hue: number, l0: number, l1: number) => {
    const w = s / count;
    for (let i = 0; i < count; i++) {
      c.fillStyle = `hsl(${hue + rand(-3, 3)}, ${rand(35, 45)}%, ${rand(l0, l1)}%)`;
      c.fillRect(i * w, 0, w, s);
      for (let g = 0; g < 10; g++) {
        c.strokeStyle = `rgba(30,15,5,${rand(0.05, 0.16)})`;
        c.beginPath();
        const x = i * w + rand(2, w - 2);
        c.moveTo(x, 0);
        c.bezierCurveTo(x + rand(-3, 3), s * 0.33, x + rand(-3, 3), s * 0.66, x, s);
        c.stroke();
      }
      c.fillStyle = 'rgba(10,5,2,0.6)';
      c.fillRect(i * w, 0, 2, s);
    }
  };

  const tex = {
    plaster: canvasTex(256, (c, s) => speckle(c, s, '#d6d0c4', 0.035, 5000)),
    concrete: canvasTex(256, (c, s) => speckle(c, s, '#56575b', 0.06, 6000)),
    wood: canvasTex(512, (c, s) => boards(c, s, 12, 24, 24, 34)),
    oak: canvasTex(512, (c, s) => boards(c, s, 6, 30, 42, 52)),
    stone: canvasTex(512, (c, s) => {
      c.fillStyle = '#1c1b1a';
      c.fillRect(0, 0, s, s);
      let y = 0;
      while (y < s) {
        const h = rand(14, 30);
        let x = -rand(0, 60);
        while (x < s) {
          const w = rand(40, 120);
          const l = rand(38, 62);
          c.fillStyle = `hsl(${rand(25, 40)}, ${rand(5, 14)}%, ${l}%)`;
          c.fillRect(x + 2, y + 2, w - 3, h - 3);
          c.fillStyle = 'rgba(255,255,255,0.08)';
          c.fillRect(x + 2, y + 2, w - 3, 2);
          x += w;
        }
        y += h;
      }
    }),
    paving: canvasTex(256, (c, s) => {
      speckle(c, s, '#9d978c', 0.05, 4000);
      c.strokeStyle = 'rgba(40,35,30,0.55)';
      c.lineWidth = 3;
      c.strokeRect(0, 0, s, s);
    }),
    mosaic: canvasTex(256, (c, s) => {
      const n = 16;
      const w = s / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          c.fillStyle = `hsl(${rand(186, 198)}, ${rand(45, 65)}%, ${rand(52, 66)}%)`;
          c.fillRect(i * w + 1, j * w + 1, w - 2, w - 2);
        }
    }),
    grass: canvasTex(512, (c, s) => {
      c.fillStyle = '#3d5a2e';
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        c.strokeStyle = `hsl(${rand(85, 110)}, ${rand(25, 45)}%, ${rand(12, 28)}%)`;
        c.lineWidth = rand(1, 2);
        const x = rand(0, s);
        const y = rand(0, s);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rand(-2, 2), y - rand(3, 8));
        c.stroke();
      }
    }),
    leaves: canvasTex(256, (c, s) => {
      // A dense spray of pointed leaves on a transparent background.
      c.clearRect(0, 0, s, s);
      c.strokeStyle = 'rgba(55,38,22,0.7)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const a = rand(0, Math.PI * 2);
        c.beginPath();
        c.moveTo(s / 2, s / 2);
        c.quadraticCurveTo(
          s / 2 + Math.cos(a + 0.3) * s * 0.2, s / 2 + Math.sin(a + 0.3) * s * 0.2,
          s / 2 + Math.cos(a) * s * 0.42, s / 2 + Math.sin(a) * s * 0.42
        );
        c.stroke();
      }
      for (let i = 0; i < 520; i++) {
        const a = rand(0, Math.PI * 2);
        const r = Math.pow(Math.random(), 0.75) * s * 0.45;
        const len = rand(7, 13);
        const wid = len * rand(0.32, 0.45);
        const light = rand(18, 34) + (r / s) * 18;
        c.save();
        c.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
        c.rotate(a + rand(-0.8, 0.8));
        c.fillStyle = `hsl(${rand(84, 112)}, ${rand(32, 52)}%, ${light}%)`;
        c.beginPath();
        c.moveTo(-len, 0);
        c.quadraticCurveTo(0, -wid, len, 0);
        c.quadraticCurveTo(0, wid, -len, 0);
        c.fill();
        c.strokeStyle = `hsla(${rand(80, 100)}, 40%, ${light + 12}%, 0.5)`;
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(-len * 0.8, 0);
        c.lineTo(len * 0.8, 0);
        c.stroke();
        c.restore();
      }
    }),
    hedge: canvasTex(256, (c, s) => {
      c.fillStyle = '#12200f';
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 2200; i++) {
        c.save();
        c.translate(rand(0, s), rand(0, s));
        c.rotate(rand(0, Math.PI * 2));
        c.fillStyle = `hsl(${rand(90, 115)}, ${rand(25, 45)}%, ${rand(12, 28)}%)`;
        c.beginPath();
        c.ellipse(0, 0, rand(3, 6), rand(1.5, 3), 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }),
    curtain: canvasTex(128, (c, s) => {
      for (let x = 0; x < s; x++) {
        const v = 215 + Math.sin(x * 0.35) * 18 + Math.sin(x * 0.9) * 6;
        c.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
        c.fillRect(x, 0, 1, s);
      }
    }),
  };
  tex.grass.repeat.set(260, 260);

  // ---------- Materials ----------
  const std = (p: THREE.MeshStandardMaterialParameters) => track(new THREE.MeshStandardMaterial(p));
  const basic = (color: string) => track(new THREE.MeshBasicMaterial({ color }));
  const M = {
    plaster: std({ map: tex.plaster, roughness: 0.92 }),
    plasterIn: std({ color: '#f4ede2', map: tex.plaster, roughness: 0.9, emissive: '#ffb070', emissiveIntensity: 0.09 }),
    stone: std({ map: tex.stone, bumpMap: tex.stone, bumpScale: 2, roughness: 0.95 }),
    concrete: std({ map: tex.concrete, roughness: 0.85 }),
    wood: std({ map: tex.wood, roughness: 0.72 }),
    oak: std({ map: tex.oak, roughness: 0.55 }),
    oakDark: std({ color: '#3a2a1f', roughness: 0.6 }),
    furnDark: std({ color: '#2a2725', roughness: 0.7 }),
    fabric: std({ color: '#cbc1b0', roughness: 1 }),
    rug: std({ color: '#7d6f60', roughness: 1 }),
    counter: std({ color: '#e5e1da', roughness: 0.3 }),
    paving: std({ map: tex.paving, roughness: 0.85 }),
    coping: std({ color: '#c4bdb0', roughness: 0.8 }),
    poolTile: std({ map: tex.mosaic, roughness: 0.3, emissive: '#1f8fb0', emissiveIntensity: 0.18 }),
    bronze: std({ color: '#2a231d', metalness: 0.7, roughness: 0.4 }),
    pot: std({ color: '#5a524a', roughness: 0.9 }),
    bark: std({ color: '#3a2c22', map: tex.concrete, roughness: 1 }),
    hedge: std({ map: tex.hedge, bumpMap: tex.hedge, bumpScale: 3, roughness: 1 }),
    canopy: std({ map: tex.hedge, bumpMap: tex.hedge, bumpScale: 4, roughness: 1, color: '#c8d4b4' }),
    shade: std({ color: '#f1e2c8', emissive: '#ffc985', emissiveIntensity: 1.1, roughness: 1 }),
    lamp: basic('#ffd9a8'),
    lampDim: basic('#c9965c'),
    curtain: track(
      new THREE.MeshStandardMaterial({
        map: tex.curtain,
        roughness: 1,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      })
    ),
  };
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#18242e',
      roughness: 0.03,
      transparent: true,
      opacity: 0.3,
      envMapIntensity: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
    })
  );
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#2f8fb0',
      roughness: 0.04,
      transparent: true,
      opacity: 0.6,
      envMapIntensity: 1.4,
      clearcoat: 1,
      depthWrite: false,
    })
  );
  const leafMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.leaves,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.95,
    })
  );
  // Light every leaf card as part of one rounded canopy (normal points away from the
  // canopy centre) instead of as a flat card: the classic trick for natural-looking trees.
  leafMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 aCenter;\nvoid main() {')
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 cardPos = (instanceMatrix * vec4(position, 1.0)).xyz;
        vec3 objectNormal = transpose(mat3(instanceMatrix)) * normalize(cardPos - aCenter);`
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')
    );
  };

  // UV tile size (metres) per material; geometry gets world-space UVs so textures keep real scale.
  type Key = keyof typeof M | 'glass';
  const tile: Partial<Record<Key, number>> = {
    plaster: 3, plasterIn: 3, stone: 1.6, concrete: 3, wood: 1.5, oak: 2.2,
    paving: 1.2, poolTile: 0.6, bark: 1, hedge: 1, canopy: 0.8, curtain: 1.2,
  };
  const noShadow = new Set<Key>(['glass', 'lamp', 'lampDim', 'curtain', 'shade']);

  // ---------- Geometry batching (merged into one mesh per material) ----------
  const buckets = new Map<Key, THREE.BufferGeometry[]>();
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const ONE = new THREE.Vector3(1, 1, 1);
  const V = new THREE.Vector3();
  const add = (key: Key, geo: THREE.BufferGeometry, m: THREE.Matrix4) => {
    geo.applyMatrix4(m);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(geo);
  };
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    tmpM.compose(V.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), ONE);
  const B = (key: Key, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) =>
    add(key, new THREE.BoxGeometry(w, h, d), at(x, y, z, 0, ry));
  const C = (key: Key, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 16) =>
    add(key, new THREE.CylinderGeometry(rt, rb, h, seg), at(x, y, z));
  const S = (key: Key, r: number, x: number, y: number, z: number) =>
    add(key, new THREE.SphereGeometry(r, 16, 10), at(x, y, z));

  const worldUV = (geo: THREE.BufferGeometry, size: number) => {
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i));
      const ay = Math.abs(n.getY(i));
      const az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / size, p.getZ(i) / size);
      else if (ax >= az) uv.setXY(i, p.getZ(i) / size, p.getY(i) / size);
      else uv.setXY(i, p.getX(i) / size, p.getY(i) / size);
    }
    uv.needsUpdate = true;
  };

  const glassWall = (
    a0: number, a1: number, y0: number, y1: number, fixed: number,
    axis: 'x' | 'z', spacing: number, frame = true
  ) => {
    const len = a1 - a0;
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const c = (a0 + a1) / 2;
    const place = (w: number, d: number, along: number, y: number, hh: number, key: Key) =>
      axis === 'x' ? B(key, w, hh, d, along, y, fixed) : B(key, d, hh, w, fixed, y, along);
    place(len, 0.03, c, cy, h, 'glass');
    if (!frame) {
      place(len, 0.06, c, y1 + 0.03, 0.05, 'bronze');
      return;
    }
    const n = Math.max(1, Math.round(len / spacing));
    for (let i = 0; i <= n; i++) place(0.07, 0.12, a0 + (i * len) / n, cy, h, 'bronze');
    place(len, 0.14, c, y0 + 0.04, 0.08, 'bronze');
    place(len, 0.14, c, y1 - 0.04, 0.08, 'bronze');
  };

  // =====================================================================
  // Site: terrace with a recessed pool
  // =====================================================================
  const TOP = 0.5;
  B('paving', 22, 0.5, 12.3, 0, 0.25, -1.85);
  B('paving', 22, 0.5, 0.9, 0, 0.25, 8.75);
  B('paving', 3.3, 0.5, 4, -9.35, 0.25, 6.3);
  B('paving', 6.3, 0.5, 4, 7.85, 0.25, 6.3);
  B('paving', 5, 0.33, 0.35, 7.6, 0.165, 9.375); // steps
  B('paving', 5, 0.17, 0.35, 7.6, 0.085, 9.725);
  for (let i = 0; i < 4; i++) B('paving', 1.1, 0.04, 0.55, 7.6 + (i % 2 ? 0.3 : -0.3), 0.02, 10.6 + i * 1.0);
  // Pool basin + coping
  B('poolTile', 12.4, 0.1, 4, -1.5, 0.05, 6.3);
  B('poolTile', 12.4, 0.45, 0.05, -1.5, 0.27, 4.325);
  B('poolTile', 12.4, 0.45, 0.05, -1.5, 0.27, 8.275);
  B('poolTile', 0.05, 0.45, 4, -7.675, 0.27, 6.3);
  B('poolTile', 0.05, 0.45, 4, 4.675, 0.27, 6.3);
  B('coping', 13, 0.06, 0.3, -1.5, 0.53, 4.15);
  B('coping', 13, 0.06, 0.3, -1.5, 0.53, 8.45);
  B('coping', 0.3, 0.06, 4, -7.85, 0.53, 6.3);
  B('coping', 0.3, 0.06, 4, 4.85, 0.53, 6.3);

  // =====================================================================
  // Ground floor  (x -8..4, z -6..2)
  // =====================================================================
  const GF0 = TOP;
  const GF1 = TOP + 3.4;
  const GFH = GF1 - GF0;
  const GFm = (GF0 + GF1) / 2;
  B('stone', 0.6, 4.7, 10, -8.3, TOP + 2.35, -1.5); // stacked-stone feature wall through both levels
  B('plaster', 12.2, GFH, 0.3, -2.1, GFm, -6.05); // end tucked inside the stone wall
  B('plasterIn', 11.7, GFH, 0.02, -2, GFm, -5.89);
  B('plasterIn', 0.2, GFH, 3, -3, GFm, -4.4); // partition
  B('furnDark', 0.04, 0.85, 1.6, -2.88, GF0 + 1.55, -4.4); // TV
  B('oak', 11.8, 0.04, 7.8, -2, GF0 + 0.02, -2);
  B('plasterIn', 11.8, 0.04, 7.8, -2, GF1 - 0.02, -2);
  for (const x of [-6.8, -4.6, -2.2, 0, 2.2])
    for (const z of [-4.4, -1.4]) C('lamp', 0.07, 0.07, 0.02, x, GF1 - 0.05, z);
  // Living
  B('rug', 3.4, 0.01, 2.4, -5.5, GF0 + 0.045, -2.3);
  B('fabric', 3, 0.42, 0.95, -5.5, GF0 + 0.21, -3.6);
  B('fabric', 3, 0.45, 0.22, -5.5, GF0 + 0.62, -3.97);
  B('fabric', 0.95, 0.42, 1.6, -6.55, GF0 + 0.21, -2.4);
  B('fabric', 0.85, 0.42, 0.85, -4, GF0 + 0.21, -1.3);
  B('fabric', 0.85, 0.42, 0.2, -4, GF0 + 0.62, -0.98);
  B('furnDark', 1.2, 0.32, 0.7, -5.4, GF0 + 0.16, -2.3);
  C('bronze', 0.015, 0.015, 1.6, -7.4, GF0 + 0.8, -4.3, 6);
  C('shade', 0.2, 0.26, 0.3, -7.4, GF0 + 1.65, -4.3);
  // Dining
  B('oakDark', 2.2, 0.05, 1, -1.3, GF0 + 0.75, -1.2);
  B('oakDark', 0.08, 0.72, 0.85, -2.25, GF0 + 0.37, -1.2);
  B('oakDark', 0.08, 0.72, 0.85, -0.35, GF0 + 0.37, -1.2);
  for (const x of [-2, -1.3, -0.6])
    for (const s of [-1, 1]) {
      B('fabric', 0.46, 0.06, 0.46, x, GF0 + 0.46, -1.2 + s * 0.75);
      B('fabric', 0.46, 0.5, 0.05, x, GF0 + 0.74, -1.2 + s * 0.98);
      B('bronze', 0.4, 0.43, 0.03, x, GF0 + 0.22, -1.2 + s * 0.75);
    }
  for (const x of [-2, -1.3, -0.6]) {
    B('bronze', 0.01, 0.75, 0.01, x, GF1 - 0.42, -1.2);
    S('lamp', 0.11, x, GF1 - 0.9, -1.2);
  }
  // Kitchen
  B('counter', 2.6, 0.06, 1.05, 2.2, GF0 + 0.93, -2.3);
  B('furnDark', 2.5, 0.9, 0.95, 2.2, GF0 + 0.45, -2.3);
  B('furnDark', 2.25, 0.9, 0.6, 1.7, GF0 + 0.45, -5.55);
  B('counter', 2.25, 0.05, 0.62, 1.7, GF0 + 0.92, -5.55);
  B('oakDark', 1.1, 2.6, 0.62, 3.4, GF0 + 1.3, -5.55);
  for (const x of [1.4, 2.2, 3]) {
    C('bronze', 0.02, 0.02, 0.7, x, GF0 + 0.35, -1.55, 6);
    C('furnDark', 0.18, 0.18, 0.05, x, GF0 + 0.72, -1.55);
  }
  // Plant
  C('pot', 0.25, 0.2, 0.5, -7.35, GF0 + 0.25, 1.15);
  // Glazing + sheer curtains
  glassWall(-8, 4, GF0, GF1, 2, 'x', 2.4);
  glassWall(-6, 2, GF0, GF1, 4, 'z', 2);
  B('curtain', 0.03, GFH - 0.15, 1.5, 3.82, GFm, -5.1);
  B('curtain', 0.03, GFH - 0.15, 1.2, 3.82, GFm, 1.2);
  B('curtain', 1.3, GFH - 0.15, 0.03, -7.2, GFm, 1.82);
  // Slab, timber soffit and exterior downlights
  B('concrete', 14.5, 0.38, 10, -1.6, GF1 + 0.19, -1.6);
  B('wood', 14.4, 0.03, 1.36, -1.6, GF1 - 0.015, 2.7);
  B('wood', 1.62, 0.03, 8.6, 4.84, GF1 - 0.015, -1.9);
  for (const x of [-6.5, -3.5, -0.5, 2.5]) C('lamp', 0.06, 0.06, 0.02, x, GF1 - 0.04, 2.75);

  // =====================================================================
  // Upper floor  (cantilever x -4..9, z -5..1.5)
  // =====================================================================
  const UF0 = GF1 + 0.38;
  const UF1 = UF0 + 3.1;
  const UFb = UF0 + 0.3;
  const UFH = UF1 - UFb;
  const UFm = UFb + UFH / 2;
  B('concrete', 13, 0.3, 6.5, 2.5, UF0 + 0.15, -1.75);
  B('plaster', 12.8, UFH, 0.3, 2.6, UFm, -5); // end tucked inside the timber box
  B('plasterIn', 7.8, UFH, 0.02, 4.9, UFm, -4.84);
  B('oak', 7.8, 0.02, 6.1, 4.9, UFb + 0.01, -1.75);
  B('plasterIn', 7.8, 0.03, 6.2, 4.9, UF1 - 0.02, -1.75);
  // Timber-wrapped bedroom block
  B('wood', 5, UFH, 0.3, -1.5, UFm, 1.35);
  B('wood', 0.3, UFH, 6.7, -3.85, UFm, -1.85); // wraps past the back wall
  B('plasterIn', 0.2, UFH, 6.2, 1, UFm, -1.75);
  // Slot window: warm-lit panel set in a bronze frame proud of the timber
  // (nothing is coplanar with the wood face, so no depth flicker).
  {
    const sh = UFH - 0.6;
    B('lampDim', 0.44, sh, 0.02, -3.45, UFm, 1.52);
    B('glass', 0.44, sh, 0.01, -3.45, UFm, 1.545);
    B('bronze', 0.56, 0.06, 0.08, -3.45, UFm + sh / 2 + 0.03, 1.54);
    B('bronze', 0.56, 0.06, 0.08, -3.45, UFm - sh / 2 - 0.03, 1.54);
    B('bronze', 0.06, sh, 0.08, -3.7, UFm, 1.54);
    B('bronze', 0.06, sh, 0.08, -3.2, UFm, 1.54);
  }
  // Master suite
  B('oakDark', 2.6, 0.8, 0.08, 5, UFb + 0.4, -4.75); // headboard
  B('fabric', 2, 0.5, 2.2, 5, UFb + 0.25, -3.6);
  B('fabric', 0.6, 0.15, 0.35, 4.5, UFb + 0.57, -4.45);
  B('fabric', 0.6, 0.15, 0.35, 5.5, UFb + 0.57, -4.45);
  for (const x of [3.4, 6.6]) {
    B('furnDark', 0.5, 0.5, 0.45, x, UFb + 0.25, -4.5);
    C('shade', 0.12, 0.15, 0.22, x, UFb + 0.66, -4.5);
  }
  B('fabric', 0.85, 0.42, 0.85, 7.9, UFb + 0.21, -0.6);
  C('pot', 0.22, 0.18, 0.45, 7.9, UFb + 0.22, -4.15);
  for (const x of [2.5, 5, 7.5]) for (const z of [-3.5, -0.5]) C('lamp', 0.06, 0.06, 0.02, x, UF1 - 0.05, z);
  glassWall(1, 8.85, UFb, UF1, 1.35, 'x', 1.95);
  glassWall(-4.85, 1.35, UFb, UF1, 8.85, 'z', 2.05);
  B('curtain', 0.03, UFH - 0.1, 1.2, 8.62, UFm, -4.1);
  // Roof, timber soffit, downlights
  B('concrete', 14.4, 0.32, 8, 2.5, UF1 + 0.16, -1.5);
  B('wood', 14.2, 0.03, 1.1, 2.5, UF1 - 0.015, 1.95);
  for (const x of [-2.5, 0.5, 3.5, 6.5]) C('lamp', 0.06, 0.06, 0.02, x, UF1 - 0.04, 2);
  // Steel column under the cantilever
  B('bronze', 0.2, UF0 - TOP, 0.2, 8.4, (TOP + UF0) / 2, 1.1);
  // Roof terrace on the ground-floor slab
  glassWall(-8.7, 1, UF0, UF0 + 1.05, 3.3, 'x', 0, false);
  glassWall(-6.5, 3.3, UF0, UF0 + 1.05, -8.7, 'z', 0, false);
  for (const x of [-6.5, -5.2]) {
    B('fabric', 0.7, 0.4, 0.7, x, UF0 + 0.2, 2.2);
    B('fabric', 0.7, 0.4, 0.15, x, UF0 + 0.55, 1.9);
  }

  // =====================================================================
  // Pool deck & garden furniture
  // =====================================================================
  B('wood', 5.6, 0.05, 3.6, 7.75, TOP + 0.025, 6.3);
  for (const z of [5.3, 7.2]) {
    B('fabric', 1.9, 0.1, 0.7, 8.2, TOP + 0.36, z);
    add('fabric', new THREE.BoxGeometry(0.75, 0.1, 0.7), at(6.95, TOP + 0.6, z, 0, 0, -0.6));
    B('bronze', 1.85, 0.3, 0.04, 7.9, TOP + 0.2, z - 0.3);
    B('bronze', 1.85, 0.3, 0.04, 7.9, TOP + 0.2, z + 0.3);
  }
  C('bronze', 0.03, 0.03, 2.4, 9.6, TOP + 1.2, 6.25, 8);
  C('fabric', 0.04, 0.2, 1.5, 9.6, TOP + 1.9, 6.25, 12);
  // Hedges and bollards
  B('hedge', 22, 1.2, 0.8, 0, TOP + 0.6, -7.55);
  B('hedge', 0.8, 1.2, 10.6, -10.55, TOP + 0.6, -1.7);
  for (let i = 0; i < 6; i++) {
    const x = -9.5 + i * 2.6;
    B('bronze', 0.1, 0.55, 0.1, x, 0.275, 9.75);
    B('lampDim', 0.11, 0.05, 0.11, x, 0.53, 9.75);
  }

  // =====================================================================
  // Trees: trunks/branches + instanced leaf clusters
  // =====================================================================
  const cards: THREE.Matrix4[] = [];
  const cardColors: THREE.Color[] = [];
  const cardCenters: number[] = [];
  let tint = new THREE.Color(1, 1, 1);
  const addCard = (p: THREE.Vector3, center: THREE.Vector3, size: number) => {
    cards.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, Math.PI), rand(0, Math.PI), rand(0, Math.PI))),
        new THREE.Vector3(size, size, size)
      )
    );
    const v = rand(0.78, 1.08);
    cardColors.push(tint.clone().multiplyScalar(v));
    cardCenters.push(center.x, center.y, center.z);
  };
  const randDir = () => {
    const a = rand(0, Math.PI * 2);
    const y = rand(-1, 1);
    const k = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k);
  };
  const branch = (x: number, y: number, z: number, len: number, r: number, yaw: number, tilt: number) => {
    const g = new THREE.CylinderGeometry(r * 0.45, r, len, 7);
    g.translate(0, len / 2, 0);
    const m = new THREE.Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new THREE.Matrix4().makeRotationY(yaw))
      .multiply(new THREE.Matrix4().makeRotationZ(-tilt));
    add('bark', g, m);
  };
  // Solid, lumpy foliage volume inside each canopy so it never looks see-through.
  const blob = (c: THREE.Vector3, rx: number, ry: number, rz: number, taper = 0) => {
    const base = new THREE.IcosahedronGeometry(1, 3);
    base.deleteAttribute('normal');
    base.deleteAttribute('uv');
    const g = mergeVertices(base);
    base.dispose();
    const p = g.attributes.position;
    const seed = rand(0, 10);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const n = 1 + 0.13 * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed) + 0.08 * Math.sin(z * 5.3 + x * 2.1 + seed);
      const t = 1 - taper * Math.pow(Math.max(0, y), 1.5);
      p.setXYZ(i, c.x + x * rx * n * t, c.y + y * ry * n, c.z + z * rz * n * t);
    }
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
    add('canopy', g, new THREE.Matrix4());
  };

  const broadleaf = (x: number, z: number, h: number, r: number) => {
    tint = new THREE.Color().setHSL(rand(0.2, 0.26), 0.25, 0.85);
    const th = h * 0.4;
    branch(x, 0, z, th + 0.8, 0.24, 0, 0);
    const center = new THREE.Vector3(x, th + r * 0.55, z);
    const clumps: { c: THREE.Vector3; r: number }[] = [];
    const n = 5 + Math.floor(rand(0, 3));
    for (let i = 0; i < n; i++) {
      const yaw = (i / n) * Math.PI * 2 + rand(-0.35, 0.35);
      const tilt = rand(0.55, 0.95);
      const len = r * rand(0.55, 0.8);
      branch(x, th, z, len, 0.1, yaw, tilt);
      const d = Math.sin(tilt) * len;
      clumps.push({
        c: new THREE.Vector3(x + Math.cos(yaw) * d, th + Math.cos(tilt) * len + r * 0.2, z - Math.sin(yaw) * d),
        r: r * rand(0.48, 0.62),
      });
    }
    clumps.push({ c: new THREE.Vector3(x, th + r * 0.85, z), r: r * 0.62 });
    for (const { c, r: cr } of clumps) {
      blob(c, cr * 0.8, cr * 0.68, cr * 0.8);
      const count = Math.round(cr * cr * 42);
      for (let i = 0; i < count; i++) {
        const d = randDir();
        d.y *= 0.85;
        addCard(c.clone().addScaledVector(d, cr * rand(0.72, 1.05)), center, rand(0.7, 1.1));
      }
    }
  };

  const cypress = (x: number, z: number, h: number, r: number) => {
    tint = new THREE.Color().setHSL(rand(0.24, 0.3), 0.3, 0.7);
    branch(x, 0, z, 1.4, 0.16, 0, 0);
    const base = 0.8;
    blob(new THREE.Vector3(x, base + h * 0.5, z), r * 0.85, h * 0.5, r * 0.85, 0.55);
    const count = Math.round(h * 48);
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const yn = 2 * t - 1;
      const profile = Math.sqrt(Math.max(0, 1 - yn * yn)) * (1 - 0.55 * Math.pow(Math.max(0, yn), 1.5));
      const a = rand(0, Math.PI * 2);
      const d = r * profile * rand(0.85, 1.12);
      const y = base + t * h;
      addCard(
        new THREE.Vector3(x + Math.cos(a) * d, y, z + Math.sin(a) * d),
        new THREE.Vector3(x, y - r * 0.4, z),
        rand(0.55, 0.8)
      );
    }
  };

  const shrub = (x: number, y: number, z: number, s: number) => {
    tint = new THREE.Color().setHSL(rand(0.2, 0.28), 0.25, 0.85);
    const c = new THREE.Vector3(x, y + 0.35 * s, z);
    blob(c, 0.42 * s, 0.32 * s, 0.42 * s);
    for (let i = 0; i < 24; i++) {
      const d = randDir();
      d.y = Math.abs(d.y) * 0.8;
      addCard(c.clone().add(new THREE.Vector3(d.x * 0.45 * s, d.y * 0.38 * s, d.z * 0.45 * s)), c, rand(0.35, 0.5) * s);
    }
  };

  cypress(-13, -9, 9, 0.95);
  cypress(-11.6, -10.5, 7.5, 0.85);
  cypress(12.6, -9.2, 10, 1.05);
  cypress(14.2, -7, 8, 0.9);
  broadleaf(-15.5, 3, 6.5, 2.6);
  broadleaf(15.5, 4.5, 6, 2.4);
  broadleaf(3, -12.5, 8, 3.3);
  broadleaf(-4.5, -13, 7, 2.9);
  for (let z = 4.8; z <= 8; z += 1.05) shrub(-10.2, TOP, z, 1.1);
  for (let x = -9.8; x <= 3; x += 2.6) shrub(x + 1.3, 0, 10.2, 1);
  // Indoor plants: leaves reach about 0.8 * size from the pot, so keep that much
  // clearance or they poke through the curtains and glass.
  shrub(-7.35, GF0 + 0.45, 1.15, 0.75);
  shrub(7.9, UFb + 0.4, -4.15, 0.75);

  const leafGeo = track(new THREE.PlaneGeometry(1, 1));
  leafGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(cardCenters), 3));
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, cards.length);
  cards.forEach((m, i) => {
    leaves.setMatrixAt(i, m);
    leaves.setColorAt(i, cardColors[i]);
  });
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  scene.add(leaves);

  // ---------- Build merged meshes ----------
  const villa = new THREE.Group();
  const site = new THREE.Group();
  scene.add(villa, site);
  const siteKeys = new Set<Key>(['bark', 'hedge', 'canopy']);
  buckets.forEach((geos, key) => {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    track(merged);
    const size = tile[key];
    if (size) worldUV(merged, size);
    const mesh = new THREE.Mesh(merged, key === 'glass' ? glassMat : M[key]);
    mesh.castShadow = !noShadow.has(key);
    mesh.receiveShadow = key !== 'lamp' && key !== 'lampDim';
    if (key === 'glass' || key === 'curtain') mesh.renderOrder = 2;
    (siteKeys.has(key) ? site : villa).add(mesh);
  });

  // ---------- House name plate: charcoal panel on stand-offs, brass letters, warm backlight ----------
  {
    const PW = 3.3;
    const PH = 0.95;
    const px = -1.15;
    const py = UFm + 0.15;
    const wallZ = 1.5;
    const makeTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
      const el = document.createElement('canvas');
      el.width = w;
      el.height = h;
      draw(el.getContext('2d')!, w, h);
      const t = track(new THREE.CanvasTexture(el));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      t.generateMipmaps = true;
      return t;
    };

    // Soft warm glow cast on the timber from LEDs hidden behind the plate.
    const glowTex = makeTex(512, 256, (c, w, h) => {
      c.filter = 'blur(28px)';
      c.fillStyle = 'rgba(255,170,90,0.9)';
      c.fillRect(w * 0.16, h * 0.24, w * 0.68, h * 0.52);
    });
    const glow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(PW * 1.45, PH * 2)),
      track(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.75,
        })
      )
    );
    glow.position.set(px, py, wallZ + 0.02);
    glow.renderOrder = 4;

    // The plate itself: anodised charcoal with a fine brass edge.
    const plateMat = track(new THREE.MeshStandardMaterial({ color: '#1b1a19', metalness: 0.55, roughness: 0.38 }));
    const plateMesh = new THREE.Mesh(track(new THREE.BoxGeometry(PW, PH, 0.04)), plateMat);
    plateMesh.position.set(px, py, wallZ + 0.1);
    plateMesh.castShadow = true;
    const standoffGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10));
    const standoffMat = track(new THREE.MeshStandardMaterial({ color: '#b8925a', metalness: 0.9, roughness: 0.3 }));
    for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const so = new THREE.Mesh(standoffGeo, standoffMat);
      so.rotation.x = Math.PI / 2;
      so.position.set(px + dx * (PW / 2 - 0.12), py + dy * (PH / 2 - 0.1), wallZ + 0.04);
      villa.add(so);
    }

    // Letter face: crisp brass type rendered at high resolution.
    const faceTex = makeTex(2048, 556, (c, w, h) => {
      const brass = c.createLinearGradient(0, 0, 0, h);
      brass.addColorStop(0, '#f7e2b8');
      brass.addColorStop(0.5, '#e0b471');
      brass.addColorStop(1, '#c08d52');
      c.strokeStyle = brass;
      c.lineWidth = 6;
      c.strokeRect(26, 26, w - 52, h - 52);
      c.lineWidth = 2;
      c.strokeRect(44, 44, w - 88, h - 88);
      c.fillStyle = brass;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      // Largest size that still fits comfortably inside the inner border.
      const title = 'PAVAN\u2019S VILLA';
      const ctx = c as CanvasRenderingContext2D & { letterSpacing: string };
      let size = 240;
      do {
        size -= 6;
        c.font = `700 ${size}px Georgia, "Times New Roman", serif`;
        ctx.letterSpacing = `${Math.round(size * 0.08)}px`;
      } while (c.measureText(title).width > w * 0.84 && size > 60);
      c.fillText(title, w / 2 + size * 0.04, h / 2 - 34);
      c.font = '600 54px Georgia, "Times New Roman", serif';
      (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '30px';
      c.fillText('EST. 2026', w / 2 + 15, h / 2 + 150);
      c.fillRect(w / 2 - 360, h / 2 + 148, 170, 4);
      c.fillRect(w / 2 + 200, h / 2 + 148, 170, 4);
    });
    const face = new THREE.Mesh(
      track(new THREE.PlaneGeometry(PW, PH)),
      track(
        new THREE.MeshBasicMaterial({
          map: faceTex,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          color: new THREE.Color(1, 1, 1),
        })
      )
    );
    face.position.set(px, py, wallZ + 0.121);
    face.renderOrder = 5;

    villa.add(glow, plateMesh, face);
    // Small warm wash so the timber around the plate reads as gently lit.
    const plateLight = new THREE.PointLight('#ffb36b', 2, 4, 2);
    plateLight.position.set(px, py - 0.6, wallZ + 0.9);
    villa.add(plateLight);
    interiorLights.push({ light: plateLight, base: 2 });
  }

  // ---------- Bedroom wall clock (live IST time) ----------
  // Walnut rim, cream face with brass markers, slim hands and a sweeping brass second hand,
  // hung centred above the bed on the master bedroom's back wall, the focal point through the glass.
  const clock = new THREE.Group();
  {
    const R = 0.45; // statement size; kept below the ceiling line so it shows from outside
    const faceTex = (() => {
      const el = document.createElement('canvas');
      el.width = el.height = 512;
      const c = el.getContext('2d')!;
      const m = 256;
      const face = c.createRadialGradient(m, m * 0.8, 40, m, m, m);
      face.addColorStop(0, '#f8f3ea');
      face.addColorStop(1, '#e9e0d0');
      c.fillStyle = face;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const hour = i % 5 === 0;
        const r0 = hour ? (i % 15 === 0 ? 176 : 188) : 212;
        const r1 = 228;
        c.strokeStyle = hour ? '#9a733c' : 'rgba(60,50,40,0.4)';
        c.lineWidth = hour ? (i % 15 === 0 ? 16 : 10) : 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(m + Math.sin(a) * r0, m - Math.cos(a) * r0);
        c.lineTo(m + Math.sin(a) * r1, m - Math.cos(a) * r1);
        c.stroke();
      }
      c.fillStyle = 'rgba(80,65,50,0.55)';
      c.font = '600 22px Georgia, "Times New Roman", serif';
      c.textAlign = 'center';
      (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '6px';
      c.fillText('IST', m + 3, m + 92);
      const t = track(new THREE.CanvasTexture(el));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      return t;
    })();
    const walnut = track(new THREE.MeshStandardMaterial({ color: '#5b3b25', roughness: 0.45, metalness: 0.05 }));
    const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(R, R, 0.08, 72)), walnut);
    rim.rotation.x = Math.PI / 2;
    rim.position.z = 0.04;
    const face = new THREE.Mesh(
      track(new THREE.CircleGeometry(R * 0.9, 64)),
      track(
        new THREE.MeshStandardMaterial({
          map: faceTex,
          roughness: 0.7,
          emissive: '#ffffff',
          emissiveMap: faceTex,
          emissiveIntensity: 0.22,
        })
      )
    );
    face.position.z = 0.0815;
    const handMat = track(new THREE.MeshStandardMaterial({ color: '#1e1c1a', roughness: 0.45, metalness: 0.3 }));
    const brass = track(new THREE.MeshStandardMaterial({ color: '#b8925a', roughness: 0.3, metalness: 0.9 }));
    // Each hand is built pointing at 12 with its pivot at the centre.
    const hand = (len: number, width: number, tail: number, z: number, mat: THREE.Material) => {
      const g = new THREE.BoxGeometry(width, len + tail, 0.006);
      g.translate(0, (len - tail) / 2, 0);
      const mesh = new THREE.Mesh(track(g), mat);
      mesh.position.z = z;
      return mesh;
    };
    const hourHand = hand(R * 0.52, 0.05, 0.06, 0.088, handMat);
    const minuteHand = hand(R * 0.76, 0.032, 0.07, 0.095, handMat);
    const secondHand = hand(R * 0.8, 0.012, 0.14, 0.102, brass);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 24)), brass);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.11;
    clock.add(rim, face, hourHand, minuteHand, secondHand, cap);
    rim.castShadow = true;
    clock.position.set(5, UFb + 1.33, -4.83); // centred above the bed
    clock.userData.hands = { hourHand, minuteHand, secondHand };
    villa.add(clock);
  }
  // Same moment the sky shows (including a ?time= preview), advancing in real time.
  const clockOffsetMs = currentSkyDate().getTime() - Date.now();
  const updateClock = () => {
    const ist = new Date(Date.now() + clockOffsetMs + IST_OFFSET_MS);
    const s = ist.getUTCSeconds() + ist.getUTCMilliseconds() / 1000;
    const m = ist.getUTCMinutes() + s / 60;
    const h = (ist.getUTCHours() % 12) + m / 60;
    const { hourHand, minuteHand, secondHand } = clock.userData.hands as Record<string, THREE.Mesh>;
    hourHand.rotation.z = -(h / 12) * Math.PI * 2;
    minuteHand.rotation.z = -(m / 60) * Math.PI * 2;
    secondHand.rotation.z = -(s / 60) * Math.PI * 2;
  };
  updateClock();

  // ---------- Light switch beside the name plate (click to boost the warm lights) ----------
  const SW_X = 0.78;
  const SW_Y = UFm + 0.15;
  const SW_Z = 1.5;
  const brushedBrass = track(new THREE.MeshStandardMaterial({ color: '#b8925a', metalness: 0.9, roughness: 0.32 }));
  const rockerMat = track(
    new THREE.MeshStandardMaterial({ color: '#23211f', metalness: 0.3, roughness: 0.42, emissive: '#ffb46b', emissiveIntensity: 0 })
  );
  const ledMat = track(new THREE.MeshBasicMaterial({ color: '#5a3a1a' }));
  const switchPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.44, 0.025)), brushedBrass);
  switchPlate.position.set(SW_X, SW_Y, SW_Z + 0.0125);
  switchPlate.castShadow = true;
  const rocker = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.22, 0.035)), rockerMat);
  const rockerPivot = new THREE.Group();
  rockerPivot.position.set(SW_X, SW_Y + 0.02, SW_Z + 0.03);
  rockerPivot.add(rocker);
  const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.012, 0.004)), ledMat);
  led.position.set(SW_X, SW_Y - 0.165, SW_Z + 0.027);
  // Generous invisible hit area: the real-size switch is only a few pixels wide from afar.
  const switchHit = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.9, 0.3)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  switchHit.position.set(SW_X, SW_Y, SW_Z + 0.1);
  villa.add(switchPlate, rockerPivot, led, switchHit);

  const water = new THREE.Mesh(track(new THREE.PlaneGeometry(12.4, 4)), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(-1.5, 0.42, 6.3);
  water.renderOrder = 3;
  villa.add(water);

  const lawn = new THREE.Mesh(track(new THREE.PlaneGeometry(400, 400)), std({ map: tex.grass, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  scene.add(lawn);

  // ---------- Lighting: sun/moon + sky light (set by applySky), warm 2700K interiors ----------
  const hemi = new THREE.HemisphereLight('#a9bde6', '#4f4632', 1.15);
  scene.add(hemi);
  // Sun by day, moon by night: one shadow-casting light that follows the real sky.
  const sun = new THREE.DirectionalLight('#ffd6a8', 2.6);
  sun.position.set(-26, 17, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lowEnd ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, near: 1, far: 100 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  scene.add(sun);

  const warm = (x: number, y: number, z: number, intensity: number, dist: number) => {
    const l = new THREE.PointLight('#ffb978', intensity, dist, 2);
    l.position.set(x, y, z);
    villa.add(l);
    interiorLights.push({ light: l, base: intensity });
  };
  warm(-5.2, GF1 - 0.5, -2.6, 26, 12);
  warm(0.8, GF1 - 0.5, -2.6, 26, 12);
  warm(4.9, UF1 - 0.5, -2.4, 22, 10);
  warm(-1.5, GF1 - 0.3, 3.4, 5, 9); // soffit wash onto the terrace
  warm(4, UF1 - 0.3, 2.6, 4, 8);
  const poolLight = new THREE.PointLight('#5ccdf0', 5, 9, 2);
  poolLight.position.set(-1.5, 0.3, 6.3);
  villa.add(poolLight);

  // ---------- Warm-light level: time of day × the villa's light switch ----------
  let lastSky: SkyState | null = null;
  let boostTarget = opts.initialLightsOn ? 1 : 0;
  let boost = boostTarget; // animated 0..1
  const LAMP_BASE = M.lamp.color.clone();
  const applyLightLevels = () => {
    if (!lastSky) return;
    const b = boost * boost * (3 - 2 * boost); // ease in-out
    // Switch on: everything already lit gets ~80% brighter, plus a warm floor so it shows by day too.
    const level = lastSky.interior * (1 + 0.8 * b) + 0.55 * b;
    for (const { light, base } of interiorLights) light.intensity = base * level;
    poolLight.intensity = 5 * (1 + 0.5 * b);
    M.plasterIn.emissiveIntensity = 0.09 * level;
    M.shade.emissiveIntensity = 1.1 * Math.max(level, 0.7) + 0.5 * b;
    M.lamp.color.copy(LAMP_BASE).multiplyScalar(1 + 0.7 * b);
    ledMat.color.setRGB(0.35 + 0.65 * b, 0.23 + 0.45 * b, 0.1 + 0.15 * b);
    rockerPivot.rotation.x = THREE.MathUtils.lerp(-0.2, 0.2, b);
  };

  // ---------- Time of day (IST): sun, moon, stars, sky colours, interior glow ----------
  const NIGHT_MOON = new THREE.Color('#a9bcff');
  const applySky = () => {
    const date = currentSkyDate();
    const sky = getSkyState(date);
    opts.onSky?.(describeSky(date, sky.sunElevationDeg));
    const u = skyMat.uniforms;
    u.top.value.copy(sky.top);
    u.mid.value.copy(sky.mid);
    u.horizon.value.copy(sky.horizon);
    u.glow.value.copy(sky.glow);
    u.sunDir.value.copy(sky.sunDir);
    u.sunDisc.value = THREE.MathUtils.smoothstep(sky.sunElevationDeg, -1.5, 1);
    u.moonDir.value.copy(sky.moonSkyDir);
    u.moonPhase.value = sky.moonPhase;
    const moonUp = THREE.MathUtils.smoothstep(sky.moonElevationDeg, -1, 3);
    const dark = 1 - THREE.MathUtils.smoothstep(sky.sunElevationDeg, -6, 4);
    u.moonVis.value = moonUp * Math.max(dark, 0.25) * (sky.moonIllumination > 0.03 ? 1 : 0);
    u.stars.value = sky.stars;
    (scene.fog as THREE.Fog).color.copy(sky.horizon);

    hemi.color.copy(sky.hemiSky);
    hemi.groundColor.copy(sky.hemiGround);
    hemi.intensity = sky.hemiI;

    // Daytime: the sun. After sunset: moonlight (if the moon is up), else faint starlight.
    if (sky.sunElevationDeg > -3) {
      const dir = sky.sunDir.clone();
      if (dir.y < 0.06) dir.setY(0.06).normalize(); // keep shadows sane at the horizon
      sun.position.copy(dir.multiplyScalar(40));
      sun.color.copy(sky.sunColor);
      sun.intensity = sky.sunI;
    } else {
      const moonLit = moonUp * (0.12 + 0.5 * sky.moonIllumination);
      const dir = moonUp > 0 ? sky.moonDir.clone() : new THREE.Vector3(-0.3, 1, 0.4).normalize();
      if (dir.y < 0.15) dir.setY(0.15).normalize();
      sun.position.copy(dir.multiplyScalar(40));
      sun.color.copy(NIGHT_MOON);
      sun.intensity = Math.max(moonLit, 0.08);
    }

    lastSky = sky;
    applyLightLevels();
    renderer.toneMappingExposure = sky.exposure;
    scene.environmentIntensity = sky.env;

    rebuildEnvironment();
    renderer.shadowMap.needsUpdate = true;
  };
  applySky();
  const skyTimer = setInterval(applySky, 60_000);

  // ---------- Optional real model ----------
  let disposed = false;
  fetch('/models/villa.glb', { method: 'HEAD' })
    .then(async (res) => {
      const type = res.headers.get('content-type') || '';
      if (!res.ok || type.includes('text/html') || disposed) return;
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      new GLTFLoader().load('/models/villa.glb', (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        model.scale.setScalar(22 / Math.max(size.x, size.z));
        bounds.setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
        model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
        });
        villa.clear();
        villa.add(model);
        renderer.shadowMap.needsUpdate = true;
      });
    })
    .catch(() => {});

  // ---------- Camera & interaction ----------
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 700);
  camera.position.set(-18, 11.5, 28);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0.5, 3.4, 0.5);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.6;
  controls.minDistance = 20;
  controls.maxDistance = 55;
  controls.minPolarAngle = 0.75;
  controls.maxPolarAngle = 1.45;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.5;
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  const onStart = () => {
    controls.autoRotate = false;
    clearTimeout(resumeTimer);
    canvas.style.cursor = 'grabbing';
    opts.onInteract?.();
  };
  const onEnd = () => {
    canvas.style.cursor = 'grab';
    resumeTimer = setTimeout(() => (controls.autoRotate = !reduceMotion), 4000);
  };
  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);
  // Full frame rate while the user drags or zooms (plus the damping glide after); otherwise the
  // slow auto-rotation is drawn at ~30fps, which looks the same and halves the GPU work.
  let activeUntil = 0;
  const markActive = () => (activeUntil = performance.now() + 1500);
  controls.addEventListener('change', () => {
    if (!controls.autoRotate) markActive();
  });

  // ---------- Clicking the light switch ----------
  let audioCtx: AudioContext | null = null;
  const playClick = () => {
    try {
      const ctx = (audioCtx ??= new AudioContext());
      const len = Math.floor(ctx.sampleRate * 0.035);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 7);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 2600;
      band.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      src.connect(band).connect(gain).connect(ctx.destination);
      src.start();
    } catch {
      // Audio unavailable: the switch still works silently.
    }
  };
  const setLights = (on: boolean) => {
    const target = on ? 1 : 0;
    if (target === boostTarget) return;
    boostTarget = target;
    playClick();
    opts.onLightsChange?.(on);
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const hitsSwitch = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(switchHit, false).length > 0;
  };
  let downAt: { x: number; y: number; t: number } | null = null;
  let hovering = false;
  const onPointerDown = (e: PointerEvent) => {
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = downAt;
    downAt = null;
    // A click, not the end of a drag.
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
    if (hitsSwitch(e)) setLights(boostTarget === 0);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons) return;
    const over = hitsSwitch(e);
    if (over === hovering) return;
    hovering = over;
    canvas.style.cursor = over ? 'pointer' : 'grab';
    rockerMat.emissiveIntensity = over ? 0.35 : 0;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    camera.aspect = aspect;
    // Keep ~30m of scene visible horizontally regardless of the panel's shape.
    const halfH = Math.atan(15 / 37);
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / aspect)), 30, 60);
    // Push the villa toward the lower part of the frame, under the headline.
    camera.setViewOffset(w, h, 0, -h * 0.06, w, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ---------- Adaptive quality ----------
  // Watch the real frame rate for the first seconds; if the device struggles, step down
  // (sharpness first, then shadows) so dragging stays smooth instead of stuttering.
  let quality = 0;
  let sampleStart = 0;
  let sampleFrames = 0;
  const degrade = () => {
    quality++;
    if (quality === 1 && pixelRatio > 1) {
      pixelRatio = 1;
      renderer.setPixelRatio(1);
      resize();
    } else {
      quality = 2;
      renderer.shadowMap.enabled = false;
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => (x.needsUpdate = true));
      });
    }
  };
  const sampleQuality = (now: number) => {
    if (quality >= 2) return;
    if (!sampleStart) {
      sampleStart = now;
      sampleFrames = 0;
      return;
    }
    sampleFrames++;
    const span = now - sampleStart;
    if (span < 1500) return;
    const fps = (sampleFrames * 1000) / span;
    sampleStart = 0;
    if (fps < 40) degrade();
    else quality = 2; // runs fine: stop measuring
  };

  // ---------- Render loop ----------
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let lastDraw = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) {
      sampleStart = 0;
      last = now;
      return;
    }
    const animating = boost !== boostTarget || now < activeUntil;
    // Measure uncapped while sampling; afterwards cap idle drawing to ~30fps.
    if (quality >= 2 && !animating && now - lastDraw < 32) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    lastDraw = now;
    if (quality < 2) sampleQuality(now);
    skyMat.uniforms.time.value = now / 1000;
    updateClock();
    if (boost !== boostTarget) {
      boost = boostTarget > boost ? Math.min(boostTarget, boost + dt / 0.7) : Math.max(boostTarget, boost - dt / 0.7);
      applyLightLevels();
    }
    controls.update(dt);
    renderer.render(scene, camera);
  };
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(container);

  // If the GPU drops the context (driver reset, too many tabs), stop and let the gradient show.
  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    canvas.style.opacity = '0';
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  // Compile shaders without blocking the main thread, then start drawing.
  controls.update();
  renderer
    .compileAsync(scene, camera)
    .catch(() => {})
    .then(() => {
      if (disposed) return;
      renderer.render(scene, camera);
      opts.onReady?.();
      last = performance.now();
      raf = requestAnimationFrame(frame);
    });

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    audioCtx?.close().catch(() => {});
    clearTimeout(resumeTimer);
    clearInterval(skyTimer);
    envTex?.dispose();
    ro.disconnect();
    io.disconnect();
    controls.removeEventListener('start', onStart);
    controls.removeEventListener('end', onEnd);
    controls.dispose();
    leaves.dispose();
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  return { dispose, setLights };
}
