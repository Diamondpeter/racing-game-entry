// Sunset Ridge Rush — everything the eye sees.
// One file, one job: draw the world on the canvas. The sunset-hour circuit
// (grass, trees, grandstand, kerbs), the cars with their numbers and drift
// marks, the boost flares and the minimap. No images are loaded: every
// pixel is drawn from code, so the game needs no asset files at all.

import { COLORS, ROAD_HALF_WIDTH, TYRE_STACKS, OIL_SLICKS, BOOST_PADS } from './config.js';
import { pointAt } from './track.js';

// Deterministic scatter of trees and grass patches, seeded so the backdrop
// looks the same every run. Trees never land on the road.
function scatterTrees(track, bounds, count) {
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const trees = [];
  let guard = 0;
  while (trees.length < count && guard < count * 40) {
    guard++;
    const x = bounds.minX - 120 + rnd() * (bounds.maxX - bounds.minX + 240);
    const y = bounds.minY - 120 + rnd() * (bounds.maxY - bounds.minY + 240);
    let clear = true;
    for (let i = 0; i < track.samples.length; i += 6) {
      const s = track.samples[i];
      if (Math.hypot(s.x - x, s.y - y) < ROAD_HALF_WIDTH + 46) {
        clear = false;
        break;
      }
    }
    if (clear) trees.push({ x, y, r: 16 + rnd() * 15 });
  }
  return trees;
}

export function makeScenery(track, bounds) {
  return {
    trees: scatterTrees(track, bounds, 90),
    patches: scatterTrees(track, bounds, 40).map((t) => ({ x: t.x, y: t.y, r: t.r * 2.4 })),
  };
}

// Trace the racing line as a canvas path so the road can be stroked in layers.
function traceLine(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

export function drawWorld(ctx, track, scenery, cars, skidMarks, particles, time) {
  const { samples } = track;
  // Grass.
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(-400, -400, 3600, 2800);
  ctx.fillStyle = COLORS.grassB;
  for (const p of scenery.patches) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy run-off outside the hairpin and the north sweeper.
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.arc(2490, 1090, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(700, 470, 120, 0, Math.PI * 2);
  ctx.fill();

  // Kerbs: red and white dashes along both edges of the road.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = side < 0 ? COLORS.curbRed : COLORS.curbWhite;
    ctx.lineWidth = 10;
    ctx.setLineDash([26, 26]);
    ctx.lineDashOffset = side < 0 ? 0 : 26;
    traceLine(ctx, samples.map((s) => offsetPoint(s, side * (ROAD_HALF_WIDTH + 2))));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Asphalt, then its pale edge lines and a dashed centre line.
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = ROAD_HALF_WIDTH * 2;
  ctx.lineJoin = 'round';
  traceLine(ctx, samples);
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    traceLine(ctx, samples.map((s) => offsetPoint(s, side * (ROAD_HALF_WIDTH - 5))));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([24, 30]);
  traceLine(ctx, samples);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start / finish line: a chequered band across the road at sample 0.
  drawStartLine(ctx, samples[0]);

  // Grandstand beside the start straight.
  const gs = offsetPoint(samples[8], -(ROAD_HALF_WIDTH + 90));
  ctx.save();
  ctx.translate(gs.x, gs.y);
  ctx.rotate(samples[8].heading);
  ctx.fillStyle = COLORS.grandstand;
  ctx.fillRect(-130, -26, 260, 52);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET RIDGE', 0, 0);
  ctx.restore();

  // Boost pads: glowing chevrons on the straights.
  for (const pad of BOOST_PADS) {
    const p = pointAt(track, pad.progress, pad.lateral);
    const pulse = 0.55 + 0.35 * Math.sin(time * 5 + pad.progress * 20);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    ctx.fillStyle = `rgba(64, 224, 255, ${pulse})`;
    for (const dx of [-16, 2]) {
      ctx.beginPath();
      ctx.moveTo(dx, -26);
      ctx.lineTo(dx + 14, 0);
      ctx.lineTo(dx, 26);
      ctx.lineTo(dx + 8, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Oil slicks: dark glossy blobs that steal grip.
  for (const slick of OIL_SLICKS) {
    const p = pointAt(track, slick.progress, slick.lateral);
    ctx.fillStyle = 'rgba(12, 12, 18, 0.85)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 26, 15, p.heading, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 90, 200, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x - 4, p.y - 3, 14, 7, p.heading, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tyre stacks: rings of black rubber that bounce a car off.
  for (const stack of TYRE_STACKS) {
    const p = pointAt(track, stack.progress, stack.lateral);
    ctx.fillStyle = '#17181c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f424c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Trees.
  for (const t of scenery.trees) {
    ctx.fillStyle = COLORS.treeTrunk;
    ctx.fillRect(t.x - 3, t.y - 3, 6, 6);
    ctx.fillStyle = COLORS.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Skid marks fade where cars have drifted.
  for (const mark of skidMarks) {
    ctx.strokeStyle = `rgba(10, 10, 12, ${mark.life * 0.5})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }

  // Boost particles.
  for (const pt of particles) {
    ctx.fillStyle = `rgba(64, 224, 255, ${pt.life})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3 + pt.life * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cars, slowest first so the leaders draw on top.
  const ordered = [...cars].sort((a, b) => a.raceProgress - b.raceProgress);
  for (const car of ordered) drawCar(ctx, car);
}

function offsetPoint(s, lateral) {
  return {
    x: s.x - Math.sin(s.heading) * lateral,
    y: s.y + Math.cos(s.heading) * lateral,
  };
}

function drawStartLine(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  const square = 11;
  for (let row = -6; row < 6; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111114' : '#f4f1e6';
      ctx.fillRect(col * square - square, row * square, square, square);
    }
  }
  ctx.restore();
}

// One car: a rounded body in its driver's colour, a white number roundel,
// a windshield, and headlights. The player also gets a white centre stripe.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  if (car.boostFlash > 0) {
    ctx.shadowColor = '#40e0ff';
    ctx.shadowBlur = 26;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -21, -11, 42, 26, 8);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = car.color;
  roundRect(ctx, -20, -13, 40, 26, 8);
  ctx.fill();
  if (car.number === 1) {
    ctx.fillStyle = '#f4f1e6';
    ctx.fillRect(-2, -13, 4, 26);
  }
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, -6, -10, 12, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.arc(-11, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -11, 0.5);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(18, -11, 3, 5);
  ctx.fillRect(18, 6, 3, 5);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The minimap: the whole circuit shrunk into a corner box, with a dot per car.
export function drawMinimap(canvas, track, cars) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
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
  const scale = Math.min((w - 16) / (maxX - minX), (h - 16) / (maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  const px = (x) => ox + (x - minX) * scale;
  const py = (y) => oy + (y - minY) * scale;
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(track.samples[0].x), py(track.samples[0].y));
  for (let i = 1; i < track.samples.length; i++) {
    ctx.lineTo(px(track.samples[i].x), py(track.samples[i].y));
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.number === 1 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.number === 1) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
