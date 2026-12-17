/**
 * Entry 078's bench, drawn with Three.js and loaded lazily by Knife.astro.
 * It never runs its own loop: the controller renders a View on demand.
 * Palette roles only, written out literally so the colour gate can check every paint (docs/COLOR.md).
 */
import {
  BackSide, BoxGeometry, BufferAttribute, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Quaternion, Raycaster, Scene, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, Euler,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { readPalette } from '../article/kindle/scene-palette';
import { BLADE, bladeBevel, bladeBody, chipAt, deform, half, handle, TOP, type Push } from './shapes';

export interface View {
  stone: number;              // 0 at the board, 1 at the whetstone
  slide: number;              // the blade along its stroke, -1..1
  dull: number;               // 1 dull .. 0 sharp
  hover: number;              // 0 touching the piece, 1 raised
  tremble: number;            // judder while a dull edge catches
  piece: Push & { arrive: number; open: number; leave: number; shown: boolean };
  waiting: number;            // whole pieces left in the tray
  slurry: number;             // 0..1 steel worked off onto the stone
  glint: number;              // 0..1 along the blade, or -1
}

export interface BenchScene {
  render(view: View): void;
  refreshTheme(): void;
  resize(): void;
  hit(clientX: number, clientY: number): 'stone' | 'board';
  dispose(): void;
}

const STONE = { x: -2.5, y: 0.5, z: -3.5 };
const TRAY = { x: 2.7, z: -3.0 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function createBench(host: HTMLElement): BenchScene {
  let palette = readPalette(host);
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.classList.add('bench-canvas');
  host.prepend(canvas);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  const mat = {
    table: keep(new MeshStandardMaterial({ color: palette['surface'], roughness: 1 })),
    board: keep(new MeshStandardMaterial({ color: palette['chassis'], roughness: 0.78 })),
    groove: keep(new MeshStandardMaterial({ color: palette['metal'], roughness: 0.9 })),
    steel: keep(new MeshStandardMaterial({ color: palette['metal'], roughness: 0.2, metalness: 0.92, side: DoubleSide })),
    bevel: keep(new MeshStandardMaterial({ color: palette['on-media'], roughness: 0.16, metalness: 0.7, side: DoubleSide })),
    handle: keep(new MeshStandardMaterial({ color: palette['chassis'], roughness: 0.55, flatShading: true })),
    ferrule: keep(new MeshStandardMaterial({ color: palette['accent'], roughness: 0.4, flatShading: true })),
    skin: keep(new MeshPhysicalMaterial({ color: palette['work'], roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.35 })),
    flesh: keep(new MeshPhysicalMaterial({ color: palette['on-media'], roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 })),
    fat: keep(new MeshPhysicalMaterial({ color: palette['on-media'], roughness: 0.5, clearcoat: 0.4 })),
    stone: keep(new MeshPhysicalMaterial({ color: palette['eng'], roughness: 0.75, clearcoat: 0.5, clearcoatRoughness: 0.3 })),
    base: keep(new MeshStandardMaterial({ color: palette['chassis'], roughness: 0.7 })),
    tray: keep(new MeshStandardMaterial({ color: palette['metal'], roughness: 0.38, metalness: 0.6 })),
    slurry: keep(new MeshBasicMaterial({ color: palette['chassis'], transparent: true, opacity: 0, depthWrite: false })),
    glint: keep(new MeshBasicMaterial({ color: palette['on-media'], transparent: true, opacity: 0, depthWrite: false })),
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(27, 1, 0.5, 80);
  const hemi = new HemisphereLight(palette['on-media'], palette['surface-2'], 0.95);
  const sun = new DirectionalLight(palette['on-media'], 1.9);
  sun.position.set(-5, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  scene.add(hemi, sun, sun.target);

  // A small studio for the steel to reflect: a dim room, two soft windows.
  const studio = new Scene();
  const room = keep(new MeshBasicMaterial({ color: palette['metal'], side: BackSide }));
  const lampMat = keep(new MeshBasicMaterial({ color: palette['on-media'] }));
  const darkMat = keep(new MeshBasicMaterial({ color: palette['chassis'] }));
  studio.add(new Mesh(keep(new SphereGeometry(20, 24, 16)), room));
  const panel = (m: MeshBasicMaterial, w: number, h: number, x: number, y: number, z: number) => {
    const p = new Mesh(keep(new BoxGeometry(w, h, 0.2)), m); p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
  };
  panel(lampMat, 9, 7, -7, 10, 4); panel(lampMat, 3, 12, 9, 5, 9); panel(darkMat, 14, 5, 0, 3, 14); panel(darkMat, 10, 8, 10, 4, -8);
  const pmrem = new PMREMGenerator(renderer);
  let env = pmrem.fromScene(studio, 0.03);

  const add = <T extends Object3D>(o: T, x = 0, y = 0, z = 0, parent: Object3D = scene) => { o.position.set(x, y, z); parent.add(o); return o; };
  const shade = <T extends Object3D>(o: T, cast = true, receive = true) => { o.traverse((m) => { m.castShadow = cast; m.receiveShadow = receive; }); return o; };
  const box = (w: number, h: number, d: number, r: number, m: MeshStandardMaterial) => shade(new Mesh(keep(new RoundedBoxGeometry(w, h, d, 5, r)), m));

  // ── Table, board, tray ────────────────────────────────────────────────
  const table = new Mesh(keep(new PlaneGeometry(80, 80)), mat.table);
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true;
  add(table, 0, -0.36, 0);
  add(box(7.4, 0.36, 3.9, 0.17, mat.board), 0, -0.18, 0.1);
  for (const z of [-1.62, 1.82]) add(shade(new Mesh(keep(new RoundedBoxGeometry(6.7, 0.012, 0.045, 2, 0.005)), mat.groove), false), 0, 0.001, z);

  const tray = new Group();
  add(box(3.7, 0.1, 2.3, 0.05, mat.tray), 0, 0, 0, tray);
  for (const z of [-1.12, 1.12]) add(box(3.7, 0.34, 0.1, 0.05, mat.tray), 0, 0.14, z, tray);
  for (const x of [-1.82, 1.82]) add(box(0.1, 0.34, 2.3, 0.05, mat.tray), x, 0.14, 0, tray);
  add(tray, TRAY.x, -0.3, TRAY.z);

  const near = half(1), back = half(-1);
  const meat = keep(mergeGeometries([near.meat.geometry.clone(), back.meat.geometry.clone()])!);
  const skin = keep(mergeGeometries([near.skin.geometry.clone(), back.skin.geometry.clone()])!);
  const WAITING = 14;
  const queue = [new InstancedMesh(meat, mat.flesh, WAITING), new InstancedMesh(skin, mat.skin, WAITING)];
  const m4 = new Matrix4(), q = new Quaternion(), e3 = new Euler(), v3 = new Vector3(), s3 = new Vector3();
  for (let i = 0; i < WAITING; i++) {
    // Two layers: ten below, four on top. Instances disappear from the top of the pile down.
    const low = i < 10, c = low ? i % 5 : (i - 10) % 4, r = low ? Math.floor(i / 5) : 0;
    v3.set(low ? -1.34 + c * 0.67 : -1.0 + c * 0.67, low ? 0.04 : 0.28, low ? -0.48 + r * 0.95 : 0);
    e3.set((i % 2 - 0.5) * 0.2, i * 2.4, (i % 3 - 1) * 0.12);
    m4.compose(v3, q.setFromEuler(e3), s3.setScalar(0.33 + (i % 3) * 0.015));
    for (const m of queue) m.setMatrixAt(i, m4);
  }
  for (const m of queue) { shade(m).frustumCulled = false; add(m, 0, 0.02, 0, tray); }

  // ── Whetstone ─────────────────────────────────────────────────────────
  const whet = new Group();
  add(box(3.5, 0.3, 1.45, 0.08, mat.base), 0, -0.21, 0, whet);
  add(box(3.1, 0.46, 1.1, 0.06, mat.stone), 0, 0.17, 0, whet);
  const slurryGeo = keep(new CircleGeometry(0.5, 40));
  const streaks = [[-0.5, 0.12, 1.7, 0.5], [0.45, -0.1, 1.9, 0.42], [0.1, 0.16, 2.3, 0.24]].map(([x, z, w, d]) => {
    const s = new Mesh(slurryGeo, mat.slurry); s.rotation.x = -Math.PI / 2; s.scale.set(w, d, 1);
    return add(s, x, 0.403, z, whet);
  });
  add(whet, STONE.x, 0, STONE.z);
  const stoneTarget = new Mesh(keep(new BoxGeometry(4, 1.4, 2)), mat.base);
  stoneTarget.visible = false; add(stoneTarget, STONE.x, 0.3, STONE.z);

  // ── The piece on the board ────────────────────────────────────────────
  const halves = [near, back].map((h) => {
    const g = new Group(), pivot = new Group();
    keep(h.skin.geometry); keep(h.meat.geometry); keep(h.face.geometry);
    pivot.add(new Mesh(h.meat.geometry, mat.flesh), new Mesh(h.skin.geometry, mat.skin), new Mesh(h.face.geometry, [mat.flesh, mat.fat]));
    g.add(pivot); shade(g); scene.add(g);
    return { ...h, group: g, pivot };
  });
  let shaped = '';

  // ── Knife ─────────────────────────────────────────────────────────────
  const knife = new Group(), tool = new Group();
  const bevel = keep(bladeBevel());
  const bevelRest = (bevel.getAttribute('position').array as Float32Array).slice();
  tool.add(new Mesh(keep(bladeBody()), mat.steel), new Mesh(bevel, mat.bevel));
  add(box(0.5, 0.34, 0.085, 0.04, mat.steel), 0.16, 0.74, 0, tool);
  tool.add(new Mesh(keep(handle(0.3, 0.62, 1.04)), mat.ferrule), new Mesh(keep(handle(0.63, 3.0)), mat.handle));
  shade(tool);
  const spark = new Group();
  const sparkGeo = keep(new CircleGeometry(0.5, 4));
  for (const [w, h] of [[0.09, 1.5], [1.1, 0.07]]) { const s = new Mesh(sparkGeo, mat.glint); s.scale.set(w, h, 1); spark.add(s); }
  spark.renderOrder = 4; mat.glint.depthTest = false;
  scene.add(spark);
  knife.add(tool); scene.add(knife);
  let chipped = -1;
  const chip = (dull: number) => {
    if (Math.abs(dull - chipped) < 0.004) return;
    chipped = dull;
    const out = bevel.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < bevelRest.length / 3; i++) {
      const row = i % 4, u = -bevelRest[i * 3] / BLADE;
      if (row === 1 || row === 2) out.setY(i, bevelRest[i * 3 + 1] + dull * chipAt(u));
    }
    out.needsUpdate = true; bevel.computeVertexNormals();
    mat.bevel.roughness = mix(0.14, 0.72, dull);
    mat.bevel.color.set(palette['on-media']).lerp(new Color(palette['chassis']), dull * 0.62);
  };

  function refreshTheme() {
    palette = readPalette(host);
    renderer.setClearColor(new Color(palette['surface']), 1);
    hemi.color.set(palette['on-media']); hemi.groundColor.set(palette['surface-2']); sun.color.set(palette['on-media']);
    mat.table.color.set(palette['surface']); mat.groove.color.set(palette['metal']);
    mat.board.color.set(palette['chassis']);
    mat.steel.color.set(palette['metal']).lerp(new Color(palette['on-media']), 0.45);
    mat.handle.color.set(palette['chassis']); mat.ferrule.color.set(palette['accent']);
    mat.skin.color.set(palette['work']); mat.stone.color.set(palette['eng']); mat.base.color.set(palette['chassis']);
    mat.tray.color.set(palette['metal']); mat.slurry.color.set(palette['chassis']); mat.glint.color.set(palette['on-media']);
    mat.flesh.color.set(palette['on-media']).lerp(new Color(palette['work']), 0.14);
    mat.fat.color.set(palette['on-media']).lerp(new Color(palette['work']), 0.45);
    room.color.set(palette['metal']); lampMat.color.set(palette['on-media']); darkMat.color.set(palette['chassis']);
    env.dispose(); env = pmrem.fromScene(studio, 0.03);
    scene.environment = env.texture; scene.environmentIntensity = 0.55;
    const night = document.documentElement.classList.contains('dark') ? 1.5 : 1;
    mat.steel.envMap = env.texture; mat.steel.envMapIntensity = 1.35 * night;
    mat.bevel.envMap = env.texture; mat.bevel.envMapIntensity = 1.3 * night;
    chipped = -1;
  }

  let reach = 14, narrow = false;
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = camera.aspect < 1.2;
    camera.updateProjectionMatrix();
    const v = Math.tan((camera.fov * Math.PI) / 360);
    reach = Math.max((narrow ? 3.1 : 4.7) / (v * camera.aspect), 2.75 / v);
  }

  const look = new Vector3(), eye = new Vector3(), qBoard = new Quaternion(), qStone = new Quaternion();
  const pBoard = new Vector3(), pStone = new Vector3();
  function render(v: View) {
    const t = smooth(v.stone);

    // Piece
    const p = v.piece;
    const key = [p.depth, p.press, p.shear, p.rag].map((n) => n.toFixed(3)).join();
    if (key !== shaped) {
      shaped = key;
      for (const h of halves) { deform(h.meat, h.side, p, false); deform(h.skin, h.side, p, false); deform(h.face, h.side, p, true); }
    }
    const arrive = 1 - Math.pow(1 - p.arrive, 3), gone = p.leave * p.leave;
    const hop = Math.sin(Math.min(1, p.arrive) * Math.PI) * 1.1;
    for (const h of halves) {
      h.group.visible = p.shown;
      const open = smooth(p.open);
      h.group.position.set(mix(TRAY.x, 0, arrive) - gone * 9, mix(0.5, 0, arrive) + hop, mix(TRAY.z, 0, arrive) + h.side * open * (h.side > 0 ? 0.42 : 0.3) + gone * 1.2);
      h.group.scale.setScalar(mix(0.4, 1, arrive));
      // The near half tips toward the reader, so its cut face turns up.
      h.pivot.position.set(0, 0, h.side > 0 ? 0.9 * open * 0.3 : 0);
      h.pivot.rotation.set(h.side > 0 ? open * 1.12 : -open * 0.1, 0, 0);
      h.pivot.position.y = h.side > 0 ? Math.sin(open * 1.12) * 0.7 * open : 0;
    }
    for (const m of queue) m.count = Math.min(WAITING, v.waiting);

    // Knife at the board: edge down, handle toward the reader's right hand.
    chip(v.dull);
    const cutY = TOP * (1 - p.depth) - p.press * 0.28 * (1 - p.depth);
    pBoard.set(2.05 + v.slide * 1.15 + v.tremble * 0.05, Math.max(0.03, mix(cutY, 1.6, smooth(v.hover))), 0);
    qBoard.setFromEuler(e3.set(v.hover * 0.12, 0, -0.035 + v.slide * 0.045 + v.tremble * 0.012 - v.hover * 0.09));
    // Knife at the stone: nearly flat, crossing it on a diagonal.
    pStone.set(STONE.x + 2.2 + v.slide * 0.6, STONE.y - 0.04, STONE.z + 1.2);
    qStone.setFromEuler(e3.set(-1.4, -0.36, 0, 'YXZ')); e3.order = 'XYZ';
    knife.position.lerpVectors(pBoard, pStone, t); knife.position.y += Math.sin(t * Math.PI) * 1.5;
    knife.quaternion.slerpQuaternions(qBoard, qStone, t);

    mat.slurry.opacity = v.slurry * 0.34;
    streaks.forEach((s) => (s.visible = v.slurry > 0));

    // Camera
    const k = narrow ? 0.8 : 0.8;
    look.set(mix(narrow ? 0.25 : 0.35, STONE.x + (narrow ? 0.35 : 0.85), t), mix(0.35, 0.3, t), mix(narrow ? -0.75 : -0.9, STONE.z + 0.35, t));
    eye.set(mix(0.3, 0.1, t), mix(0.82, 1.35, t), 1).normalize().multiplyScalar(reach * mix(1, k, t)).add(look);
    camera.position.copy(eye); camera.lookAt(look);

    spark.visible = v.glint >= 0;
    if (v.glint >= 0) {
      knife.updateMatrixWorld();
      spark.position.set(-BLADE * v.glint, 0.06, 0.03).applyMatrix4(tool.matrixWorld);
      spark.quaternion.copy(camera.quaternion);
      const s = Math.sin(v.glint * Math.PI); spark.scale.setScalar(0.4 + s * 0.8); mat.glint.opacity = s;
    }
    renderer.render(scene, camera);
  }

  const ray = new Raycaster();
  function hit(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), camera);
    const box = stoneTarget; box.visible = true;
    const found = ray.intersectObject(box).length > 0; box.visible = false;
    return found ? 'stone' : 'board';
  }

  refreshTheme();
  resize();
  return {
    render, refreshTheme, resize, hit,
    dispose() { disposables.forEach((d) => d.dispose()); queue.forEach((m) => m.dispose()); env.dispose(); pmrem.dispose(); renderer.dispose(); canvas.remove(); },
  };
}
