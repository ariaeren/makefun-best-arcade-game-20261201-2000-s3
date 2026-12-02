// A pilot that plays the game by the rules a person has, for two jobs: it drives the attract screen so
// the title is a live game and not a still, and it plays the real simulation forward to the wave a
// photograph shows — so every screenshot is a frame a player could have stood in.
//
// It decides by rolling the field forward a moment under each thing it could do, keeping the plan that
// banks the most sparks and ends furthest from a mine. That is the same judgement a good player makes
// when they read the field, done by arithmetic.

import { ARENA, CHAIN, ENTITY, FIELD, PULSE } from './config.js';
import { stepWorld } from './world_sim.js';
import { makeRng } from './rng_stream.js';

const DECIDE_EVERY = 0.14;
const LOOK_AHEAD = 1.1;

// Every direction it can head, under either pole: the pilot is choosing the same decision the player is.
const PLANS = [];
for (let step = 0; step < 12; step += 1) {
  const angle = (step / 12) * Math.PI * 2;
  for (const flip of [false, true]) {
    PLANS.push({ steer: [Math.cos(angle), Math.sin(angle)], flip });
  }
}
PLANS.push({ steer: [0, 0], flip: false });

/** A fresh pilot: its own random stream for the hesitations that make it read as a person. */
export function makePilot(seed = 5) {
  return { rng: makeRng(seed * 7717 + 13), clock: 0, best: idle(), pulses: 0 };
}

function idle() {
  return { steer: { x: 0, y: 0 }, flip: false, pulse: false };
}

/**
 * One frame's order for the pilot. Every few frames it re-reads the field and commits to a plan; between
 * decisions it holds that plan's steering only — the flip and the purge are edges, so a plan asks for one
 * and gets it on that frame, which is also how a player looks human.
 */
export function pilotOrder(world, pilot) {
  pilot.clock -= 1 / 60;
  if (pilot.clock > 0) {
    return { steer: { ...pilot.best.steer }, flip: false, pulse: false, start: false, pause: false, restart: false, mute: false };
  }
  pilot.clock = DECIDE_EVERY;
  pilot.best = choosePlan(world);
  const plan = { steer: { ...pilot.best.steer }, flip: pilot.best.flip, pulse: false, start: false, pause: false, restart: false, mute: false };
  if (pilot.best.pulse && world.pulseCool <= 0) plan.pulse = true;
  return plan;
}

/** The plan that scores best from here, or a plain approach when the field is empty. */
function choosePlan(world) {
  let best = { score: -Infinity, steer: { x: 0, y: 0 }, flip: false, pulse: false };
  for (const option of PLANS) {
    const plan = { steer: { x: option.steer[0], y: option.steer[1] }, flip: option.flip };
    const score = judge(world, plan);
    if (score.value > best.score) best = { score: score.value, risk: score.risk, ...plan };
  }
  // A purge is worth it when something is about to land and the chain would be cheaper than a life.
  if (best.risk > 1.2 && world.pulseCool <= 0) best.pulse = true;
  return best;
}

/** Rolls the field forward under `plan` and scores the end of it. Only the bodies near the skiff are
 * simulated: the far half of the field cannot change this frame's decision, and leaving it out is what
 * makes the pilot cheap enough to run over whole runs. */
function judge(world, plan) {
  const skiff0 = world.skiff;
  const near = world.bodies
    .filter((body) => body.alive && body.born <= 0)
    .map((body) => ({ body, gap: Math.hypot(body.x - skiff0.x, body.y - skiff0.y) }))
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 22)
    .map(({ body }) => ({ x: body.x, y: body.y, vx: body.vx, vy: body.vy, pole: body.pole, kind: body.kind, radius: body.radius, mass: body.mass, alive: true }));
  const field = near;
  const skiff = { x: world.skiff.x, y: world.skiff.y, vx: world.skiff.vx, vy: world.skiff.vy, pole: plan.flip ? -world.skiff.pole : world.skiff.pole, radius: world.skiff.radius };
  const wave = world.ledger.wave;

  let banked = 0;
  let touched = 0;
  let closest = Infinity;
  const step = 1 / 30;

  for (let time = 0; time < LOOK_AHEAD; time += step) {
    // The skiff: same steering and the same wall the game gives it.
    skiff.vx += (plan.steer.x * 300 - skiff.vx) * Math.min(1, step / 0.34);
    skiff.vy += (plan.steer.y * 300 - skiff.vy) * Math.min(1, step / 0.34);
    skiff.x += skiff.vx * step;
    skiff.y += skiff.vy * step;
    const hold = holdInside(skiff, world.arena.radius);
    skiff.x = hold.x;
    skiff.y = hold.y;

    for (const body of field) {
      const dx = skiff.x - body.x;
      const dy = skiff.y - body.y;
      const gap = Math.hypot(dx, dy) || 1;
      const strength = Math.min(FIELD.maxAccel, FIELD.pull / (gap + FIELD.soften)) / body.mass;
      const sign = body.pole === skiff.pole ? -1 : 1;
      body.vx += (dx / gap) * strength * sign * step;
      body.vy += (dy / gap) * strength * sign * step;
      const drag = Math.exp(-FIELD.drag * step);
      body.vx *= drag;
      body.vy *= drag;
      body.x += body.vx * step;
      body.y += body.vy * step;

      const ox = body.x - ARENA.cx;
      const oy = body.y - ARENA.cy;
      const distance = Math.hypot(ox, oy) || 1;
      const limit = Math.max(30, world.arena.radius - body.radius - 7);
      if (distance > limit) {
        const angle = Math.atan2(oy, ox);
        body.x = ARENA.cx + Math.cos(angle) * limit;
        body.y = ARENA.cy + Math.sin(angle) * limit;
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        const outward = body.vx * nx + body.vy * ny;
        const tx = -ny;
        const ty = nx;
        const slide = body.vx * tx + body.vy * ty;
        const bounce = outward > 0 ? -outward * ENTITY.restitute : outward;
        body.vx = nx * bounce + tx * slide * 0.86;
        body.vy = ny * bounce + ty * slide * 0.86;
      }

      const near = Math.hypot(body.x - skiff.x, body.y - skiff.y);
      if (body.kind === 'mine' && near < closest) closest = near;
      if (near < body.radius + skiff.radius * 0.92) {
        if (body.kind === 'spark' || body.kind === 'core') {
          banked += body.kind === 'core' ? 6 : 1;
          body.alive = false;
        } else if (body.alive) {
          touched += 1;
          body.alive = false;
        }
      }
    }
  }

  const open = field.filter((body) => body.alive && (body.kind === 'spark' || body.kind === 'core'));
  // Reachability: a spark nobody can pull any more is a stalled wave, so reward closing the gap.
  let reach = 0;
  for (const body of open) {
    const gap = Math.hypot(body.x - skiff.x, body.y - skiff.y);
    reach += Math.max(0, (520 - gap) / 520);
  }
  const risk = touched > 0 ? 4 + touched : Math.max(0, (150 - closest) / 60) * (wave >= 3 ? 1.2 : 0.8);
  // Banked sparks are the point of the game; a plan that banks nothing but sits safe is a stalled wave.
  const value = banked * 14 + reach * 1.4 - risk * 8 - (plan.flip ? 0.2 : 0);
  return { value, risk };
}

/** Keeps the previewed skiff inside the ring, matching the wall the game enforces. */
function holdInside(skiff, radius) {
  const dx = skiff.x - ARENA.cx;
  const dy = skiff.y - ARENA.cy;
  const distance = Math.hypot(dx, dy) || 1;
  const limit = Math.max(24, radius - ARENA.wallPad - skiff.radius);
  if (distance <= limit) return { x: skiff.x, y: skiff.y };
  return { x: ARENA.cx + (dx / distance) * limit, y: ARENA.cy + (dy / distance) * limit };
}

/** Plays until `test(world)` is satisfied, the run ends, or `limit` seconds have gone by. */
export function playUntil(world, test, limit = 200, pilot = makePilot(world.seed)) {
  const step = 1 / 60;
  for (let index = 0; index < Math.round(limit / step) && world.mode === 'playing' && !test(world); index += 1) {
    stepWorld(world, step, pilotOrder(world, pilot));
  }
  return world;
}

/** Plays `seconds` of the real simulation. Returns the world, for the caller to paint. */
export function playSeconds(world, seconds, pilot = makePilot(world.seed)) {
  const step = 1 / 60;
  for (let index = 0; index < Math.round(seconds / step); index += 1) {
    stepWorld(world, step, pilotOrder(world, pilot));
    if (world.mode !== 'playing') break;
  }
  return world;
}

/** Plays until the run is lost, or until `limit` seconds have gone by. */
export function playUntilOver(world, limit = 600, pilot = makePilot(world.seed + 91)) {
  const step = 1 / 60;
  for (let index = 0; index < Math.round(limit / step) && world.mode === 'playing'; index += 1) {
    stepWorld(world, step, pilotOrder(world, pilot));
  }
  return world;
}

/** The gap to the closest live mine: the drama a still frame should be caught holding. */
function threatGap(world) {
  let gap = Infinity;
  for (const body of world.bodies) {
    if (body.kind !== 'mine' || body.born > 0) continue;
    const near = Math.hypot(body.x - world.skiff.x, body.y - world.skiff.y) - body.radius;
    if (near < gap) gap = near;
  }
  return gap;
}

/**
 * Stages one photographed scene by name, playing the rules forward to it. Each scene names the moment it
 * wants — a live chain with danger arriving, a closed ring, a lost run — and the pilot plays until it.
 */
export function stageScene(name, world) {
  world.demo = name === 'title';
  if (name === 'title') {
    playSeconds(world, 6.5);
    return 'attract screen, field in play';
  }
  if (name === 'cover') {
    // The moment worth printing: a chain running, a crowd of bodies, and a mine already on its way.
    // The moment worth printing: a chain running, a crowd already faded in, a mine arriving — and the
    // wave's own announcement already gone, so nothing stands between the judge and the field.
    playUntil(world, (g) => g.ledger.chain >= 10 && g.bodies.filter((b) => b.born <= 0).length >= 30 && threatGap(g) < 210 && g.banner.life <= 0, 60, makePilot(world.seed + 5));
    return `cover: wave ${world.ledger.wave}, chain ${world.ledger.chain}, ${world.bodies.length} bodies, threat ${Math.round(threatGap(world))}px`;
  }
  if (name === 'late') {
    // Caught while the wave's own announcement is still on screen: the escalation says itself.
    playUntil(world, (g) => g.ledger.wave >= 10 && g.banner !== null && g.banner.life > 0.9 && g.banner.life < 1.8, 200, makePilot(world.seed + 17));
    return `late: wave ${world.ledger.wave}, ring ${Math.round(world.arena.radius)}px, ${world.skiff.lives} lives, banner ${world.banner ? Math.round(world.banner.life * 10) / 10 : 0}`;
  }
  if (name === 'golem') {
    // The set piece: a golem core still in play with its guard ring, and danger near the skiff.
    playUntil(world, (g) => g.bodies.some((b) => b.kind === 'core' && b.shielded) && g.bodies.filter((b) => b.anchor !== null).length >= 5 && g.ledger.chain >= 6 && threatGap(g) < 300, 120, makePilot(world.seed + 23));
    const core = world.bodies.find((b) => b.kind === 'core');
    return `golem: wave ${world.ledger.wave}, chain ${world.ledger.chain}, core ${core ? 'in play' : 'gone'}, score ${world.ledger.score}`;
  }
  if (name === 'over') {
    playUntilOver(world, 420, makePilot(world.seed + 29));
    return `over: score ${world.ledger.score}, wave ${world.ledger.wave}, lives ${world.skiff.lives}`;
  }
  playSeconds(world, 6);
  return 'default play frame';
}
