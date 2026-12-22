import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Renders a slowly rotating, physically lit modern villa at dusk into `container`.
 * If a real model exists at /models/villa.glb it is loaded in place of the built-in villa.
 * Returns a cleanup function that stops rendering and frees GPU resources.
 */
export function createVillaScene(
  container: HTMLElement,
  opts: { onReady?: () => void } = {}
): () => void {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color('#3b3770');
  scene.fog = new THREE.Fog(HORIZON, 30, 115);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 600);
  const target = new THREE.Vector3(1, 6.2, 1);

  const disposables: { dispose: () => void }[] = [pmrem, envTex];
  const track = <T extends { dispose: () => void }>(o: T) => {
    disposables.push(o);
    return o;
  };

  // ---------- Procedural textures ----------
  const makeTexture = (
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    repeat: [number, number] = [1, 1],
    color = true
  ) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = track(new THREE.CanvasTexture(c));
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };

  const noise = (ctx: CanvasRenderingContext2D, w: number, h: number, base: string, amt: number, n = 6000) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = Math.random() * amt * 2 - amt;
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  };

  const plasterTex = makeTexture(256, 256, (c, w, h) => noise(c, w, h, '#ebe7df', 0.05), [3, 2]);
  const concreteTex = makeTexture(256, 256, (c, w, h) => noise(c, w, h, '#5f6166', 0.08), [4, 2]);
  const lawnTex = makeTexture(
    256,
    256,
    (c, w, h) => noise(c, w, h, '#2a4a2c', 0.12, 14000),
    [60, 60]
  );
  const stoneTex = makeTexture(
    256,
    256,
    (c, w, h) => {
      noise(c, w, h, '#aba497', 0.06);
      c.strokeStyle = 'rgba(80,70,60,0.35)';
      c.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        c.beginPath();
        c.moveTo(0, (i * h) / 4);
        c.lineTo(w, (i * h) / 4);
        c.stroke();
        c.beginPath();
        c.moveTo((i * w) / 2, 0);
        c.lineTo((i * w) / 2, h);
        c.stroke();
      }
    },
    [6, 5]
  );
  const woodTex = makeTexture(
    512,
    512,
    (c, w, h) => {
      const plank = h / 16;
      for (let i = 0; i < 16; i++) {
        const l = 30 + Math.random() * 10;
        c.fillStyle = `hsl(24, 42%, ${l}%)`;
        c.fillRect(0, i * plank, w, plank);
        for (let g = 0; g < 14; g++) {
          c.strokeStyle = `rgba(40,20,8,${0.08 + Math.random() * 0.12})`;
          c.lineWidth = 1;
          c.beginPath();
          const y = i * plank + Math.random() * plank;
          c.moveTo(0, y);
          c.bezierCurveTo(w * 0.3, y + 2, w * 0.6, y - 2, w, y + Math.random() * 3);
          c.stroke();
        }
        c.fillStyle = 'rgba(20,10,4,0.55)';
        c.fillRect(0, i * plank, w, 2);
      }
    },
    [2, 1]
  );
  const interiorTex = makeTexture(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff1d6');
    g.addColorStop(1, '#d99a5b');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // Soft wall-washer pools of light
    for (let i = 0; i < 5; i++) {
      const x = ((i + 0.5) * w) / 5;
      const r = c.createRadialGradient(x, 0, 2, x, 0, h * 0.9);
      r.addColorStop(0, 'rgba(255,255,240,0.9)');
      r.addColorStop(1, 'rgba(255,255,240,0)');
      c.fillStyle = r;
      c.fillRect(0, 0, w, h);
    }
  });

  // ---------- Materials ----------
  const M = {
    plaster: track(new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.9 })),
    concrete: track(new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.8 })),
    stone: track(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.75 })),
    wood: track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })),
    lawn: track(new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 1 })),
    metal: track(new THREE.MeshStandardMaterial({ color: '#1d1f23', roughness: 0.35, metalness: 0.9 })),
    glass: track(
      new THREE.MeshPhysicalMaterial({
        color: '#0d1a26',
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.28,
        envMapIntensity: 2.5,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        depthWrite: false,
      })
    ),
    interior: track(
      new THREE.MeshStandardMaterial({
        map: interiorTex,
        emissive: '#ffffff',
        emissiveMap: interiorTex,
        emissiveIntensity: 0.42,
        roughness: 1,
      })
    ),
    interiorFloor: track(new THREE.MeshStandardMaterial({ color: '#8a6a4f', roughness: 0.5 })),
    furniture: track(new THREE.MeshStandardMaterial({ color: '#2d2a28', roughness: 0.8 })),
    fabric: track(new THREE.MeshStandardMaterial({ color: '#d8d0c2', roughness: 0.95 })),
    led: track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(4) })),
    water: track(
      new THREE.MeshPhysicalMaterial({
        color: '#1fa9d6',
        emissive: '#0a86b8',
        emissiveIntensity: 1.1,
        roughness: 0.05,
        clearcoat: 1,
        envMapIntensity: 2,
      })
    ),
    hedge: track(new THREE.MeshStandardMaterial({ color: '#1c3320', roughness: 1 })),
    foliage: track(new THREE.MeshStandardMaterial({ color: '#16291a', roughness: 1 })),
    trunk: track(new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 1 })),
    bollard: track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(3) })),
  };

  const villa = new THREE.Group();
  scene.add(villa);

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = villa,
    shadows = true
  ) => {
    const g = track(new THREE.BoxGeometry(w, h, d));
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = shadows;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const glassWall = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    axis: 'x' | 'z' = 'x',
    spacing = 2
  ) => {
    const len = x1 - x0;
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const cx = (x0 + x1) / 2;
    const pane = axis === 'x' ? box(len, h, 0.04, M.glass, cx, cy, z, villa, false) : box(0.04, h, len, M.glass, z, cy, cx, villa, false);
    pane.renderOrder = 2;
    const n = Math.round(len / spacing);
    for (let i = 0; i <= n; i++) {
      const p = x0 + (i * len) / n;
      if (axis === 'x') box(0.07, h, 0.1, M.metal, p, cy, z);
      else box(0.1, h, 0.07, M.metal, z, cy, p);
    }
    if (axis === 'x') {
      box(len, 0.08, 0.12, M.metal, cx, y0 + 0.04, z);
      box(len, 0.08, 0.12, M.metal, cx, y1 - 0.04, z);
    } else {
      box(0.12, 0.08, len, M.metal, z, y0 + 0.04, cx);
      box(0.12, 0.08, len, M.metal, z, y1 - 0.04, cx);
    }
  };

  // ---------- Site ----------
  const lawnGeo = track(new THREE.PlaneGeometry(400, 400));
  const lawn = new THREE.Mesh(lawnGeo, M.lawn);
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Terrace plinth
  box(22, 0.5, 17, M.stone, 0, 0.25, 0.5);
  const TOP = 0.5;

  // ---------- Ground floor (x -8..4, z -6..2) ----------
  const GF0 = TOP;
  const GF1 = TOP + 3.4;
  box(0.35, GF1 - GF0, 8, M.plaster, -8, (GF0 + GF1) / 2, -2); // left wall
  box(12, GF1 - GF0, 0.35, M.plaster, -2, (GF0 + GF1) / 2, -6); // back wall
  box(11.6, 0.05, 7.6, M.interiorFloor, -2, GF0 + 0.03, -2, villa, false);
  // Warm lit interior surfaces
  const gfBack = new THREE.Mesh(track(new THREE.PlaneGeometry(11.6, 3.3)), M.interior);
  gfBack.position.set(-2, (GF0 + GF1) / 2, -5.8);
  villa.add(gfBack);
  const gfSide = new THREE.Mesh(track(new THREE.PlaneGeometry(7.6, 3.3)), M.interior);
  gfSide.position.set(-7.8, (GF0 + GF1) / 2, -2);
  gfSide.rotation.y = Math.PI / 2;
  villa.add(gfSide);
  // Furniture silhouettes
  box(3.2, 0.45, 1.0, M.fabric, -5, GF0 + 0.25, -3.2); // sofa seat
  box(3.2, 0.5, 0.25, M.fabric, -5, GF0 + 0.7, -3.7); // sofa back
  box(1.4, 0.35, 0.8, M.furniture, -5, GF0 + 0.2, -1.6); // coffee table
  box(3.0, 0.95, 1.0, M.furniture, 1, GF0 + 0.5, -3.6); // kitchen island
  box(2.2, 0.06, 1.0, M.furniture, -1.6, GF0 + 0.78, -0.6); // dining table
  // Glazing
  glassWall(-7.8, 4, GF0, GF1, 2);
  glassWall(-6, 2, GF0, GF1, 4, 'z');
  // Floor slab with deep overhang + LED cove
  box(14.5, 0.38, 10, M.concrete, -1.6, GF1 + 0.19, -1.6);
  box(14.3, 0.04, 0.06, M.led, -1.6, GF1 - 0.01, 3.3, villa, false);

  // ---------- Upper floor (cantilever x -4..9, z -5..1.5) ----------
  const UF0 = GF1 + 0.38;
  const UF1 = UF0 + 3.1;
  const UFH = UF1 - UF0;
  box(13, 0.3, 6.5, M.plaster, 2.5, UF0 + 0.15, -1.75); // floor
  box(13, UFH, 0.35, M.plaster, 2.5, UF0 + UFH / 2, -5); // back
  box(0.35, UFH, 6.5, M.plaster, -4, UF0 + UFH / 2, -1.75); // left
  box(0.35, UFH, 6.5, M.plaster, 9, UF0 + UFH / 2, -1.75); // right
  // Wood-clad bedroom block on the left of the facade
  box(5, UFH, 0.3, M.wood, -1.5, UF0 + UFH / 2, 1.5);
  for (let i = 0; i < 18; i++) box(0.06, UFH, 0.16, M.wood, -3.8 + i * 0.27, UF0 + UFH / 2, 1.72);
  // Glazed master suite
  const ufBack = new THREE.Mesh(track(new THREE.PlaneGeometry(7.8, UFH - 0.2)), M.interior);
  ufBack.position.set(5, UF0 + UFH / 2, -4.8);
  villa.add(ufBack);
  box(2.2, 0.55, 2.4, M.fabric, 6, UF0 + 0.55, -3.4); // bed
  glassWall(1, 8.8, UF0 + 0.3, UF1, 1.5, 'x', 1.95);
  // Glass balustrade terrace over ground floor roof
  glassWall(-7.8, 1, GF1 + 0.38, GF1 + 1.4, 3.2, 'x', 2.2);
  // Roof slab with LED cove
  box(14.4, 0.32, 8, M.concrete, 2.5, UF1 + 0.16, -1.5);
  box(14.2, 0.04, 0.06, M.led, 2.5, UF1 - 0.01, 2.45, villa, false);
  // Steel column under the cantilever
  box(0.22, GF1 + 0.38 - TOP, 0.22, M.metal, 8.4, (TOP + GF1 + 0.38) / 2, 1.1);

  // ---------- Pool & deck ----------
  box(12.4, 0.1, 4.6, M.stone, -1.5, TOP + 0.05, 6.3); // coping
  const water = box(11.8, 0.06, 4.0, M.water, -1.5, TOP + 0.09, 6.3, villa, false);
  water.castShadow = false;
  const deck = new THREE.Group();
  villa.add(deck);
  for (let i = 0; i < 22; i++) box(5.5, 0.06, 0.2, M.wood, 7.6, TOP + 0.04, 3.4 + i * 0.22, deck);
  // Sun loungers
  for (const z of [4.4, 6.6]) {
    box(1.9, 0.12, 0.7, M.fabric, 7.6, TOP + 0.38, z);
    const back = box(0.7, 0.1, 0.7, M.fabric, 6.4, TOP + 0.62, z);
    back.rotation.z = -0.7;
    box(1.8, 0.28, 0.05, M.metal, 7.6, TOP + 0.2, z - 0.32);
    box(1.8, 0.28, 0.05, M.metal, 7.6, TOP + 0.2, z + 0.32);
  }

  // ---------- Landscaping ----------
  box(22, 0.9, 0.7, M.hedge, 0, TOP + 0.45, -7.6); // rear hedge
  box(0.7, 0.9, 12, M.hedge, -10.6, TOP + 0.45, -1.5);
  // Garden bollards along the front edge
  for (let i = 0; i < 8; i++) {
    const x = -9.5 + i * 2.7;
    box(0.12, 0.6, 0.12, M.metal, x, TOP + 0.3, 8.85);
    box(0.13, 0.08, 0.13, M.bollard, x, TOP + 0.62, 8.85, villa, false);
  }

  const tree = (x: number, z: number, h: number, r: number, cypress = false) => {
    const g = new THREE.Group();
    const trunkH = cypress ? h * 0.15 : h * 0.4;
    box(0.25, trunkH, 0.25, M.trunk, 0, trunkH / 2, 0, g);
    const base = new THREE.IcosahedronGeometry(1, 5);
    base.deleteAttribute('normal');
    base.deleteAttribute('uv');
    const geo = track(mergeVertices(base));
    base.dispose();
    const pos = geo.attributes.position;
    const seed = Math.random() * 10;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Smooth, lumpy canopy: layered sine noise shared by coincident vertices.
      const s =
        1 +
        0.09 * Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 + seed) +
        0.05 * Math.sin(z * 7.3 + y * 5.1 + seed) +
        0.025 * Math.sin(x * 13 + z * 11 + seed);
      pos.setXYZ(i, x * s, y * s, z * s);
    }
    geo.computeVertexNormals();
    const crown = new THREE.Mesh(geo, M.foliage);
    crown.castShadow = true;
    if (cypress) {
      crown.scale.set(r, h * 0.5, r);
      crown.position.y = trunkH + h * 0.42;
    } else {
      crown.scale.set(r, r * 0.8, r);
      crown.position.y = trunkH + r * 0.6;
    }
    g.add(crown);
    g.position.set(x, 0, z);
    scene.add(g);
  };
  tree(-13, -9, 9, 0.9, true);
  tree(-11.5, -10.5, 7.5, 0.8, true);
  tree(12.5, -9, 10, 1, true);
  tree(-14, 4, 6, 2.6);
  tree(14.5, 5, 5.5, 2.3);
  tree(4, -11, 7, 3);

  // ---------- Sky dome ----------
  const skyGeo = track(new THREE.SphereGeometry(300, 32, 16));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color('#060a1c') },
        mid: { value: new THREE.Color('#1b2466') },
        horizon: { value: HORIZON },
        glow: { value: new THREE.Color('#c98a7a') },
      },
      vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 glow; varying vec3 vPos;
        void main(){
          float y = vPos.y;
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.25, y));
          c = mix(c, top, smoothstep(0.25, 0.75, y));
          float g = exp(-abs(y - 0.02) * 22.0) * smoothstep(-0.6, 0.6, dot(normalize(vPos.xz), normalize(vec2(-0.6, -1.0))));
          c += glow * g * 0.35;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // ---------- Lighting ----------
  scene.add(new THREE.HemisphereLight('#5a6cb0', '#1a1f18', 0.7));
  const moon = new THREE.DirectionalLight('#b3c2ff', 1.4);
  moon.position.set(-18, 26, 14);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -20;
  moon.shadow.camera.right = 20;
  moon.shadow.camera.top = 20;
  moon.shadow.camera.bottom = -20;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 4;
  scene.add(moon);

  const warm = (x: number, y: number, z: number, intensity: number, dist = 14) => {
    const l = new THREE.PointLight('#ffb46b', intensity, dist, 2);
    l.position.set(x, y, z);
    villa.add(l);
  };
  warm(-5, GF1 - 0.4, -2, 22);
  warm(0.5, GF1 - 0.4, -2, 22);
  warm(5, UF1 - 0.4, -2, 18);
  warm(-1.5, 3.0, 4.6, 12, 10); // spill onto terrace
  const poolLight = new THREE.PointLight('#43d0ff', 14, 12, 2);
  poolLight.position.set(-1.5, TOP + 0.6, 6.3);
  villa.add(poolLight);

  // ---------- Optional real model ----------
  let disposed = false;
  fetch('/models/villa.glb', { method: 'HEAD' })
    .then((res) => {
      const type = res.headers.get('content-type') || '';
      if (!res.ok || type.includes('text/html') || disposed) return;
      new GLTFLoader().load('/models/villa.glb', (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const scale = 20 / Math.max(size.x, size.z);
        model.scale.setScalar(scale);
        bounds.setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
        model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        villa.clear();
        villa.add(model);
      });
    })
    .catch(() => {});

  // ---------- Post-processing ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- Sizing ----------
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    camera.aspect = aspect;
    // Keep ~30m of scene visible horizontally regardless of panel shape.
    const halfH = Math.atan(15.5 / 38);
    camera.fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / aspect)),
      30,
      62
    );
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ---------- Render loop ----------
  const RADIUS = 38;
  const HEIGHT = 9.5;
  let angle = -0.55;
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let first = true;

  const place = () => {
    camera.position.set(Math.sin(angle) * RADIUS, HEIGHT, Math.cos(angle) * RADIUS);
    camera.lookAt(target);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible || document.hidden) return;
    if (!reduceMotion) angle += dt * 0.07;
    place();
    composer.render();
    if (first) {
      first = false;
      opts.onReady?.();
    }
  };
  place();
  raf = requestAnimationFrame(frame);

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  io.observe(container);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    composer.dispose();
    bloom.dispose();
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
