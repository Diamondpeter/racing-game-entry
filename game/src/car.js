// Sunset Ridge Rush — car physics.
// One file, one job: how a car moves. A simple arcade model with real feel:
// throttle builds speed, steering bites harder the faster you go (up to a
// point), the tail steps out when you throw it into a corner, grass drags,
// and a boost pad shoves you forward. Used by the player and by the AI.

import { PLAYER } from './config.js';

export function makeCar(style, x, y, heading) {
  return {
    name: style.name,
    color: style.color,
    number: style.number,
    x,
    y,
    heading,
    speed: 0, // forward speed along the heading, world units / second
    slip: 0, // sideways velocity: what makes a drift look and feel like one
    steer: 0, // -1..1, smoothed steering input
    offRoad: false,
    onOil: false,
    boostTimer: 0,
    boostFlash: 0,
    trackIndex: 0,
    lateral: 0,
    lap: 1,
    progress: 0, // distance along the racing line this lap
    raceProgress: 0, // laps completed * lap length + progress: the ranking score
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    skidding: false,
    finishedLapFlag: false,
  };
}

// Drive one physics step. Input is { throttle: 0..1, brake: 0..1, steer: -1..1 }.
// dt is seconds. Returns nothing; the car is mutated in place.
export function stepCar(car, input, dt, tuning = PLAYER) {
  const boost = car.boostTimer > 0 ? 1.55 : 1;
  if (car.boostTimer > 0) car.boostTimer -= dt;
  if (car.boostFlash > 0) car.boostFlash -= dt;

  // Smooth the steering so the wheel feels weighted, not twitchy.
  const steerTarget = input.steer || 0;
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 9);

  // Throttle, braking and reversing.
  if (input.throttle > 0) {
    car.speed += tuning.accel * boost * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (car.speed > 12) {
      car.speed -= tuning.brake * input.brake * dt;
    } else {
      car.speed -= tuning.accel * 0.55 * input.brake * dt; // reverse
    }
  }
  // Rolling drag, plus a heavy drag penalty for running on the grass.
  const drag = car.offRoad ? tuning.offTrackDrag : 0.12;
  car.speed -= car.speed * drag * dt;
  if (!input.throttle && !input.brake) {
    car.speed -= Math.sign(car.speed) * 26 * dt;
    if (Math.abs(car.speed) < 4) car.speed = 0;
  }
  const top = tuning.topSpeed * boost;
  if (car.speed > top) car.speed = top;
  if (car.speed < -tuning.reverseTop) car.speed = -tuning.reverseTop;

  // Steering: full lock at low speed, less as speed rises, none in reverse
  // beyond a crawl. Hard steering at speed builds slip: the drift.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const steerAuthority = 1 - 0.55 * speedFactor;
  car.heading += car.steer * tuning.steerRate * steerAuthority * Math.sign(car.speed || 1) * dt;
  // Scrub speed in hard corners: throwing the car around at full speed
  // costs pace, so braking early for a corner is the fast way through.
  if (Math.abs(car.steer) > 0.7 && Math.abs(car.speed) > tuning.topSpeed * 0.62) {
    car.speed -= car.speed * 0.55 * dt;
  }
  const driftBuild = Math.abs(car.steer) * speedFactor * (input.throttle > 0 ? 1 : 0.6);
  car.slip += (driftBuild * 46 * Math.sign(car.steer) - car.slip) * Math.min(1, dt * 3.2);
  const grip = car.offRoad ? tuning.offTrackGrip : car.onOil ? 2.0 : tuning.grip;
  car.slip -= car.slip * grip * dt;
  car.skidding = Math.abs(car.slip) > 26 && Math.abs(car.speed) > 200;

  // Integrate: forward along the heading plus the sideways drift.
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const px = -fy;
  const py = fx;
  car.x += (fx * car.speed + px * car.slip) * dt;
  car.y += (fy * car.speed + py * car.slip) * dt;
}

// Shove a car away from a solid obstacle: bounce it back and scrub speed.
export function bounceCar(car, nx, ny, strength = 1) {
  const dot = Math.cos(car.heading) * nx + Math.sin(car.heading) * ny;
  if (dot > 0) {
    car.speed *= 0.45;
    car.x += nx * 14 * strength;
    car.y += ny * 14 * strength;
    car.slip += 40 * strength * (Math.random() > 0.5 ? 1 : -1);
  }
}

// Two cars touching: push them apart and trade a little speed. Returns true
// when a bump actually happened (so the game can play a thud).
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 34;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.92;
  b.speed = avg * 0.92;
  return true;
}
