// The player: a skiff that answers in the frame it is pressed, and whose polarity is the whole game.
// Movement is direct (no drift, so a tap is a move); the pole is a switch; grace is the flicker after
// a hit, during which a mine passes through without costing a life.

import { ARENA, PLAYER } from './config.js';
import { clampInside } from './arena_ring.js';

/** The craft at the start of a run, parked at the ring's centre. */
export function createSkiff() {
  return {
    x: ARENA.cx,
    y: ARENA.cy + 60,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    pole: 1,
    lives: PLAYER.lives,
    grace: 0,
    // Rotoscope of the hull, for banking; eases toward the heading.
    bank: 0,
    thrust: 0,
    flipFlash: 0,
    // Distance the skiff has travelled, driving the engine trail.
    wake: 0,
  };
}

/**
 * Moves the skiff from `steer` (-1..1 on each axis), flips it on request, and counts down the grace
 * window. Called once per simulation step, so a key pressed this frame shows in this frame.
 */
export function updateSkiff(skiff, arena, steer, dt) {
  const length = Math.hypot(steer.x, steer.y);
  const nx = length > 1 ? steer.x / length : steer.x;
  const ny = length > 1 ? steer.y / length : steer.y;

  skiff.vx += (nx * PLAYER.speed - skiff.vx) * Math.min(1, dt / PLAYER.turn);
  skiff.vy += (ny * PLAYER.speed - skiff.vy) * Math.min(1, dt / PLAYER.turn);
  skiff.x += skiff.vx * dt;
  skiff.y += skiff.vy * dt;
  skiff.wake += Math.hypot(skiff.vx, skiff.vy) * dt;

  const held = clampInside(arena, skiff.x, skiff.y, ARENA.wallPad + skiff.radius);
  skiff.x = held.x;
  skiff.y = held.y;
  if (held.pressed) {
    skiff.vx *= 0.4;
    skiff.vy *= 0.4;
  }

  const wanted = Math.atan2(skiff.vy, skiff.vx);
  const speed = Math.hypot(skiff.vx, skiff.vy);
  if (speed > 24) {
    let delta = wanted - skiff.bank;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    skiff.bank += delta * Math.min(1, dt * 16);
  } else {
    skiff.bank += (0 - skiff.bank) * Math.min(1, dt * 6);
  }
  skiff.thrust += (Math.min(1, speed / PLAYER.speed) - skiff.thrust) * Math.min(1, dt * 12);
  skiff.grace = Math.max(0, skiff.grace - dt);
  skiff.flipFlash = Math.max(0, skiff.flipFlash - dt * 3.2);
}

/** Turns the pole around; returns the new pole. */
export function flipSkiff(skiff) {
  skiff.pole = -skiff.pole;
  skiff.flipFlash = 1;
  return skiff.pole;
}

/** Takes a mine's hit: one life, then a grace window. True when that was the last life. */
export function woundSkiff(skiff) {
  skiff.lives -= 1;
  skiff.grace = PLAYER.graceSeconds;
  return skiff.lives <= 0;
}

/** Puts the skiff back at the centre for a new run. */
export function resetSkiff(skiff) {
  const fresh = createSkiff();
  Object.assign(skiff, fresh);
}
