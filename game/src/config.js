// Sunset Ridge Rush — track and tuning config.
// One file, one job: every number that shapes how the circuit and the cars feel.
// The circuit is a closed loop of control points; track.js turns them into a
// smooth sampled racing line. Nothing here is copied from another game: the
// shape, the names and the numbers are this game's own.

export const GAME_NAME = 'Sunset Ridge Rush';
export const TRACK_NAME = 'Sunset Ridge Circuit';

// Closed-loop control points (world units, y grows downwards). The loop runs
// clockwise: a long start straight, a hairpin at the east end, a fast S through
// the middle, then a sweeping climb back along the north edge.
export const CONTROL_POINTS = [
  { x: 420, y: 1480 },
  { x: 1050, y: 1560 },
  { x: 1750, y: 1520 },
  { x: 2280, y: 1380 },
  { x: 2480, y: 1080 },
  { x: 2380, y: 760 },
  { x: 2050, y: 560 },
  { x: 1650, y: 620 },
  { x: 1380, y: 860 },
  { x: 1080, y: 560 },
  { x: 700, y: 460 },
  { x: 380, y: 700 },
  { x: 300, y: 1080 },
];

// How wide the asphalt is, and how far the sampled racing line is smoothed.
export const ROAD_HALF_WIDTH = 62;
export const SAMPLES_PER_SEGMENT = 48;

// Race setup.
export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 5;

// Player car tuning: top speed in world units per second, accel, grip.
export const PLAYER = {
  topSpeed: 620,
  accel: 430,
  brake: 760,
  reverseTop: 190,
  steerRate: 2.55, // radians per second at full lock, scaled by speed
  grip: 7.5, // how fast sideways velocity bleeds off
  offTrackGrip: 3.2,
  offTrackDrag: 0.55, // extra drag multiplier on grass
  radius: 17,
};

// Rival drivers: name, colour, number, skill (fraction of player top speed).
export const RIVALS = [
  { name: 'Mara Voss', color: '#2f7fe0', number: 7, skill: 0.99 },
  { name: 'Kofi Ade', color: '#e0b32f', number: 12, skill: 0.975 },
  { name: 'Lena Park', color: '#8e44ec', number: 23, skill: 0.96 },
  { name: 'Tomas Rye', color: '#2fd0a5', number: 31, skill: 0.945 },
  { name: 'Ivy Chen', color: '#e0527a', number: 44, skill: 0.93 },
];

export const PLAYER_STYLE = { name: 'You', color: '#ff6a1f', number: 1 };

// Track furniture: tyre stacks (solid, they bounce you) and oil slicks
// (they steal your grip). Progress is the distance along the racing line.
export const TYRE_STACKS = [
  { progress: 0.16, lateral: -34 },
  { progress: 0.34, lateral: 30 },
  { progress: 0.55, lateral: -38 },
  { progress: 0.72, lateral: 34 },
  { progress: 0.88, lateral: -30 },
];

export const OIL_SLICKS = [
  { progress: 0.27, lateral: 0 },
  { progress: 0.63, lateral: -8 },
  { progress: 0.93, lateral: 6 },
];

// Boost pads on the two long straights: cross one and you surge.
export const BOOST_PADS = [
  { progress: 0.07, lateral: 0 },
  { progress: 0.47, lateral: 0 },
];

// Palette for the sunset-hour look.
export const COLORS = {
  grassA: '#4d8a3f',
  grassB: '#45803a',
  asphalt: '#3a3d44',
  asphaltEdge: '#e8e4d8',
  curbRed: '#d83a2e',
  curbWhite: '#f4f1e6',
  startLine: '#f4f1e6',
  tree: '#2c6b2f',
  treeTrunk: '#6b4a2b',
  grandstand: '#c94f32',
  sand: '#d8c27a',
};
