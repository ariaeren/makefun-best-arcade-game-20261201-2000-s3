// The ring: the arena is a live circle that MAGNETRON shrinks each wave. Everything here is geometry
// the rest of the game asks about — is a point inside, where does a body sit on the ring, how far has
// the ring travelled this wave.

import { ARENA } from './config.js';

/** A fresh ring at full size, with an unused contraction in progress. */
export function createArena() {
  return {
    cx: ARENA.cx,
    cy: ARENA.cy,
    radius: ARENA.startRadius,
    from: ARENA.startRadius,
    to: ARENA.startRadius,
    morph: 1,
    morphSeconds: 1.1,
    // Drawn pulse: 1 right after a wave closes the ring, fading to 0.
    ringFlash: 0,
    turns: 0,
  };
}

/** Advance the ring's easing toward its next radius. */
export function updateArena(arena, dt) {
  if (arena.morph < 1) {
    arena.morph = Math.min(1, arena.morph + dt / arena.morphSeconds);
    const eased = 1 - (1 - arena.morph) ** 3;
    arena.radius = arena.from + (arena.to - arena.from) * eased;
  }
  arena.ringFlash = Math.max(0, arena.ringFlash - dt * 1.6);
}

/** Begin closing the ring by one step, never past the floor. */
export function contractArena(arena) {
  arena.from = arena.radius;
  arena.to = Math.max(ARENA.minRadius, arena.radius * ARENA.shrink);
  arena.morph = 0;
  arena.turns += 1;
  arena.ringFlash = 1;
}

/** Distance from the ring's centre; the field's one real coordinate. */
export function centreDistance(arena, x, y) {
  return Math.hypot(x - arena.cx, y - arena.cy);
}

/** Angle and radius of a point about the ring's centre. */
export function ringPolar(arena, x, y) {
  return { angle: Math.atan2(y - arena.cy, x - arena.cx), distance: Math.hypot(x - arena.cx, y - arena.cy) };
}

/** A point on the ring at `angle`, inset by `inset`. */
export function ringPoint(arena, angle, inset) {
  const radius = Math.max(24, arena.radius - inset);
  return { x: arena.cx + Math.cos(angle) * radius, y: arena.cy + Math.sin(angle) * radius };
}

/** Pushes a point back inside the ring, keeping it out of the wall's stroke. */
export function clampInside(arena, x, y, inset) {
  const dx = x - arena.cx;
  const dy = y - arena.cy;
  const distance = Math.hypot(dx, dy);
  const limit = Math.max(8, arena.radius - inset);
  if (distance <= limit) return { x, y, pressed: false, angle: Math.atan2(dy, dx) };
  return { x: arena.cx + (dx / distance) * limit, y: arena.cy + (dy / distance) * limit, pressed: true, angle: Math.atan2(dy, dx) };
}
