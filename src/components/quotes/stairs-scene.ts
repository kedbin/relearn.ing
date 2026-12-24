/**
 * Entry 079's staircases, drawn with Three.js and loaded lazily by stairs.ts. Step heights are proportional to income.
 * It never runs its own loop: the controller renders a View on demand. Palette roles only (docs/COLOR.md).
 */
import {
  Color, DirectionalLight, Group, HemisphereLight, LatheGeometry, Mesh, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PlaneGeometry, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { readPalette } from '../article/kindle/scene-palette';
import { rungs, TOP } from './model';

export interface View { from: number; to: number; t: number; settle: number }
export interface StairScene { render(view: View): void; refreshTheme(): void; resize(): void; dispose(): void }

const TREAD = 1.42, DEPTH = 1.5, RISE = 5.4 / rungs[TOP].own;
const LANE = { job: 0.92, own: -0.92 };
const xAt = (i: number) => (i - TOP / 2) * TREAD;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A turned wooden game piece: foot, waist, collar, head. */
function pawnShape() {
  const p: [number, number][] = [[0, 0], [0.3, 0], [0.335, 0.035], [0.33, 0.085], [0.27, 0.13], [0.2, 0.2], [0.145, 0.34], [0.118, 0.5], [0.125, 0.575], [0.2, 0.605], [0.215, 0.635], [0.19, 0.665], [0.13, 0.685]];
  for (let i = 0; i <= 14; i++) { const a = -0.98 + (i / 14) * (Math.PI / 2 + 0.98); p.push([Math.max(0, Math.cos(a) * 0.215), 0.865 + Math.sin(a) * 0.215]); }
  return new LatheGeometry(p.map(([x, y]) => new Vector2(x, y)), 48);
}

export function createStairs(host: HTMLElement): StairScene {
  let palette = readPalette(host);
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true'); canvas.classList.add('stairs-canvas');
  host.prepend(canvas);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
  const mat = {
    floor: keep(new MeshStandardMaterial({ color: palette['surface'], roughness: 1 })),
    job: keep(new MeshStandardMaterial({ color: palette['metal'], roughness: 0.82 })),
    own: keep(new MeshStandardMaterial({ color: palette['accent'], roughness: 0.7 })),
    jobPawn: keep(new MeshStandardMaterial({ color: palette['chassis'], roughness: 0.42 })),
    ownPawn: keep(new MeshStandardMaterial({ color: palette['on-media'], roughness: 0.42 })),
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 1, 90);
  const hemi = new HemisphereLight(palette['on-media'], palette['surface-2'], 1.5);
  const sun = new DirectionalLight(palette['on-media'], 2.3);
  sun.position.set(-6, 11, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -6, near: 1, far: 34 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
  scene.add(hemi, sun, sun.target);

  const floor = new Mesh(keep(new PlaneGeometry(120, 120)), mat.floor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  for (const lane of ['job', 'own'] as const) rungs.forEach((r, i) => {
    const h = r[lane] * RISE;
    const step = new Mesh(keep(new RoundedBoxGeometry(TREAD - 0.035, h, DEPTH, 4, Math.min(0.045, h / 3))), mat[lane]);
    step.position.set(xAt(i), h / 2, LANE[lane]); step.castShadow = step.receiveShadow = true; scene.add(step);
  });

  const shape = keep(pawnShape());
  const pawns = (['job', 'own'] as const).map((lane) => {
    const g = new Group(), body = new Mesh(shape, lane === 'job' ? mat.jobPawn : mat.ownPawn);
    body.castShadow = body.receiveShadow = true; g.add(body); g.position.z = LANE[lane]; scene.add(g);
    return { lane, g, lag: lane === 'job' ? 0 : 0.12 };
  });

  function refreshTheme() {
    palette = readPalette(host);
    const night = document.documentElement.classList.contains('dark');
    renderer.setClearColor(new Color(palette['surface']), 1);
    hemi.color.set(palette['on-media']); hemi.groundColor.set(palette['surface-2']); sun.color.set(palette['on-media']);
    hemi.intensity = night ? 1.1 : 1.7; sun.intensity = night ? 2.1 : 2.3;
    mat.floor.color.set(palette['surface']); mat.job.color.set(palette['metal']); mat.own.color.set(palette['accent']);
    if (night) mat.jobPawn.color.set(palette['text']); else mat.jobPawn.color.set(palette['chassis']); mat.ownPawn.color.set(palette['on-media']);
  }

  let reach = 20, narrow = false;
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; narrow = camera.aspect < 1.2; camera.updateProjectionMatrix();
    const v = Math.tan((camera.fov * Math.PI) / 360);
    reach = Math.max(4.5 / (v * camera.aspect), 4.3 / v);
  }

  const look = new Vector3(), eye = new Vector3();
  function render({ from, to, t, settle }: View) {
    for (const { lane, g, lag } of pawns) {
      const k = Math.max(0, Math.min(1, (t - lag) / (1 - 0.12)));
      const a = rungs[from][lane] * RISE, b = rungs[to][lane] * RISE;
      const arc = from === to ? 0 : Math.sin(k * Math.PI) * 0.5 + Math.max(0, b - a) * Math.sin(k * Math.PI) * 0.35;
      g.position.x = mix(xAt(from), xAt(to), smooth(k)) - 0.02;
      g.position.y = mix(a, b, b > a ? 1 - Math.pow(1 - k, 2.4) : k * k * k) + arc;
      // A short squash on landing, a stretch in the air.
      const squash = settle < 1 ? Math.sin(settle * Math.PI * 2) * (1 - settle) * 0.2 : 0, air = from === to ? 0 : Math.sin(k * Math.PI) * 0.09;
      g.scale.set(1 + squash - air / 2, 1 - squash + air, 1 + squash - air / 2);
      g.rotation.z = from === to ? 0 : -Math.sign(to - from) * Math.sin(k * Math.PI) * 0.14;
    }
    // The camera leans a little toward whoever is walking.
    const at = mix(from, to, smooth(t)) / TOP;
    look.set(mix(-0.35, 0.2, at), narrow ? 2.75 : mix(2.6, 2.85, at), 0);
    eye.set(mix(-0.4, -0.3, at), 0.5, 1).normalize().multiplyScalar(reach).add(look);
    camera.position.copy(eye); camera.lookAt(look);
    renderer.render(scene, camera);
  }

  refreshTheme(); resize();
  return { render, refreshTheme, resize, dispose() { disposables.forEach((d) => d.dispose()); renderer.dispose(); canvas.remove(); } };
}
