/** Geometry for the knife bench: a lofted blade, an octagonal handle and a piece that can be pushed, sheared and cut. */
import { BufferAttribute, BufferGeometry } from 'three';

type Ring = [number, number, number][];

/** Skins a list of cross-sections. Every ring needs the same number of points. */
function loft(rings: Ring[], closed: boolean) {
  const n = rings[0].length, pos: number[] = [], index: number[] = [];
  for (const ring of rings) for (const p of ring) pos.push(...p);
  const span = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < span; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export const BLADE = 4.6;
/** Edge and spine heights along the blade: u is 0 at the heel, 1 at the tip. */
const edgeAt = (u: number) => (u < 0.45 ? 0 : 0.62 * Math.pow((u - 0.45) / 0.55, 2.3));
const spineAt = (u: number) => 1.12 - 0.1 * u - 0.4 * Math.pow(u, 5);
/** Where the polished bevel meets the blade face: a slow wave, like the line on a forged knife. */
const bevelAt = (u: number) => 0.2 + 0.028 * Math.sin(u * 23) + 0.016 * Math.sin(u * 51 + 1);

const STEPS = 90;
export function bladeBody() {
  const rings: Ring[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS, x = -u * BLADE, e = edgeAt(u), s = spineAt(u), h = s - e;
    const b = e + Math.min(h * 0.5, bevelAt(u)), t = 0.052 * (1 - 0.72 * u);
    rings.push([[x, b, 0.026 * (1 - 0.5 * u)], [x, e + h * 0.6, t * 0.86], [x, s - 0.02 * h, t], [x, s, t * 0.6], [x, s, -t * 0.6], [x, s - 0.02 * h, -t], [x, e + h * 0.6, -t * 0.86], [x, b, -0.026 * (1 - 0.5 * u)]]);
  }
  const g = loft(rings, false);
  // A hand-ground face is slightly crowned. Bending the normals shows that without moving the surface.
  const n = g.getAttribute('normal') as BufferAttribute, at = g.getAttribute('position');
  for (let i = 0; i < n.count; i++) {
    if (i % 8 === 3 || i % 8 === 4) continue; // the spine keeps its own
    const u = -at.getX(i) / BLADE, mid = (edgeAt(u) + spineAt(u)) / 2 + 0.1, z = Math.sign(at.getZ(i));
    const v = [0.34 * Math.sin(u * 5.2 + 0.6), (at.getY(i) - mid) * 1.15, z], d = Math.hypot(...v);
    n.setXYZ(i, v[0] / d, v[1] / d, v[2] / d);
  }
  return g;
}

/** The bevel keeps its rest heights so the scene can chip the edge when the knife is dull. */
export function bladeBevel() {
  const rings: Ring[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS, x = -u * BLADE, e = edgeAt(u), h = spineAt(u) - e;
    const b = e + Math.min(h * 0.5, bevelAt(u)), t = 0.026 * (1 - 0.5 * u);
    rings.push([[x, b, t], [x, e, 0.002], [x, e, -0.002], [x, b, -t]]);
  }
  return loft(rings, false);
}

/** 0..0.09: how far the dull edge has rolled or chipped at this point. */
export function chipAt(u: number) {
  const n = Math.sin(u * 61) * Math.sin(u * 37 + 2) + 0.5 * Math.sin(u * 127 + 1);
  return 0.012 + 0.045 * Math.max(0, n - 0.35);
}

/** A wa-handle: octagonal, slightly fuller at the butt. Flat shaded by the caller. */
export function handle(from: number, to: number, scale = 1) {
  const rings: Ring[] = [], steps = 10;
  const ring = (x: number, k: number): Ring => {
    const h = 0.29 * k * scale, w = 0.22 * k * scale, c = 0.44;
    return ([[h, -w * c], [h * c, -w], [-h * c, -w], [-h, -w * c], [-h, w * c], [-h * c, w], [h * c, w], [h, w * c]] as const)
      .map(([y, z]) => [x, 0.72 + y, z] as [number, number, number]);
  };
  rings.push(ring(from, 0.02));
  for (let i = 0; i <= steps; i++) { const t = i / steps; rings.push(ring(from + (to - from) * t, 0.88 + 0.16 * t)); }
  rings.push(ring(to + 0.04, 0.9), ring(to + 0.04, 0.02));
  return loft(rings, true);
}

// ── The piece ──────────────────────────────────────────────────────────
/** A boned thigh: pale meat with a golden skin draped over it. */
export const PIECE = { x: 1.55, y: 0.66, z: 1.42 };
export const TOP = PIECE.y + 0.22;
const SLICES = 30, AROUND = 72, DRAPE = 44, SKIN = 0.05;
/** Radii of the cut face's rings, 0 at the middle and 1 at the outside. */
const FACE = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.82, 0.93, 1], RINGS = FACE.length - 1;

const bump = (a: number, b: number) =>
  0.55 * Math.sin(a * 2.1 + b * 1.7) + 0.35 * Math.sin(a * 3.7 - b * 2.6 + 1) + 0.12 * Math.sin(a * 8.3 + b * 6.1);

/** Outline at depth z (signed), pushed out by `lift`: wide at one end, with a fold across the top. */
function outline(angle: number, z: number, lift = 0): [number, number] {
  const t = Math.min(1, Math.abs(z) / PIECE.z), taper = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.7)));
  const c = Math.cos(angle), s = Math.sin(angle), wob = 1 + 0.075 * bump(angle, z * 1.6);
  const x = Math.sign(c) * Math.pow(Math.abs(c), 0.9) * (PIECE.x * (0.2 + 0.8 * taper) * wob * (z > 0 ? 1 : 0.86) + lift) + 0.2 * z;
  const fold = 0.1 * Math.exp(-(((c * 1.5 - 0.35 - z * 0.35) / 0.3) ** 2));
  const top = PIECE.y * (0.16 + 0.84 * taper) * (1 + 0.2 * c - fold * 1.6) * wob;
  const y = s >= 0 ? Math.pow(s, 0.74) * (top + lift) : Math.max(-0.17, s * 0.26) * (0.4 + 0.6 * taper);
  return [x, y + 0.18];
}

interface Layer { geometry: BufferGeometry; rest: Float32Array }
export interface Half { meat: Layer; skin: Layer; face: Layer; side: 1 | -1 }
const layer = (geometry: BufferGeometry): Layer => ({ geometry, rest: (geometry.getAttribute('position').array as Float32Array).slice() });

/** One half of the piece. side 1 is the half nearer the reader. */
export function half(side: 1 | -1): Half {
  const facing = (rings: Ring[]) => (side === -1 ? rings : rings.map((r) => r.slice().reverse()));
  const at = (i: number, n: number, reach = 1) => side * PIECE.z * reach * Math.sin((i / n) * Math.PI * 0.5);
  const body: Ring[] = [];
  for (let i = 0; i <= SLICES; i++) {
    const z = at(i, SLICES);
    body.push(Array.from({ length: AROUND }, (_, j) => { const [x, y] = outline((j / AROUND) * Math.PI * 2, z); return [x, y, z]; }));
  }
  const end = body[SLICES], cx = end.reduce((n, p) => n + p[0], 0) / AROUND, cy = end.reduce((n, p) => n + p[1], 0) / AROUND;
  body.push(end.map(() => [cx, cy, side * PIECE.z * 1.01]));

  // The skin has its own wavy hem, and is tucked down to the meat on every edge so it reads as a layer.
  const drape: Ring[] = [];
  const hem = (z: number) => [0.2 + 0.16 * Math.sin(z * 3.1) + 0.07 * Math.sin(z * 8 + 1), Math.PI - 0.12 - 0.17 * Math.sin(z * 2.6 + 2) - 0.06 * Math.sin(z * 9)];
  const strip = (z: number, lift: number): Ring => {
    const [lo, hi] = hem(z);
    return Array.from({ length: DRAPE + 1 }, (_, j) => {
      const k = j / DRAPE, tuck = Math.min(1, Math.min(j, DRAPE - j) / 1.5);
      const [x, y] = outline(lo + (hi - lo) * k, z, lift * tuck - 0.012 * (1 - tuck));
      return [x, y, z];
    });
  };
  drape.push(strip(0, 0));
  for (let i = 0; i <= SLICES; i++) drape.push(strip(at(i, SLICES, 0.95), SKIN * (i > SLICES - 2 ? (SLICES - i) * 0.5 : 1)));

  const face: Ring[] = FACE.map((k) => Array.from({ length: AROUND }, (_, j) => {
    const [x, y] = outline((j / AROUND) * Math.PI * 2, 0); return [x * k, 0.42 + (y - 0.42) * k, 0];
  }));
  const flesh = loft(side === 1 ? face.map((r) => r.slice().reverse()) : face, true);
  // Meat inside, a thin band of fat at the rim. The scene gives each its own material.
  const band = AROUND * 6;
  flesh.addGroup(0, band * (RINGS - 1), 0); flesh.addGroup(band * (RINGS - 1), band, 1);
  return { meat: layer(loft(facing(body), true)), skin: layer(loft(facing(drape), false)), face: layer(flesh), side };
}

export interface Push { depth: number; press: number; shear: number; rag: number }

/** Moves a half's vertices for the current cut. depth 0..1, press 0..1 (dent under a dull edge), shear in world units. */
export function deform({ geometry, rest }: Layer, side: 1 | -1, p: Push, isFace: boolean) {
  const attr = geometry.getAttribute('position') as BufferAttribute, out = attr.array as Float32Array;
  const top = TOP, edge = top * (1 - p.depth);
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i + 1], z = rest[i + 2], far = Math.abs(z);
    const near = Math.exp(-((far / 0.62) ** 2)), up = Math.max(0, Math.min(1, y / top));
    const dent = p.press * 0.52 * near * up * up * (1 - 0.35 * p.depth);
    let ny = y - dent, nz = z + side * p.press * 0.2 * Math.sin(Math.min(1, far / PIECE.z) * Math.PI) * (1 - up * 0.4);
    // Above the edge the two halves are already parted.
    if (y > edge) nz += side * (0.035 + (y - edge) * 0.17) * Math.exp(-far / 0.9) * Math.min(1, p.depth * 6);
    if ((isFace || far < 1e-4) && p.rag > 0) {
      const tear = Math.sin(y * 30 + Math.sin(x * 3) * 1.6) * 0.6 + Math.sin(x * 11 + y * 17) * 0.5;
      nz += side * p.rag * 0.085 * (tear - 0.4) * Math.min(1, up * 4);
    }
    out[i] = x + p.shear * up * Math.exp(-far / 0.8);
    out[i + 1] = ny; out[i + 2] = nz;
  }
  attr.needsUpdate = true;
  geometry.computeVertexNormals();
}
