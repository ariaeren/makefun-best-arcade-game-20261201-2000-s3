// The one rule MAGNETRON is built on, as a function: like poles push, opposites pull. Every body's
// acceleration for the frame comes from here, and the same function answers the questions the rest of
// the game asks — what is this body going to do next, and is it coming at the skiff.

import { ARENA, FIELD, WAVE } from './config.js';

/** +1 when the skiff pulls this body in, -1 when it pushes it away. */
export function pullSign(pole, skiffPole) {
  return pole === skiffPole ? -1 : 1;
}

/**
 * Acceleration the field gives `body` at (x, y): the skiff's pole force, plus the crosswind that
 * swirls the arena once the storm waves begin. Returns [ax, ay] in pixels per second squared.
 */
export function fieldAcceleration(x, y, body, skiff, wave) {
  const dx = skiff.x - x;
  const dy = skiff.y - y;
  const distance = Math.hypot(dx, dy) || 1;
  if (distance > FIELD.reach) return [0, 0];

  const strength = Math.min(FIELD.maxAccel, FIELD.pull / (distance + FIELD.soften)) / body.mass;
  const sign = pullSign(body.pole, skiff.pole);
  let ax = (dx / distance) * strength * sign;
  let ay = (dy / distance) * strength * sign;

  if (wave >= WAVE.stormFrom) {
    // A slow swirl about the ring's centre, so bodies orbit instead of parking on the skiff.
    const swirl = WAVE.stormSwirl * (1 + Math.min(1.6, (wave - WAVE.stormFrom) * 0.08));
    const ox = (x - ARENA.cx) / ARENA.startRadius;
    const oy = (y - ARENA.cy) / ARENA.startRadius;
    ax += -oy * FIELD.storm * swirl;
    ay += ox * FIELD.storm * swirl;
  }
  return [ax, ay];
}

/** How long, roughly, before a body reaches the skiff if nothing changes. Infinity when it drifts off. */
export function timeToReach(body, skiff) {
  const dx = skiff.x - body.x;
  const dy = skiff.y - body.y;
  const distance = Math.hypot(dx, dy) || 1;
  const closing = (body.vx * dx + body.vy * dy) / distance;
  if (closing <= 8) return Infinity;
  return distance / closing;
}

/** Distance at which a body would touch the skiff. */
export function touchDistance(body, skiff) {
  return body.radius + skiff.radius * 0.92;
}

/** True when the body is heading for the skiff under the current pole. */
export function isClosingIn(body, skiff) {
  return pullSign(body.pole, skiff.pole) > 0;
}
