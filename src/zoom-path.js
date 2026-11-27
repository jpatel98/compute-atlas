import { Vector3, MathUtils } from 'three';

// One scene, six nested frames. Coordinates are glTF's Y-up convention.
// Presentation ratios are illustrative, not a calibrated physical microscope.
const definitions = [
  { parent: null, offset: [0, 0, 0], ratio: 1, center: [0, 1.2, 0], span: 19, view: [10, 8, 12] },
  { parent: 0, offset: [4.6, .15, 3.6], ratio: 1, center: [0, 1.15, .3], span: 3.3, view: [4, 3, 8] },
  { parent: 1, offset: [-.17, 1.43, 1.17], ratio: .0225, center: [0, .2, 0], span: .18, view: [4, 9, 10] },
  { parent: 2, offset: [1.98, .21, 1.2], ratio: .6 / 3.5, center: [0, .25, 0], span: .02025, view: [4, 6, 9] },
  { parent: 3, offset: [.85, .64, .85], ratio: .025, center: [0, .55, 0], span: .000675, view: [4, 7, 10] },
  { parent: 4, offset: [1.7, .06, 1.55], ratio: .025, center: [-.25, -.25, .25], span: .0000135, view: [4, 5, 10] },
];
export const frames = [];
for (const d of definitions) {
  const parent = frames[d.parent];
  const scale = d.ratio * (parent?.scale ?? 1);
  const origin = new Vector3(...d.offset).multiplyScalar(parent?.scale ?? 1).add(parent?.origin ?? new Vector3());
  frames.push({ ...d, scale, origin, focus: new Vector3(...d.center).multiplyScalar(scale).add(origin), direction: new Vector3(...d.view).normalize() });
}
export function sampleJourney(progress) {
  const p = MathUtils.clamp(progress, 0, 5);
  const index = Math.min(4, Math.floor(p));
  const t = MathUtils.smoothstep(p - index, .08, .96);
  const a = frames[index], b = frames[index + 1];
  const ratio = b.span / a.span;
  const span = a.span * Math.pow(ratio, t);
  // Track toward a tiny target while it is still in the wide view. Linear tracking
  // would fly past the target before reaching it at microscopic magnification.
  const tracking = (1 - Math.pow(ratio, t)) / (1 - ratio);
  return { index, t, span, unit: span / 9.4, focus: a.focus.clone().lerp(b.focus, tracking), direction: a.direction.clone().lerp(b.direction, t).normalize() };
}
