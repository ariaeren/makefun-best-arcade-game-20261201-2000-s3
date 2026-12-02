// The field's bodies. A spark builds a chain and a mine costs a life, and each carries one of two
// poles: the skiff attracts the pole it opposes and repels the pole it matches, so the whole field is
// either coming or going the instant the pole flips.
//
// A body shoved into the ring rides it — pinned to the wall, still deadly — until the ring shrinks or
// the purge pulse knocks it loose. That is where a long run's pressure comes from.

import { ARENA, ENTITY, FIELD } from './config.js';
import { ringPoint } from './arena_ring.js';
import { flip, span } from './rng_stream.js';

export const KIND_SPARK = 'spark';
export const KIND_MINE = 'mine';
export const KIND_CORE = 'core';

/** A body of `kind`, its own pole, free of the field until it is pushed. */
export function makeBody(kind, pole, x, y, vx, vy, rng) {
  const shape = kind === KIND_CORE ? ENTITY.core : kind === KIND_SPARK ? ENTITY.spark : ENTITY.mine;
  return {
    kind,
    pole,
    x,
    y,
    vx,
    vy,
    radius: shape.radius,
    mass: shape.mass,
    alive: true,
    riding: false,
    ringAngle: Math.atan2(y - ARENA.cy, x - ARENA.cx),
    spin: rng === undefined ? span(Math.random, 0, Math.PI * 2) : span(rng, 0, Math.PI * 2),
    // 0..1 flare, set by events: a bounce off the ring, a grab, a shatter.
    flare: 0,
    // Seconds since the ring last turned it back, so the painter can say so.
    bounce: 0,
    // The last few positions, oldest first: what makes a moving body read as moving in a still frame.
    wake: [],
    // A guard of the golem ring: the core it holds formation around, and where on that ring it sits.
    anchor: null,
    orbitAngle: 0,
    orbitOffset: 0,
    orbitRadius: 0,
    // Fades in over this many seconds, so a spawn is never an unavoidable death.
    born: 0.42,
    age: 0,
  };
}

/**
 * Puts a mine into a golem's guard ring: it stops obeying the pole field and holds formation instead,
 * which is what makes a golem a wall of danger built around a pile of money.
 */
export function attachGuard(core, guard, angle, radius) {
  guard.anchor = core;
  guard.orbitOffset = angle - core.orbitAngle;
  guard.orbitRadius = radius;
  guard.born = Math.max(guard.born, 0.55);
  guard.vx = 0;
  guard.vy = 0;
  return guard;
}

/**
 * Sets a guard free, which is what the purge does to a ring. The shove is derived from where the guard
 * stands on the ring, not from a random draw: the same seed then plays the same run in the browser and
 * in the tool that chooses it, which is what makes a photographed frame reproducible.
 */
export function releaseGuard(guard) {
  if (guard.anchor === null) return false;
  const dx = guard.x - guard.anchor.x;
  const dy = guard.y - guard.anchor.y;
  const len = Math.hypot(dx, dy) || 1;
  const outward = 150 + (guard.orbitAngle % 1) * 90;
  guard.anchor = null;
  guard.flare = 1;
  guard.vx = (dx / len) * outward - (dy / len) * 70;
  guard.vy = (dy / len) * outward + (dx / len) * 70;
  return true;
}

/** A golem: one core and the guards that ring it, as a flat list the world can append to. */
export function makeGolem(arena, rng, at, pole) {
  const core = makeBody(KIND_CORE, pole, at.x, at.y, span(rng, -34, 34), span(rng, -34, 34), rng);
  core.orbitAngle = span(rng, 0, Math.PI * 2);
  core.orbitRadius = ENTITY.core.orbit;
  core.spin = 0;
  const parts = [core];
  for (let index = 0; index < ENTITY.core.guards; index += 1) {
    const angle = core.orbitAngle + (index / ENTITY.core.guards) * Math.PI * 2;
    const guard = makeBody(KIND_MINE, index % 2 === 0 ? 1 : -1, at.x + Math.cos(angle) * ENTITY.core.orbit, at.y + Math.sin(angle) * ENTITY.core.orbit, 0, 0, rng);
    attachGuard(core, guard, angle, ENTITY.core.orbit);
    parts.push(guard);
  }
  return parts;
}

/** A body entering just inside the ring at `angle`, drifting across the arena. */
export function spawnBody(kind, arena, rng, angle, inset = 46) {
  const chosen = angle === undefined ? rng() * Math.PI * 2 : angle;
  const place = ringPoint(arena, chosen, inset);
  const heading = chosen + Math.PI + span(rng, -0.5, 0.5);
  const speed = span(rng, 30, 90);
  return makeBody(kind, flip(rng), place.x, place.y, Math.cos(heading) * speed, Math.sin(heading) * speed, rng);
}

/**
 * Advances one body by `dt` under the acceleration the pole field gave it, then resolves the ring:
 * the wall keeps the body in play, absorbs the outward part of its motion and lets it creep along the
 * circumference.
 */
export function advanceBody(body, arena, dt, ax, ay) {
  body.age += dt;
  if (body.born > 0) body.born = Math.max(0, body.born - dt);
  body.flare = Math.max(0, body.flare - dt * 2.4);

  // A golem's core turns its ring; the guards ride that ring instead of obeying the pole field.
  if (body.kind === KIND_CORE) body.orbitAngle += ENTITY.core.spin * dt;
  if (body.anchor !== null) {
    if (body.anchor.alive === false) {
      // The only way a guard is set free on its own: its core is gone.
      body.anchor = null;
    } else {
      const angle = body.anchor.orbitAngle + body.orbitOffset;
      body.orbitAngle = angle;
      body.x = body.anchor.x + Math.cos(angle) * body.orbitRadius;
      body.y = body.anchor.y + Math.sin(angle) * body.orbitRadius;
      body.spin += dt * 2.2;
      return;
    }
  }

  const drag = Math.exp(-FIELD.drag * dt);
  body.vx = (body.vx + ax * dt) * drag;
  body.vy = (body.vy + ay * dt) * drag;

  const speed = Math.hypot(body.vx, body.vy);
  if (speed > FIELD.maxSpeed) {
    body.vx = (body.vx / speed) * FIELD.maxSpeed;
    body.vy = (body.vy / speed) * FIELD.maxSpeed;
  }
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.spin += (0.7 + speed * 0.0035) * dt;

  // A short wake of past positions, kept cheap: six points per body is all a trail needs.
  body.wake.push(body.x, body.y);
  if (body.wake.length > 12) body.wake.splice(0, body.wake.length - 12);

  const dx = body.x - arena.cx;
  const dy = body.y - arena.cy;
  const distance = Math.hypot(dx, dy) || 1;
  const limit = Math.max(30, arena.radius - body.radius - ARENA.wallPad * 0.4);

  if (distance > limit) {
    // The ring is a wall, not a trap: it bounces what the pole throws at it, keeping a little of the
    // slide along the wall. A repelled body therefore stays in play and can always be pulled back.
    const angle = Math.atan2(dy, dx);
    body.x = arena.cx + Math.cos(angle) * limit;
    body.y = arena.cy + Math.sin(angle) * limit;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const outward = body.vx * nx + body.vy * ny;
    const tx = -ny;
    const ty = nx;
    const slide = body.vx * tx + body.vy * ty;
    const bounce = outward > 0 ? -outward * ENTITY.restitute : outward;
    body.vx = nx * bounce + tx * slide * 0.86;
    body.vy = ny * bounce + ty * slide * 0.86;
    if (outward > 140) body.flare = Math.max(body.flare, 0.8);
    body.bounce = 0.32;
    body.riding = false;
    body.ringAngle = angle;
  } else if (body.bounce > 0) {
    body.bounce = Math.max(0, body.bounce - dt);
  }
}

/** True while a body can be touched: past its entry fade. */
export function bodyLive(body) {
  return body.alive && body.born <= 0;
}
