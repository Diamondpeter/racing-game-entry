// Sunset Ridge Rush — the rival drivers.
// One file, one job: five AI cars that race the player. Each follows the
// racing line with its own lane and skill, brakes for corners by reading the
// bend ahead, and rubber-bands gently so the field stays close for a whole
// race instead of spreading out and getting lonely.

import { RIVALS, PLAYER } from './config.js';
import { makeCar, stepCar } from './car.js';
import { pointAt, curvatureAhead } from './track.js';

export function makeRivals(track) {
  return RIVALS.map((style, i) => {
    // Staggered grid slots behind the start line, alternating lanes.
    const slot = i + 1;
    const back = 46 + Math.floor(slot / 2) * 44;
    const lateral = slot % 2 === 0 ? -26 : 26;
    const spot = pointAt(track, -back / track.length, lateral);
    const car = makeCar(style, spot.x, spot.y, spot.heading);
    car.skill = style.skill;
    car.lane = lateral + (Math.random() * 16 - 8);
    car.lap = 1;
    car.trackIndex = 0;
    return car;
  });
}

// One AI step: look ahead down the racing line, pick a speed for the corner
// coming up, steer towards a point a little ahead of the car.
export function stepRival(car, track, dt, playerProgress) {
  const lookAhead = 26;
  const idx = car.trackIndex;
  const bend = curvatureAhead(track, idx, lookAhead);
  // Corner speed: tight bends demand a lift, straights are flat out.
  const cornerFactor = 1 - Math.min(0.55, bend * 0.9);
  let target = PLAYER.topSpeed * car.skill * cornerFactor;
  // Gentle rubber-band: a rival far behind the player finds a little extra,
  // one far ahead eases off, so the pack stays in touch.
  const gap = playerProgress - car.raceProgress;
  if (gap > 500) target *= 1.08;
  else if (gap < -700) target *= 0.94;
  if (car.boostTimer > 0) target *= 1.3;

  const aim = pointAt(track, (track.samples[idx].dist + 150) / track.length, car.lane * 0.5);
  const dx = aim.x - car.x;
  const dy = aim.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const input = { throttle: 0, brake: 0, steer };
  if (car.speed < target) input.throttle = 1;
  else if (car.speed > target + 40) input.brake = 0.7;
  stepCar(car, input, dt, PLAYER);
}
