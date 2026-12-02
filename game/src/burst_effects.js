// The game's feel, in one place: sparks, shockwaves, floating numbers, screen shake, the freeze on a
// hit. Nothing here decides anything about the rules; it only makes the rules visible.

/** An empty effects bag. */
export function createEffects() {
  return {
    motes: [],
    waves: [],
    labels: [],
    shake: 0,
    shakeTime: 0,
    // A held frame: the simulation stops for a beat on a hit, which is what makes it land.
    freeze: 0,
    tint: null,
    tintLife: 0,
    moteCap: 900,
  };
}

/** Throws `count` sparks out of (x, y) in a cone, or a full ring when `spread` is tau. */
export function sparkBurst(effects, x, y, color, count, speed, spread, life, size, aim = 0) {
  for (let index = 0; index < count; index += 1) {
    if (effects.motes.length >= effects.moteCap) break;
    const angle = aim + (Math.random() - 0.5) * spread;
    const pace = speed * (0.35 + Math.random() * 0.9);
    effects.motes.push({
      x,
      y,
      vx: Math.cos(angle) * pace,
      vy: Math.sin(angle) * pace,
      life: life * (0.6 + Math.random() * 0.7),
      max: life,
      color,
      size: size * (0.6 + Math.random() * 0.8),
      drag: 2.2,
      streak: Math.random() < 0.4,
    });
  }
}

/** A soft puff that lingers: engine wash, a pole flip's bloom. */
export function bloom(effects, x, y, color, count, radius, life, size = 3) {
  for (let index = 0; index < count; index += 1) {
    if (effects.motes.length >= effects.moteCap) break;
    const angle = Math.random() * Math.PI * 2;
    const pace = radius * (0.2 + Math.random());
    effects.motes.push({
      x,
      y,
      vx: Math.cos(angle) * pace,
      vy: Math.sin(angle) * pace,
      life: life * (0.5 + Math.random() * 0.8),
      max: life,
      color,
      size: size * (0.5 + Math.random() * 0.7),
      drag: 3.4,
      streak: false,
    });
  }
}

/** An expanding ring: a grab, a flip, a purge, a death. */
export function shockwave(effects, x, y, radius, color, life, width = 3) {
  effects.waves.push({ x, y, radius, color, life, max: life, width });
}

/** A number or word that rises and fades from where it was earned. */
export function floatLabel(effects, x, y, text, color, size, rise = 44, life = 0.72) {
  // Earnings must never print over each other: a fresh label steps above whatever is already there, and
  // only the newest few are kept, so a fast chain reads as a flurry, not as noise.
  let lift = 0;
  for (const other of effects.labels) {
    if (Math.abs(other.x - x) < 150 && Math.abs(other.y - y - lift) < 30) lift -= 34;
  }
  effects.labels.push({ x, y: y + lift, text, color, size, rise, life, max: life });
  if (effects.labels.length > 2) effects.labels.shift();
}

/** Jolts the whole view. `magnitude` is pixels of travel. */
export function kick(effects, magnitude) {
  effects.shake = Math.max(effects.shake, magnitude);
  effects.shakeTime = 0.42;
}

/** Stops the simulation for a beat, and washes the screen with `color`. */
export function freeze(effects, seconds, color) {
  effects.freeze = Math.max(effects.freeze, seconds);
  if (color) {
    effects.tint = color;
    effects.tintLife = Math.max(effects.tintLife, seconds * 6);
  }
}

/** Ages every effect. Called with the frame's dt, whether or not the simulation is frozen. */
export function updateEffects(effects, dt) {
  for (const mote of effects.motes) {
    mote.life -= dt;
    const loss = Math.exp(-mote.drag * dt);
    mote.vx *= loss;
    mote.vy *= loss;
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
  }
  if (effects.motes.length > 0) effects.motes = effects.motes.filter((mote) => mote.life > 0);

  for (const wave of effects.waves) wave.life -= dt;
  if (effects.waves.length > 0) effects.waves = effects.waves.filter((wave) => wave.life > 0);

  for (const label of effects.labels) {
    label.life -= dt;
    label.y -= label.rise * dt;
  }
  if (effects.labels.length > 0) effects.labels = effects.labels.filter((label) => label.life > 0);

  effects.shake = Math.max(0, effects.shake - dt * 42);
  effects.shakeTime = Math.max(0, effects.shakeTime - dt);
  effects.freeze = Math.max(0, effects.freeze - dt);
  effects.tintLife = Math.max(0, effects.tintLife - dt);
}

/** Offset the view should be drawn at this frame, from the shake that is left. */
export function shakeOffset(effects) {
  if (effects.shake <= 0.2) return { x: 0, y: 0 };
  const angle = Math.random() * Math.PI * 2;
  return { x: Math.cos(angle) * effects.shake, y: Math.sin(angle) * effects.shake };
}

/** True while the simulation should hold still. */
export function isFrozen(effects) {
  return effects.freeze > 0;
}
