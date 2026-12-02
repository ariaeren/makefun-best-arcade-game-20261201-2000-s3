// Every number that shapes how MAGNETRON plays, in one file, so the feel can be tuned without
// hunting through the code. The rule the whole game rests on is in `field`: an object whose polarity
// opposes the player's is pulled toward the player, an object that matches it is pushed away.
//
// Units are arena pixels and seconds. The canvas is a fixed 1280x720 so a screenshot is the same
// picture on any machine.

export const STAGE = { width: 1280, height: 720 };

export const ARENA = {
  cx: 640,
  cy: 372,
  startRadius: 330,
  minRadius: 168,
  // Each completed wave shrinks the ring by this factor: the arena closes in as you survive.
  shrink: 0.945,
  wallPad: 18,
  // The wall ring slides slowly; that keeps packed mines from ever forming a still shape.
  wallDrift: 0.05,
};

export const PLAYER = {
  radius: 15,
  speed: 300,
  turn: 0.34,
  // After being hit the craft is untouchable, and flickers, for this long.
  graceSeconds: 2,
  lives: 4,
  hitRadius: 0.86,
};

export const FIELD = {
  // Force on an entity = pull / (distance + soften). Same sign as the player's polarity repels.
  pull: 90_000,
  soften: 120,
  maxAccel: 2_200,
  drag: 0.62,
  maxSpeed: 720,
  // Peak acceleration of the storm crosswind, scaled by the wave's swirl.
  storm: 300,
  // How far the draw reaches, so a spark on the wall can be tugged loose across the arena.
  reach: 900,
};

export const ENTITY = {
  spark: { radius: 10, mass: 0.45 },
  mine: { radius: 14, mass: 2 },
  // The golem: a core worth a wave's worth of points, carried by a ring of mines that holds formation.
  core: { radius: 26, mass: 0.9, guards: 6, orbit: 82, spin: 1.1, bonus: 3000, shield: 3 },
  // A body thrown at the wall keeps some of its speed and comes back: that is what makes a shove a decision.
  maxCount: 126,
  restitute: 0.55,
};

export const WAVE = {
  sparks: 5,
  sparksGrowth: 1.15,
  mines: 6,
  minesGrowth: 1.8,
  // From this wave on, mines arrive as opposite-sign pairs: saving one throws the other at you.
  pairedFrom: 7,
  // From this wave on, a slow crosswind swirls the whole field.
  stormFrom: 4,
  stormSwirl: 0.22,
  // A golem arrives on every third wave from its sixth: the run's set pieces are where a player can
  // expect them, which is what makes an escalation readable rather than random.
  golemFrom: 6,
  golemEvery: 3,
  // Seconds the wave banner holds before the ring starts closing.
  bannerSeconds: 1.15,
};

export const CHAIN = {
  // A spark collected within this long of the previous one keeps the chain alive.
  windowSeconds: 1.55,
  maxMultiplier: 9,
  pointsPerSpark: 120,
  // Collecting with no life lost this wave pays a clean bonus.
  waveBonusBase: 400,
  perfectBonus: 900,
};

export const PULSE = {
  cooldownSeconds: 2.4,
  radius: 250,
  kick: 1_180,
  // Blowing the purge costs the whole chain: that is the decision it asks for.
  shatterRadius: 118,
};

export const POLARITY = {
  // Two poles. `+` reads amber, `-` reads teal; nothing else in the game uses those hues, so the
  // field's state is legible from across the room.
  plus: { key: 1, name: 'PLUS', ink: '#ffbe3d', glow: '#ff8a1e', deep: '#4a2c05' },
  minus: { key: -1, name: 'MINUS', ink: '#33e7ff', glow: '#0aa8ff', deep: '#053546' },
};

export const INK = {
  void: '#05060d',
  deep: '#0a1024',
  grid: '#14213f',
  line: '#1d3157',
  paper: '#eef4ff',
  dim: '#7d8fb4',
  danger: '#ff3f6e',
  warn: '#ffd166',
  good: '#5df2b6',
};

export const SHOT = {
  // Shot scenes step the real simulation at this fixed rate, so a photographed frame is a frame a
  // player could have seen.
  stepSeconds: 1 / 60,
};
