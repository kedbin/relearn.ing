/**
 * Entry 076's slime world, drawn with Three.js and loaded lazily by Loops.astro.
 * It never runs its own loop: the controller renders a View on demand (nothing is drawn while idle).
 * Palette roles only, written out literally so the colour gate can check every paint (docs/COLOR.md).
 */
import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, Plane,
  Raycaster, RingGeometry, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, TorusKnotGeometry, Vector2, Vector3,
  WebGLRenderer, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { readPalette } from '../article/kindle/scene-palette';
import { RING, type Layout } from './sim';

export interface View {
  slime: { x: number; z: number; y: number; size: number; dim: number; squash: number; heading: number; blink: number };
  belt: number;           // belt phase, 0..1
  output: number;
  crateAge: number;       // seconds since the newest crate landed
  hurdles: number[];      // angles (radians) of the hurdles on the craft ring
  wobble: number[];       // 0..1 per hurdle, after a stumble
  pulse: { x: number; z: number; t: number } | null; // ring after a clean jump, t 0..1
  dust: { x: number; z: number; t: number } | null;  // landing puff, t 0..1
  level: number;
  spin: number;
  coins: number;          // 0..1 burst after a payout
  envelope: boolean;
  focus: { x: number; z: number; zoom: number };
}

export interface WorldScene {
  render(view: View): void;
  refreshTheme(): void;
  resize(): void;
  pick(clientX: number, clientY: number): { x: number; z: number } | null;
  project(x: number, z: number, y?: number): { left: number; top: number };
  dispose(): void;
}

const MAX_CRATES = 48;
const MAX_HURDLES = 6;

export function createWorld(host: HTMLElement, layout: Layout): WorldScene {
  const { centers: C, bounds: B } = layout;
  let palette = readPalette(host);
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.classList.add('world-canvas');
  host.prepend(canvas);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // One material per role and finish, written out so the colour gate can see every paint.
  const solid = {
    'surface-2': keep(new MeshStandardMaterial({ color: palette['surface-2'], roughness: 0.95 })),
    metal: keep(new MeshStandardMaterial({ color: palette['metal'], roughness: 0.55, metalness: 0.2 })),
    chassis: keep(new MeshStandardMaterial({ color: palette['chassis'], roughness: 0.6 })),
    work: keep(new MeshStandardMaterial({ color: palette['work'], roughness: 0.7 })),
    eng: keep(new MeshStandardMaterial({ color: palette['eng'], roughness: 0.6 })),
    life: keep(new MeshStandardMaterial({ color: palette['life'], roughness: 0.6 })),
  };
  const glow = {
    work: keep(new MeshBasicMaterial({ color: palette['work'] })),
    life: keep(new MeshBasicMaterial({ color: palette['life'] })),
    scrim: keep(new MeshBasicMaterial({ color: palette['scrim'] })),
    shine: keep(new MeshBasicMaterial({ color: palette['on-media'], transparent: true, opacity: 0.85 })),
  };
  const wash = {
    metal: keep(new MeshBasicMaterial({ color: palette['metal'], transparent: true, opacity: 0.4 })),
    work: keep(new MeshBasicMaterial({ color: palette['work'], transparent: true, opacity: 0.2 })),
    eng: keep(new MeshBasicMaterial({ color: palette['eng'], transparent: true, opacity: 0.2 })),
    life: keep(new MeshBasicMaterial({ color: palette['life'], transparent: true, opacity: 0.2 })),
    pulse: keep(new MeshBasicMaterial({ color: palette['eng'], transparent: true, opacity: 0 })),
    dust: keep(new MeshBasicMaterial({ color: palette['on-media'], transparent: true, opacity: 0 })),
  };
  const slimeMat = keep(new MeshPhysicalMaterial({ color: palette['accent'], roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }));
  const fade = new Color();

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.5, 300);
  const VIEW_DIR = new Vector3(0, 26, 19).normalize();
  let overview = 40;
  const hemi = new HemisphereLight(palette['on-media'], palette['surface-2'], 1.5);
  const sun = new DirectionalLight(palette['on-media'], 2.1);
  sun.position.set(-9, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 4;
  scene.add(hemi, sun, sun.target);

  const cast = <T extends Object3D>(o: T, receive = false) => { o.traverse((m) => { m.castShadow = true; m.receiveShadow = receive; }); return o; };
  const at = <T extends Object3D>(o: T, x: number, y: number, z: number) => (o.position.set(x, y, z), o);
  const flat = <T extends Object3D>(m: T) => ((m.rotation.x = -Math.PI / 2), m);

  // ── Board, home pad and track lanes ─────────────────────────────────
  const board = new Mesh(keep(new RoundedBoxGeometry(B.x * 2 + 1.6, 0.6, B.z * 2 + 1.6, 4, 0.3)), solid['surface-2']);
  board.position.y = -0.3; board.receiveShadow = true;
  scene.add(board);
  scene.add(at(flat(new Mesh(keep(new CircleGeometry(1.2, 40)), wash.metal)), C.start.x, 0.01, C.start.z));
  scene.add(at(flat(new Mesh(keep(new RingGeometry(1.3, 1.42, 48)), wash.metal)), C.start.x, 0.012, C.start.z));

  const laneGeo = keep(new RingGeometry(RING - 0.55, RING + 0.55, 96));
  const edgeGeo = keep(new TorusGeometry(1, 0.045, 6, 120));
  const lane = (c: { x: number; z: number }, fill: MeshBasicMaterial, edge: MeshStandardMaterial) => {
    scene.add(at(flat(new Mesh(laneGeo, fill)), c.x, 0.015, c.z));
    for (const r of [RING - 0.55, RING + 0.55]) {
      const e = new Mesh(edgeGeo, edge); e.scale.setScalar(r); e.rotation.x = Math.PI / 2;
      scene.add(at(e, c.x, 0.04, c.z));
    }
  };

  // Stepping stones from the home pad to each track, so the board reads as a map.
  const stoneGeo = keep(new CylinderGeometry(0.26, 0.3, 0.08, 14));
  for (const c of [C.factory, C.craft, C.trap]) {
    const dx = c.x - C.start.x, dz = c.z - C.start.z, d = Math.hypot(dx, dz);
    const from = 1.7, to = d - RING - 0.9;
    for (let s = from; s < to; s += 0.85) {
      const st = new Mesh(stoneGeo, solid.metal); st.receiveShadow = true;
      scene.add(at(st, C.start.x + (dx / d) * s, 0.04, C.start.z + (dz / d) * s));
    }
  }

  // ── Factory: rollers, a belt that keeps carrying, a machine with an arm, a growing pile ──
  const F = C.factory;
  lane(F, wash.work, solid.metal);
  const rollerGeo = keep(new CylinderGeometry(0.07, 0.07, 1.0, 8));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = new Mesh(rollerGeo, solid.metal);
    r.rotation.set(0, -a, Math.PI / 2);
    scene.add(at(r, F.x + Math.cos(a) * RING, 0.08, F.z + Math.sin(a) * RING));
  }
  const machine = new Group();
  machine.add(at(new Mesh(keep(new RoundedBoxGeometry(1.7, 1.5, 1.7, 3, 0.22)), solid.chassis), 0, 0.75, 0));
  const lamp = at(new Mesh(keep(new SphereGeometry(0.2, 16, 12)), glow.work), 0, 1.65, 0);
  const arm = new Group();
  arm.add(at(new Mesh(keep(new RoundedBoxGeometry(1.9, 0.18, 0.18, 2, 0.06)), solid.metal), 0.95, 0, 0));
  arm.add(at(new Mesh(keep(new RoundedBoxGeometry(0.34, 0.34, 0.34, 2, 0.08)), solid.work), 1.9, -0.2, 0));
  arm.position.y = 1.45;
  machine.add(lamp, arm);
  scene.add(cast(at(machine, F.x, 0, F.z)));
  const parcelGeo = keep(new RoundedBoxGeometry(0.46, 0.38, 0.46, 2, 0.08));
  const belt = Array.from({ length: 10 }, () => { const m = cast(new Mesh(parcelGeo, solid.work)); scene.add(m); return m; });
  const crateGeo = keep(new RoundedBoxGeometry(0.56, 0.5, 0.56, 2, 0.08));
  const crates = Array.from({ length: MAX_CRATES }, (_, i) => {
    const m = cast(new Mesh(crateGeo, solid.work), true);
    const layer = Math.floor(i / 12), k = i % 12; // 2 × 6 footprint
    at(m, F.x - RING - 2.25 + (k % 2) * 0.62, 0.25 + layer * 0.52, F.z - 1.86 + Math.floor(k / 2) * 0.62);
    m.visible = false; scene.add(m); return m;
  });

  // ── Craft: gates you jump, a level flag, a pulse on each clean jump ──
  const K = C.craft;
  lane(K, wash.eng, solid.eng);
  const flag = new Group();
  const pole = at(new Mesh(keep(new CylinderGeometry(0.07, 0.07, 1, 8)), solid.chassis), 0, 0.5, 0);
  const cloth = new Mesh(keep(new BoxGeometry(0.9, 0.55, 0.05)), solid.eng);
  flag.add(pole, cloth);
  scene.add(cast(at(flag, K.x, 0, K.z)));
  const postGeo = keep(new RoundedBoxGeometry(0.2, 1, 0.2, 2, 0.07));
  const barGeo = keep(new RoundedBoxGeometry(1.3, 0.26, 0.22, 2, 0.09));
  const footGeo = keep(new RoundedBoxGeometry(0.34, 0.1, 0.5, 2, 0.04));
  const gates = Array.from({ length: MAX_HURDLES }, () => {
    const g = new Group();
    for (const x of [-0.62, 0.62]) g.add(at(new Mesh(postGeo, solid.chassis), x, 0.5, 0), at(new Mesh(footGeo, solid.chassis), x, 0.05, 0));
    g.add(at(new Mesh(barGeo, solid.eng), 0, 0.86, 0), at(new Mesh(barGeo, solid.eng), 0, 0.46, 0));
    cast(g); g.visible = false; scene.add(g); return g;
  });
  const pulse = flat(new Mesh(keep(new RingGeometry(0.75, 0.95, 48)), wash.pulse));
  scene.add(pulse);

  // ── Trap: glowing knot, chasing bulbs, bursting coins, optional fence ──
  const T = C.trap;
  lane(T, wash.life, solid.life);
  scene.add(cast(at(new Mesh(keep(new CylinderGeometry(0.95, 1.15, 0.8, 32)), solid.chassis), T.x, 0.4, T.z)));
  const knot = cast(at(new Mesh(keep(new TorusKnotGeometry(0.62, 0.2, 120, 14)), glow.life), T.x, 2.15, T.z));
  scene.add(knot);
  const bulbGeo = keep(new SphereGeometry(0.11, 10, 8));
  const bulbs = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const m = at(new Mesh<SphereGeometry, MeshBasicMaterial | MeshStandardMaterial>(bulbGeo, solid.chassis), T.x + Math.cos(a) * 1.08, 0.82, T.z + Math.sin(a) * 1.08);
    scene.add(m); return m;
  });
  const coinGeo = keep(new CylinderGeometry(0.22, 0.22, 0.07, 18));
  const coins = Array.from({ length: 12 }, () => { const m = new Mesh(coinGeo, glow.life); m.visible = false; scene.add(m); return m; });
  const fence = new Group();
  const gateAngle = Math.atan2(C.start.z - T.z, C.start.x - T.x);
  const fencePost = keep(new RoundedBoxGeometry(0.2, 1.1, 0.2, 2, 0.06));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - gateAngle), Math.cos(a - gateAngle))) < 0.3) continue;
    fence.add(at(new Mesh(fencePost, solid.eng), T.x + Math.cos(a) * (RING + 0.95), 0.55, T.z + Math.sin(a) * (RING + 0.95)));
  }
  const rail = new Mesh(keep(new TorusGeometry(RING + 0.95, 0.05, 6, 90, Math.PI * 2 - 0.6)), solid.eng);
  rail.rotation.x = Math.PI / 2; rail.rotation.z = -(gateAngle + 0.3);
  fence.add(at(rail, T.x, 0.95, T.z));
  cast(fence); fence.visible = false; scene.add(fence);

  // ── Slime: glossy jelly, a highlight, blinking eyes ──
  const slime = new Group();
  const body = new Mesh(keep(new SphereGeometry(0.7, 40, 28)), slimeMat);
  body.castShadow = true;
  body.position.y = 0.6;
  const shine = at(new Mesh(keep(new SphereGeometry(0.14, 12, 10)), glow.shine), -0.26, 1.02, 0.34);
  shine.scale.set(1, 0.6, 1);
  const eyeGeo = keep(new SphereGeometry(0.085, 10, 8));
  const eyes = [-0.22, 0.22].map((x) => at(new Mesh(eyeGeo, glow.scrim), x, 0.78, 0.62));
  const bodyRig = new Group();
  bodyRig.add(body, shine, ...eyes);
  slime.add(bodyRig);
  scene.add(slime);
  const dustGeo = keep(new SphereGeometry(0.16, 8, 6));
  const dust = Array.from({ length: 6 }, () => { const m = new Mesh(dustGeo, wash.dust); m.visible = false; scene.add(m); return m; });

  const ray = new Raycaster();
  const ground = new Plane(new Vector3(0, 1, 0), 0);
  const tmp = new Vector3();
  const target = new Vector3();

  function refreshTheme() {
    palette = readPalette(host);
    renderer.setClearColor(new Color(palette['surface']), 1);
    hemi.color.set(palette['on-media']); hemi.groundColor.set(palette['surface-2']); sun.color.set(palette['on-media']);
    solid['surface-2'].color.set(palette['surface-2']); solid.metal.color.set(palette['metal']);
    solid.chassis.color.set(palette['chassis']); solid.work.color.set(palette['work']);
    solid.eng.color.set(palette['eng']); solid.life.color.set(palette['life']);
    glow.work.color.set(palette['work']); glow.life.color.set(palette['life']); glow.scrim.color.set(palette['scrim']);
    glow.shine.color.set(palette['on-media']);
    wash.metal.color.set(palette['metal']); wash.work.color.set(palette['work']); wash.eng.color.set(palette['eng']);
    wash.life.color.set(palette['life']); wash.pulse.color.set(palette['eng']); wash.dust.color.set(palette['on-media']);
  }

  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Distance that fits the whole board, by width and by projected depth.
    const v = Math.tan((camera.fov * Math.PI) / 360);
    const fitW = (B.x + 1.6) / (v * camera.aspect);
    const fitD = (B.z * 0.9 + 2.2) / v;
    overview = Math.max(fitW, fitD);
  }

  function render(v: View) {
    // Camera eases toward the focus; zoom < 1 moves in.
    target.set(v.focus.x, 0, v.focus.z);
    camera.position.copy(target).addScaledVector(VIEW_DIR, overview * v.focus.zoom);
    camera.lookAt(target);

    // Factory
    belt.forEach((m, i) => {
      const a = ((i / belt.length + v.belt) % 1) * Math.PI * 2;
      at(m, F.x + Math.cos(a) * RING, 0.33, F.z + Math.sin(a) * RING).rotation.y = -a;
    });
    const shown = Math.min(MAX_CRATES, Math.floor(v.output));
    crates.forEach((m, i) => {
      m.visible = i < shown;
      const pop = i === shown - 1 ? Math.min(1, v.crateAge * 7) : 1;
      m.scale.setScalar(pop < 1 ? pop * (1.15 - 0.15 * pop) : 1);
    });
    arm.rotation.y = Math.sin(v.belt * Math.PI * 8) * 0.9 + Math.PI * 0.9;
    lamp.visible = v.output > 0;

    // Craft
    gates.forEach((g, i) => {
      g.visible = i < v.hurdles.length;
      if (!g.visible) return;
      const a = v.hurdles[i], w = v.wobble[i] ?? 0;
      at(g, K.x + Math.cos(a) * RING, 0, K.z + Math.sin(a) * RING);
      g.rotation.set(0, -a, Math.sin(w * Math.PI * 4) * 0.25 * w);
      g.scale.set(1, 0.85 + 0.09 * v.level, 1);
    });
    pole.scale.y = 1.4 + v.level * 0.35; pole.position.y = pole.scale.y / 2;
    at(cloth, 0.48, pole.scale.y - 0.3, 0);
    pulse.visible = !!v.pulse;
    if (v.pulse) {
      at(pulse, v.pulse.x, 0.06, v.pulse.z).scale.setScalar(1 + v.pulse.t * 2.2);
      wash.pulse.opacity = 0.9 * (1 - v.pulse.t);
    }

    // Trap
    knot.rotation.set(v.spin * 0.6, v.spin, 0);
    knot.scale.setScalar(v.envelope ? 0.72 : 1 + 0.06 * Math.sin(v.spin * 3) + 0.25 * v.coins);
    const lit = Math.floor(v.spin * 5) % bulbs.length;
    bulbs.forEach((b, i) => (b.material = !v.envelope && (i - lit + bulbs.length) % 3 === 0 ? glow.life : solid.chassis));
    coins.forEach((m, i) => {
      m.visible = v.coins > 0;
      if (!m.visible) return;
      const a = (i / coins.length) * Math.PI * 2 + i, t = 1 - v.coins, r = 0.6 + 2.6 * t;
      at(m, T.x + Math.cos(a) * r, 2.2 + 2.4 * t - 4 * t * t, T.z + Math.sin(a) * r);
      m.rotation.set(t * 9 + i, 0, t * 6);
    });
    fence.visible = v.envelope;

    // Slime
    const s = v.slime;
    at(slime, s.x, s.y, s.z).rotation.y = s.heading;
    const k = s.size * 0.8;
    bodyRig.scale.set(k * (1 + s.squash), k * (1 - s.squash), k * (1 + s.squash));
    eyes.forEach((e) => (e.scale.y = 1 - 0.9 * s.blink));
    slimeMat.color.set(palette['accent']).lerp(fade.set(palette['metal']), s.dim);
    dust.forEach((m, i) => {
      m.visible = !!v.dust;
      if (!v.dust) return;
      const a = (i / dust.length) * Math.PI * 2, r = 0.5 + 0.9 * v.dust.t;
      at(m, v.dust.x + Math.cos(a) * r, 0.12 + 0.2 * v.dust.t, v.dust.z + Math.sin(a) * r).scale.setScalar(1 - v.dust.t * 0.6);
    });
    wash.dust.opacity = v.dust ? 0.7 * (1 - v.dust.t) : 0;

    renderer.render(scene, camera);
  }

  function pick(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.ray.intersectPlane(ground, new Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  function project(x: number, z: number, y = 0) {
    tmp.set(x, y, z).project(camera);
    return { left: ((tmp.x + 1) / 2) * host.clientWidth, top: ((1 - tmp.y) / 2) * host.clientHeight };
  }

  refreshTheme();
  resize();
  return {
    render, refreshTheme, resize, pick, project,
    dispose() { disposables.forEach((d) => d.dispose()); renderer.dispose(); canvas.remove(); },
  };
}
