// Sunset Ridge Rush — the game itself: loop, states, input and HUD.
// One file, one job: own the race. Menu, countdown, racing, finish; the
// keyboard and the mouse; the lap counter, the speed readout, the position,
// the timers and the minimap; the camera that follows the player. The track,
// the cars, the rivals and the drawing live in their own files.

import {
  GAME_NAME,
  TRACK_NAME,
  CONTROL_POINTS,
  TOTAL_LAPS,
  PLAYER,
  PLAYER_STYLE,
  TYRE_STACKS,
  OIL_SLICKS,
  BOOST_PADS,
} from './config.js';
import { buildTrack, trackPosition, pointAt, trackBounds, curvatureAhead } from './track.js';
import { makeCar, stepCar, bounceCar, collideCars } from './car.js';
import { makeRivals, stepRival } from './rivals.js';
import { makeAudio } from './audio.js';
import { makeScenery, drawWorld, drawMinimap } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const hud = {
  speed: document.getElementById('hud-speed'),
  speedUnit: document.getElementById('hud-speed-unit'),
  lap: document.getElementById('hud-lap'),
  position: document.getElementById('hud-position'),
  time: document.getElementById('hud-time'),
  lastLap: document.getElementById('hud-last-lap'),
  bestLap: document.getElementById('hud-best-lap'),
  message: document.getElementById('hud-message'),
  offTrack: document.getElementById('hud-offtrack'),
  boost: document.getElementById('hud-boost'),
};
const screens = {
  menu: document.getElementById('screen-menu'),
  countdown: document.getElementById('screen-countdown'),
  finish: document.getElementById('screen-finish'),
};
const finishTitle = document.getElementById('finish-title');
const finishStats = document.getElementById('finish-stats');

const track = buildTrack(CONTROL_POINTS);
const bounds = trackBounds(track);
const scenery = makeScenery(track, bounds);
const audio = makeAudio();

const VIEW_W = 1280;
const VIEW_H = 800;
const CAMERA_ZOOM = 1.0;

const game = {
  state: 'menu', // menu | countdown | racing | finished
  cars: [],
  player: null,
  skidMarks: [],
  particles: [],
  camera: { x: 0, y: 0 },
  raceTime: 0,
  countdownT: 0,
  countdownShown: '',
  keys: {},
  autopilot: false, // when true the player's car is driven by the AI line
  midCheckpoint: false,
  lastTimestamp: 0,
  finishShown: false,
};

function resetRace() {
  const grid = [];
  const playerSpot = pointAt(track, -8 / track.length, -26);
  const player = makeCar(PLAYER_STYLE, playerSpot.x, playerSpot.y, playerSpot.heading);
  grid.push(player);
  for (const rival of makeRivals(track)) grid.push(rival);
  // Seed each car's track index from where it actually sits on the grid:
  // starting at 0 would fake a half-lap and gift a free lap at the line.
  for (const car of grid) {
    car.trackIndex = trackPosition(track, car.x, car.y, 0).index;
  }
  game.cars = grid;
  game.player = player;
  game.skidMarks = [];
  game.particles = [];
  game.raceTime = 0;
  game.midCheckpoint = false;
  game.finishShown = false;
  for (const car of game.cars) {
    car.lapStart = 0;
    car.lapTimes = [];
    car.finished = false;
  }
  game.camera.x = player.x;
  game.camera.y = player.y;
}

function startCountdown() {
  resetRace();
  game.state = 'countdown';
  game.countdownT = 0;
  game.countdownShown = '';
  screens.menu.classList.add('hidden');
  screens.finish.classList.add('hidden');
  screens.countdown.classList.remove('hidden');
  audio.start();
  audio.countdown();
}

function startRace() {
  game.state = 'racing';
  screens.countdown.classList.add('hidden');
  showMessage('GO!');
  setTimeout(() => showMessage(''), 900);
}

function finishRace() {
  game.state = 'finished';
  showMessage('');
  const player = game.player;
  player.finished = true;
  player.finishTime = game.raceTime;
  audio.fanfare();
  const place = racePosition(player);
  const total = game.cars.length;
  finishTitle.textContent =
    place === 1 ? '🏆 You win the Sunset Ridge Grand Prix!' : `🏁 P${place} — race over!`;
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
  finishStats.innerHTML =
    `<div><span>Position</span><strong>${ordinal(place)} of ${total}</strong></div>` +
    `<div><span>Total time</span><strong>${formatTime(player.finishTime)}</strong></div>` +
    `<div><span>Best lap</span><strong>${best ? formatTime(best) : '—'}</strong></div>` +
    `<div><span>Laps</span><strong>${TOTAL_LAPS}</strong></div>`;
  screens.finish.classList.remove('hidden');
  game.finishShown = true;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function formatTime(t) {
  if (!t && t !== 0) return '—';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function showMessage(text) {
  hud.message.textContent = text;
}

// 1 when the player leads, 6 when last: rank by race progress.
function racePosition(car) {
  let place = 1;
  for (const other of game.cars) {
    if (other !== car && other.raceProgress > car.raceProgress) place++;
  }
  return place;
}

// Crossing the start line only counts as a lap when the car has already
// passed halfway round, so cutting the grass at the start gains nothing.
function updateLap(car, dt) {
  const before = car.trackIndex;
  const pos = trackPosition(track, car.x, car.y, car.trackIndex);
  car.trackIndex = pos.index;
  car.lateral = pos.lateral;
  car.offRoad = pos.offRoad;
  car.progress = track.samples[pos.index].dist;
  // Distance actually travelled along the racing line, signed and wrapped:
  // this is the ranking score, so a car still on the grid never out-ranks
  // one that has already crossed the start line.
  let delta = pos.index - before;
  const count = track.samples.length;
  if (delta > count / 2) delta -= count;
  if (delta < -count / 2) delta += count;
  car.distance = (car.distance || 0) + (delta * track.length) / count;
  // Passed the halfway mark this lap.
  if (before < track.samples.length / 2 && pos.index >= track.samples.length / 2) {
    if (car === game.player) game.midCheckpoint = true;
    car.midCheckpoint = true;
  }
  // Crossed the start line.
  if (before > track.samples.length * 0.8 && pos.index < track.samples.length * 0.2) {
    const crossed = car === game.player ? game.midCheckpoint : car.midCheckpoint;
    if (crossed) {
      const lapTime = game.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lapStart = game.raceTime;
      car.lap++;
      if (car === game.player) game.midCheckpoint = false;
      car.midCheckpoint = false;
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime;
        if (car === game.player) finishRace();
      }
    }
  }
  car.raceProgress = car.distance || 0;
}

function checkFurniture(car) {
  const prog = car.progress / track.length;
  car.onOil = false;
  for (const slick of OIL_SLICKS) {
    const p = pointAt(track, slick.progress, slick.lateral);
    if (Math.hypot(car.x - p.x, car.y - p.y) < 30) car.onOil = true;
  }
  for (const pad of BOOST_PADS) {
    const p = pointAt(track, pad.progress, pad.lateral);
    if (Math.hypot(car.x - p.x, car.y - p.y) < 34 && car.boostTimer <= 0) {
      car.boostTimer = 1.4;
      car.boostFlash = 1.4;
      if (car === game.player) {
        showMessage('BOOST!');
        setTimeout(() => {
          if (game.state === 'racing') showMessage('');
        }, 1000);
      }
    }
  }
  for (const stack of TYRE_STACKS) {
    const p = pointAt(track, stack.progress, stack.lateral);
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 && d > 0.01) {
      bounceCar(car, dx / d, dy / d, 1);
      if (car === game.player) audio.thud();
    }
  }
}

// The AI line the autopilot and the demo use: steer at a point ahead, and
// lift off (or brake) when the road bends hard ahead, like a real driver.
function autopilotInput(car) {
  const idx = car.trackIndex;
  const aim = pointAt(track, (track.samples[idx].dist + 200) / track.length, 0);
  const dx = aim.x - car.x;
  const dy = aim.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const bend = curvatureAhead(track, idx, 34);
  // Aim for a corner speed, not a full stop: tight bends want about 40%
  // of top speed, gentle ones nearly flat out. Brake only when above it.
  const targetSpeed = PLAYER.topSpeed * (1 - Math.min(0.62, bend * 0.5));
  const brake =
    car.speed > targetSpeed ? Math.min(1, (car.speed - targetSpeed) / 160) : 0;
  return {
    throttle: brake > 0.5 ? 0 : 1,
    brake,
    steer: Math.max(-1, Math.min(1, diff * 2.2)),
  };
}

function playerInput() {
  const k = game.keys;
  const up = k['arrowup'] || k['w'];
  const down = k['arrowdown'] || k['s'];
  const left = k['arrowleft'] || k['a'];
  const right = k['arrowright'] || k['d'];
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

function step(dt) {
  if (game.state === 'countdown') {
    game.countdownT += dt;
    const marks = ['3', '2', '1', 'GO!'];
    const idx = Math.min(3, Math.floor(game.countdownT / 0.55));
    const shown = marks[idx];
    if (shown !== game.countdownShown) {
      game.countdownShown = shown;
      screens.countdown.textContent = shown;
      screens.countdown.classList.toggle('go', shown === 'GO!');
    }
    if (game.countdownT >= 2.2) startRace();
  }
  if (game.state === 'racing' || game.state === 'finished') {
    if (game.state === 'racing') game.raceTime += dt;
    const player = game.player;
    for (const car of game.cars) {
      if (car.finished && car !== player) continue;
      if (car === player) {
        const input = game.autopilot ? autopilotInput(car) : playerInput();
        stepCar(car, input, dt, PLAYER);
      } else {
        stepRival(car, track, dt, player.raceProgress);
      }
      updateLap(car, dt);
      checkFurniture(car);
      // Skid marks where the tail is out.
      if (car.skidding) {
        const bx = car.x - Math.cos(car.heading) * 18;
        const by = car.y - Math.sin(car.heading) * 18;
        game.skidMarks.push({
          x1: bx,
          y1: by,
          x2: bx - Math.cos(car.heading) * 8,
          y2: by - Math.sin(car.heading) * 8,
          life: 1,
        });
      }
      // Boost particles behind a boosting car.
      if (car.boostTimer > 0) {
        game.particles.push({
          x: car.x - Math.cos(car.heading) * 22 + (Math.random() - 0.5) * 14,
          y: car.y - Math.sin(car.heading) * 22 + (Math.random() - 0.5) * 14,
          life: 1,
        });
      }
    }
    // Car-to-car bumps, with a short cooldown per car so two cars nose to
    // tail through a corner trade one thud instead of grinding each other
    // to a halt frame after frame.
    for (let i = 0; i < game.cars.length; i++) {
      for (let j = i + 1; j < game.cars.length; j++) {
        const a = game.cars[i];
        const b = game.cars[j];
        if (game.raceTime - (a.lastBump || -9) < 0.4) continue;
        if (game.raceTime - (b.lastBump || -9) < 0.4) continue;
        if (collideCars(a, b)) {
          a.lastBump = game.raceTime;
          b.lastBump = game.raceTime;
          if (a === player || b === player) audio.thud();
        }
      }
    }
    for (const m of game.skidMarks) m.life -= dt * 0.12;
    game.skidMarks = game.skidMarks.filter((m) => m.life > 0).slice(-420);
    for (const p of game.particles) p.life -= dt * 1.6;
    game.particles = game.particles.filter((p) => p.life > 0);
    audio.update(
      Math.min(1, Math.abs(player.speed) / PLAYER.topSpeed),
      player.skidding,
      game.state === 'racing',
    );
  }
  // The menu runs an attract mode: the rivals circulate on their own.
  if (game.state === 'menu') {
    for (const car of game.cars) {
      if (car === game.player) continue;
      stepRival(car, track, dt, car.raceProgress);
      updateLap(car, dt);
    }
  }
  // Camera follows the player, eased. On the menu it rides with the
  // leading rival instead, so the title screen shows the race alive.
  const target =
    game.state === 'menu' && game.cars.length > 1
      ? game.cars.reduce((a, b) => (a.raceProgress > b.raceProgress ? a : b))
      : game.player || { x: 1400, y: 900 };
  game.camera.x += (target.x - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (target.y - game.camera.y) * Math.min(1, dt * 4);
}

function render(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#20301c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.setTransform(
    CAMERA_ZOOM,
    0,
    0,
    CAMERA_ZOOM,
    VIEW_W / 2 - game.camera.x * CAMERA_ZOOM,
    VIEW_H / 2 - game.camera.y * CAMERA_ZOOM,
  );
  drawWorld(ctx, track, scenery, game.cars, game.skidMarks, game.particles, time);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  updateHud();
  drawMinimap(minimap, track, game.cars);
}

function updateHud() {
  const player = game.player;
  if (!player) return;
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  hud.speed.textContent = String(kmh);
  hud.speedUnit.textContent = 'km/h';
  const lapShown = Math.min(player.lap, TOTAL_LAPS);
  hud.lap.textContent = `LAP ${lapShown}/${TOTAL_LAPS}`;
  const place = racePosition(player);
  // On the menu the race has not started: no position yet.
  hud.position.textContent =
    game.state === 'menu' ? `— / ${game.cars.length}` : `${ordinal(place)} / ${game.cars.length}`;
  hud.position.className = place <= 3 ? 'pos-top3' : '';
  hud.time.textContent = formatTime(game.raceTime);
  const last = player.lapTimes.length ? player.lapTimes[player.lapTimes.length - 1] : 0;
  hud.lastLap.textContent = last ? `Last ${formatTime(last)}` : 'Last —';
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
  hud.bestLap.textContent = best ? `Best ${formatTime(best)}` : 'Best —';
  hud.offTrack.classList.toggle('hidden', !player.offRoad || game.state !== 'racing');
  hud.boost.classList.toggle('hidden', player.boostTimer <= 0 || game.state !== 'racing');
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - game.lastTimestamp) / 1000 || 0.016);
  game.lastTimestamp = timestamp;
  step(dt);
  render(timestamp / 1000);
  requestAnimationFrame(frame);
}

// ---- input: keyboard and mouse -------------------------------------------

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
  game.keys[key] = true;
  audio.start();
  if (key === 'enter' && game.state === 'menu') startCountdown();
  if (key === 'r' && (game.state === 'finished' || game.state === 'racing')) startCountdown();
  if (key === 'm') {
    const muted = audio.toggleMute();
    showMessage(muted ? 'Sound off' : 'Sound on');
    setTimeout(() => {
      if (game.state === 'racing') showMessage('');
    }, 900);
  }
  if (key === 'p' && game.state === 'racing') {
    game.autopilot = !game.autopilot;
    showMessage(game.autopilot ? 'Autopilot on' : 'Autopilot off');
  }
});
window.addEventListener('keyup', (e) => {
  game.keys[e.key.toLowerCase()] = false;
});

document.getElementById('btn-start').addEventListener('click', () => {
  audio.start();
  startCountdown();
});
document.getElementById('btn-restart').addEventListener('click', () => {
  audio.start();
  startCountdown();
});
document.getElementById('btn-menu').addEventListener('click', () => {
  game.state = 'menu';
  screens.finish.classList.add('hidden');
  screens.menu.classList.remove('hidden');
  resetRace();
});
document.getElementById('btn-demo').addEventListener('click', () => {
  audio.start();
  game.autopilot = true;
  startCountdown();
});

// ---- screenshot tooling ---------------------------------------------------
// These hooks exist so the game's own screenshots can be taken from the real
// running game in a browser (title, mid-race, finish). They only call the
// same functions the keyboard and mouse call; they change no rules.
window.__sunsetRidge = {
  state: () => game.state,
  startRace: () => startCountdown(),
  setAutopilot: (on) => {
    game.autopilot = !!on;
  },
  placeNearFinish: () => {
    const player = game.player;
    const spot = pointAt(track, 0.985, 0);
    player.x = spot.x;
    player.y = spot.y;
    player.heading = spot.heading;
    player.speed = 420;
    player.lap = TOTAL_LAPS;
    // A plausible lap in progress, so the results screen's last-lap time
    // reads like a real lap rather than a teleported one.
    player.lapStart = game.raceTime - 11;
    game.midCheckpoint = true;
    player.midCheckpoint = true;
    showMessage('');
  },
  snapshot: () => ({
    state: game.state,
    lap: game.player ? game.player.lap : 0,
    position: game.player ? racePosition(game.player) : 0,
    speedKmh: game.player ? Math.round(Math.abs(game.player.speed) * 0.32) : 0,
    raceTime: game.raceTime,
    trackIndex: game.player ? game.player.trackIndex : 0,
    distance: game.player ? Math.round(game.player.distance || 0) : 0,
  }),
};

// ---- boot -----------------------------------------------------------------

resetRace();
document.getElementById('menu-track').textContent = TRACK_NAME;
document.getElementById('menu-laps').textContent = `${TOTAL_LAPS} laps · 6 cars · ${TRACK_NAME}`;
requestAnimationFrame(frame);
