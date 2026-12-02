// The simulation: one step per frame, and the only place the rules run. It owns the ring, the skiff,
// the field's bodies, the wave director and the books, and it calls the effects and the sound when
// something happens. Nothing in here draws.

import { ARENA, ENTITY, PULSE, SHOT, WAVE } from './config.js';
import { contractArena, createArena, updateArena } from './arena_ring.js';
import { createSkiff, flipSkiff, updateSkiff, woundSkiff } from './player_skiff.js';
import { KIND_CORE, KIND_MINE, KIND_SPARK, advanceBody, bodyLive, releaseGuard, spawnBody } from './field_bodies.js';
import { fieldAcceleration, touchDistance } from './polarity_field.js';
import { composeField, planWave } from './wave_director.js';
import { awardWaveClear, bankSpark, beginWave, breakChain, createLedger, markDamage, multiplierOf, recordBest, updateChain } from './chain_ledger.js';
import { bloom, createEffects, floatLabel, freeze, isFrozen, kick, shockwave, sparkBurst, updateEffects } from './burst_effects.js';
import { makeRng } from './rng_stream.js';
import { sound } from './sound_synthesizer.js';

export const MODE = { TITLE: 'title', PLAY: 'playing', PAUSE: 'paused', OVER: 'over' };

/** A world parked on its attract screen, with a field already drifting behind the card. */
export function createWorld(seed = 1) {
  const world = {
    seed,
    rng: makeRng(seed * 2654435761),
    mode: MODE.TITLE,
    time: 0,
    runTime: 0,
    demo: true,
    arena: createArena(),
    skiff: createSkiff(),
    ledger: createLedger(),
    effects: createEffects(),
    bodies: [],
    plan: null,
    banner: null,
    pulseCool: 0,
    overAt: 0,
    lastKiller: null,
    heartbeat: 0,
  };
  primeAttractField(world);
  return world;
}

/** Lays out a quiet field so the attract screen is never an empty ring. */
function primeAttractField(world) {
  world.plan = { number: 1, formation: 'ATTRACT', sparks: 14, mines: 10, build: null };
  const bodies = [];
  for (let index = 0; index < 14; index += 1) bodies.push(spawnBody(KIND_SPARK, world.arena, world.rng, (index / 14) * Math.PI * 2, 40 + (index % 4) * 52));
  for (let index = 0; index < 10; index += 1) bodies.push(spawnBody(KIND_MINE, world.arena, world.rng, (index / 10) * Math.PI * 2 + 0.4, 60 + (index % 3) * 66));
  world.bodies = bodies;
}

/** Starts a run: a fresh ring, a fresh field, and wave one under way. */
export function startRun(world) {
  world.mode = MODE.PLAY;
  world.demo = false;
  world.runTime = 0;
  world.rng = makeRng(world.seed * 40503 + 7919);
  world.arena = createArena();
  world.skiff = createSkiff();
  world.ledger = createLedger();
  world.effects = createEffects();
  world.bodies = [];
  world.pulseCool = 0;
  world.lastKiller = null;
  openWave(world, 1);
  sound.start();
}

/** Builds wave `number`, names it on the banner and resets the wave's books. */
function openWave(world, number) {
  world.plan = planWave(number, world.rng);
  const incoming = composeField(world.plan, world.arena, world.rng);
  const carry = world.bodies.filter((body) => body.alive && body.kind === KIND_MINE).slice(0, 26);
  world.bodies = [...carry, ...incoming].slice(0, 130);
  beginWave(world.ledger, number);
  world.banner = { title: `WAVE ${String(number).padStart(2, '0')}`, sub: world.plan.formation, life: 2.4, max: 2.4 };
  world.ledger.waveClean = true;
}

/**
 * One simulation step. `order` carries the frame's steer vector and the two edge-triggered buttons,
 * so a key pressed this frame moves the skiff this frame.
 */
export function stepWorld(world, dt, order) {
  world.time += dt;
  updateEffects(world.effects, dt);
  if (isFrozen(world.effects)) return;
  if (world.mode === MODE.PAUSE) return;

  updateArena(world.arena, dt);
  world.pulseCool = Math.max(0, world.pulseCool - dt);
  if (world.banner !== null) world.banner.life = Math.max(0, world.banner.life - dt);

  if (world.mode === MODE.OVER) {
    driftField(world, dt * 0.35);
    return;
  }

  if (order.flip) {
    const pole = flipSkiff(world.skiff);
    poleFlipFx(world, pole);
    if (!world.demo) sound.flip(pole);
  }
  if (order.pulse && world.pulseCool <= 0 && !world.demo && world.mode === MODE.PLAY) firePulse(world);

  updateSkiff(world.skiff, world.arena, order.steer, dt);
  engineWake(world, dt);
  moveBodies(world, dt);

  if (world.mode === MODE.PLAY) {
    world.runTime += dt;
    resolveContacts(world);
    if (updateChain(world.ledger, dt)) chainLapse(world);
    checkWaveClosed(world);
  }
}

/** Integrates every body under the pole field. */
function moveBodies(world, dt) {
  const live = [];
  for (const body of world.bodies) {
    if (!body.alive) continue;
    const [ax, ay] = fieldAcceleration(body.x, body.y, body, world.skiff, world.ledger.wave);
    advanceBody(body, world.arena, dt, ax, ay);
    live.push(body);
  }
  world.bodies = live;
}

/** Keeps the field moving on the title and game-over screens, without contact. */
function driftField(world, dt) {
  for (const body of world.bodies) {
    const [ax, ay] = fieldAcceleration(body.x, body.y, body, world.skiff, 1);
    advanceBody(body, world.arena, dt, ax * 0.4, ay * 0.4);
  }
}

/**
 * A golem is only open once its ring is broken: while three or more guards still hold formation the
 * core cannot be taken. That is what makes the purge a key and not a panic button, and what makes the
 * golem a set piece a player reads across the arena.
 */
function shieldGolems(world) {
  for (const body of world.bodies) {
    if (body.kind !== KIND_CORE) continue;
    let held = 0;
    for (const guard of world.bodies) {
      if (guard.anchor === body && guard.alive) held += 1;
    }
    body.shielded = held >= ENTITY.core.shield;
    body.held = held;
  }
}

/** Grabs and hurts: the only place a life can be lost, and the only place a chain grows. */
function resolveContacts(world) {
  shieldGolems(world);
  const skiff = world.skiff;
  let nearestMine = Infinity;
  for (const body of world.bodies) {
    if (body.alive && body.kind === KIND_MINE && body.born <= 0) {
      const gap = Math.hypot(body.x - skiff.x, body.y - skiff.y) - body.radius;
      if (gap < nearestMine) nearestMine = gap;
    }
  }

  for (const body of world.bodies) {
    if (!bodyLive(body)) continue;
    const gap = Math.hypot(body.x - skiff.x, body.y - skiff.y);
    if (gap > touchDistance(body, skiff)) continue;

    if (body.kind === KIND_SPARK || body.kind === KIND_CORE) {
      if (body.kind === KIND_CORE && body.shielded) {
        // Closed: the ring must be broken first. Say so, once per second, without taking the touch back.
        if (world.time - (body.said ?? -1) > 1) {
          body.said = world.time;
          floatLabel(world.effects, body.x, body.y - body.radius - 26, 'BREAK THE RING', '#ffd166', 15, 14, 0.9);
        }
        continue;
      }
      body.alive = false;
      if (world.demo) {
        bloom(world.effects, body.x, body.y, '#9fd8ff', 8, 90, 0.5);
        continue;
      }
      const paid = bankSpark(world.ledger, nearestMine, body.kind === KIND_CORE ? ENTITY.core.bonus : 0);
      if (body.kind === KIND_CORE) coreFx(world, body, paid);
      else grabFx(world, body, paid);
      sound.grab(world.ledger.chain);
      if (paid.labels.length > 1) sound.nerve();
    } else if (skiff.grace <= 0) {
      body.alive = false;
      world.lastKiller = { x: body.x, y: body.y, pole: body.pole, formation: world.plan ? world.plan.formation : '' };
      woundFx(world, body);
      markDamage(world.ledger);
      breakChain(world.ledger);
      sound.wound();
      if (woundSkiff(skiff)) endRun(world);
    }
  }
  world.bodies = world.bodies.filter((body) => body.alive);
}

/** The purge pulse: pushes the field away, shatters what is close, and always costs the chain. */
function firePulse(world) {
  world.pulseCool = PULSE.cooldownSeconds;
  const skiff = world.skiff;
  const broke = breakChain(world.ledger);
  let shattered = 0;
  let loose = 0;
  for (const body of world.bodies) {
    const dx = body.x - skiff.x;
    const dy = body.y - skiff.y;
    const gap = Math.hypot(dx, dy) || 1;
    if (gap > PULSE.radius) continue;
    const shove = PULSE.kick * (1 - gap / PULSE.radius);
    body.vx += (dx / gap) * shove;
    body.vy += (dy / gap) * shove;
    body.riding = false;
    body.flare = 1;
    // A golem's ring is exactly what a purge is for: the blast takes the guards off the core.
    if (releaseGuard(body)) loose += 1;
    if (body.kind === KIND_MINE && gap < PULSE.shatterRadius) {
      body.alive = false;
      shattered += 1;
      world.ledger.score += 60;
      shatterFx(world, body);
    }
  }
  world.bodies = world.bodies.filter((body) => body.alive);
  shockwave(world.effects, skiff.x, skiff.y, PULSE.radius, '#eef4ff', 0.5, 6);
  shockwave(world.effects, skiff.x, skiff.y, PULSE.radius * 0.6, world.skiff.pole > 0 ? '#ffbe3d' : '#33e7ff', 0.7, 12);
  kick(world.effects, 12);
  floatLabel(world.effects, skiff.x, skiff.y - 44, shattered > 0 ? `PURGE ×${shattered}` : 'PURGE', '#eef4ff', 22);
  if (loose > 0) floatLabel(world.effects, skiff.x, skiff.y - 74, `${loose} GUARDS LOOSE`, '#ffd166', 18);
  sound.pulse();
  if (broke > 2) floatLabel(world.effects, skiff.x, skiff.y + 40, 'CHAIN SPENT', '#7d8fb4', 16);
}

/** A wave is complete when its last spark and its last core are banked; the ring closes and the next is laid. */
function checkWaveClosed(world) {
  const left = world.bodies.reduce((count, body) => count + (body.kind === KIND_SPARK || body.kind === KIND_CORE ? 1 : 0), 0);
  if (left > 0) return;
  const paid = awardWaveClear(world.ledger, world.ledger.wave);
  waveClearFx(world, paid);
  sound.waveClear();
  contractArena(world.arena);
  openWave(world, world.ledger.wave + 1);
}

/** Ends the run, keeping the best score for the card. */
function endRun(world) {
  world.mode = MODE.OVER;
  world.overAt = world.time;
  recordBest(world.ledger);
  // The card speaks for itself: numbers still floating would only fight the final score.
  world.effects.labels.length = 0;
  kick(world.effects, 26);
  freeze(world.effects, 0.3, '#ff3f6e');
  shockwave(world.effects, world.skiff.x, world.skiff.y, 320, '#ff3f6e', 1.1, 10);
  sparkBurst(world.effects, world.skiff.x, world.skiff.y, '#ffd166', 90, 420, Math.PI * 2, 1.2, 4);
  sound.gameOver();
}

/** Back to the attract screen, or straight into a new run. */
export function restartRun(world) {
  startRun(world);
}

// ---- effects, kept here so the rules file stays about rules ----

function grabFx(world, body, paid) {
  const ink = body.pole > 0 ? '#ffbe3d' : '#33e7ff';
  sparkBurst(world.effects, body.x, body.y, ink, 8, 200, Math.PI * 2, 0.36, 2.2);
  shockwave(world.effects, body.x, body.y, 50, ink, 0.28, 3);
  // One line per grab, written where the spark was and small enough to stay under the ship.
  const text = paid.labels.length > 1 ? paid.labels[1] : paid.labels[0];
  const colour = paid.labels.length > 1 ? '#ff3f6e' : ink;
  floatLabel(world.effects, body.x, body.y - 22, text, colour, 14 + Math.min(6, paid.multiplier), 30, 0.55);
}

/** A golem core banked: the wave's worth of points, said loudly, because it was worth the risk. */
function coreFx(world, body, paid) {
  const ink = body.pole > 0 ? '#ffbe3d' : '#33e7ff';
  sparkBurst(world.effects, body.x, body.y, ink, 46, 420, Math.PI * 2, 0.9, 3.4);
  sparkBurst(world.effects, body.x, body.y, '#eef4ff', 18, 260, Math.PI * 2, 0.7, 2.4);
  shockwave(world.effects, body.x, body.y, 190, ink, 0.7, 8);
  shockwave(world.effects, body.x, body.y, 120, '#eef4ff', 0.45, 4);
  kick(world.effects, 14);
  floatLabel(world.effects, body.x, body.y - 40, 'GOLEM', '#ffd166', 26, 26, 1.4);
  floatLabel(world.effects, body.x, body.y - 12, `+${paid.points.toLocaleString('en-US')}`, ink, 22, 22, 1.2);
}

function woundFx(world, body) {
  kick(world.effects, 18);
  freeze(world.effects, 0.13, '#ff3f6e');
  shockwave(world.effects, body.x, body.y, 150, '#ff3f6e', 0.6, 7);
  sparkBurst(world.effects, body.x, body.y, '#ff3f6e', 40, 340, Math.PI * 2, 0.9, 3.6);
  floatLabel(world.effects, body.x, body.y - 30, 'HIT', '#ff3f6e', 26);
}

function shatterFx(world, body) {
  sparkBurst(world.effects, body.x, body.y, '#ff9db4', 16, 300, Math.PI * 2, 0.6, 3);
  shockwave(world.effects, body.x, body.y, 46, '#ff9db4', 0.3, 3);
}

function poleFlipFx(world, pole) {
  const ink = pole > 0 ? '#ffbe3d' : '#33e7ff';
  shockwave(world.effects, world.skiff.x, world.skiff.y, 130, ink, 0.42, 5);
  bloom(world.effects, world.skiff.x, world.skiff.y, ink, 10, 150, 0.4, 2.2);
}

function chainLapse(world) {
  floatLabel(world.effects, world.skiff.x, world.skiff.y - 46, 'CHAIN LOST', '#7d8fb4', 16);
  sound.chainBreak();
}

function waveClearFx(world, paid) {
  const arena = world.arena;
  // Written above the ring, where it cannot sit on top of the field the player is still reading.
  // Written under the centre, so the wave's own announcement stays the loudest thing on the screen.
  const below = Math.min(arena.cy + arena.radius * 0.62, 556);
  floatLabel(world.effects, arena.cx, below, `WAVE CLEAR +${paid.points}`, '#5df2b6', 22, 22, 1.5);
  if (paid.perfect) floatLabel(world.effects, arena.cx, below + 30, 'UNTOUCHED', '#ffd166', 17, 18, 1.7);
  shockwave(world.effects, arena.cx, arena.cy, arena.radius, '#5df2b6', 0.7, 5);
  kick(world.effects, 6);
}

/** A thin engine trail while the skiff is moving. */
function engineWake(world, dt) {
  const skiff = world.skiff;
  const speed = Math.hypot(skiff.vx, skiff.vy);
  if (speed < 40) return;
  world.heartbeat += dt;
  if (world.heartbeat < 0.02) return;
  world.heartbeat = 0;
  const ink = skiff.pole > 0 ? '#ffbe3d' : '#33e7ff';
  bloom(world.effects, skiff.x - skiff.vx * 0.04, skiff.y - skiff.vy * 0.04, ink, 1, 34, 0.28, 1.8);
}

/** Seconds the frame holds before the simulation moves on: used by the photographed scenes. */
export const FIXED_STEP = SHOT.stepSeconds;

/** The ring's usable radius, asked for by the autopilot and the painter alike. */
export function playableRadius(world) {
  return Math.max(40, world.arena.radius - ARENA.wallPad - 26);
}

/** Multiplier the HUD shows, kept out of the painter. */
export function currentMultiplier(world) {
  return multiplierOf(world.ledger);
}
