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

/** A body of `kind`, its own pole, free of the field until it is pushed. */
export function makeBody(kind, pole, x, y, vx, vy, rng) {
  const shape = kind === KIND_SPARK ? ENTITY.spark : ENTITY.mine;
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
    // Fades in over this many seconds, so a spawn is never an unavoidable death.
    born: 0.42,
    age: 0,
  };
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
