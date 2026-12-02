// Sunset Ridge Rush — the circuit itself.
// One file, one job: turn the control points into a sampled racing line and
// answer every geometric question the cars ask: where am I on the track,
// how far off the racing line am I, which way does the road bend next.

import { CONTROL_POINTS, ROAD_HALF_WIDTH, SAMPLES_PER_SEGMENT } from './config.js';

// A closed Catmull-Rom spline through the control points. Returns an array of
// sampled points, each with x, y, heading (radians) and distance from the
// start of the loop, plus the total lap length.
export function buildTrack(points) {
  const n = points.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const t = j / SAMPLES_PER_SEGMENT;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      samples.push({ x, y, heading: 0, dist: 0 });
    }
  }
  // Headings and cumulative distance along the loop.
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
    total += seg;
  }
  return { samples, length: total };
}

// Find the sample nearest to (x, y). The search starts at a hint index and
// scans a window either side, which is fast and never jumps across the loop.
export function nearestSample(track, x, y, hint) {
  const { samples } = track;
  const count = samples.length;
  let best = hint % count;
  let bestD = Infinity;
  const window = 90;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % count) + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the racing line: positive is to the left of the
// direction of travel. Also returns the sample for convenience.
export function trackPosition(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint);
  const s = track.samples[near.index];
  const dx = x - s.x;
  const dy = y - s.y;
  const lateral = -Math.sin(s.heading) * dx + Math.cos(s.heading) * dy;
  return { index: near.index, sample: s, lateral, offRoad: Math.abs(lateral) > ROAD_HALF_WIDTH };
}

// A point on the track at a given progress (0..1 around the loop) and lateral
// offset in world units. Used to place furniture and to spawn the cars.
export function pointAt(track, progress, lateral) {
  const d = ((progress % 1) + 1) % 1 * track.length;
  const { samples } = track;
  let i = Math.floor((d / track.length) * samples.length) % samples.length;
  const s = samples[i];
  return {
    x: s.x - Math.sin(s.heading) * lateral,
    y: s.y + Math.cos(s.heading) * lateral,
    heading: s.heading,
  };
}

// How sharply the road bends a little way ahead (0 = straight, 1 = hairpin).
// Rivals read this to decide when to brake.
export function curvatureAhead(track, index, lookAheadSamples) {
  const { samples } = track;
  const count = samples.length;
  const a = samples[index].heading;
  const b = samples[(index + lookAheadSamples) % count].heading;
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.abs(diff);
}

// World bounds of the whole circuit, for the camera and the backdrop.
export function trackBounds(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  return { minX, minY, maxX, maxY };
}
