// The waves, and how they escalate in a way you can read at a glance: each wave names its formation,
// and a formation is a shape the bodies are laid out in. Simple scatter first; corridors, vaults and
// sieges later, once the player knows the pole rule well enough to be threatened with geometry.

import { ARENA, ENTITY, WAVE } from './config.js';
import { KIND_MINE, KIND_SPARK, makeBody, makeGolem } from './field_bodies.js';
import { ringPoint } from './arena_ring.js';
import { flip, span } from './rng_stream.js';

/** A point inside the ring: `angle` about the centre, `frac` of the usable radius. */
function place(arena, angle, frac) {
  const radius = Math.max(30, (arena.radius - ARENA.wallPad - 26) * frac);
  return { x: arena.cx + Math.cos(angle) * radius, y: arena.cy + Math.sin(angle) * radius };
}

/** Every formation the director draws from, with the wave it joins at. */
export const PATTERNS = [
  {
    name: 'SCATTER',
    from: 1,
    /** Loose bodies, a few sparks near the skiff so the rule is learned in the first seconds. */
    build(arena, rng, counts) {
      const bodies = [];
      for (let index = 0; index < counts.sparks; index += 1) bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, rng() * Math.PI * 2, 0.2 + rng() * 0.75), rng));
      for (let index = 0; index < counts.mines; index += 1) bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, rng() * Math.PI * 2, 0.35 + rng() * 0.62), rng));
      return bodies;
    },
  },
  {
    name: 'TWINS',
    from: 2,
    /** Every body mirrored through the centre: one pull is two pulls, and the far side tells you the pole. */
    build(arena, rng, counts) {
      const bodies = [];
      for (let index = 0; index < counts.sparks; index += 1) {
        const angle = rng() * Math.PI * 2;
        const frac = 0.3 + rng() * 0.6;
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, angle, frac), rng));
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, angle + Math.PI, frac), rng));
      }
      for (let index = 0; index < counts.mines; index += 1) {
        const angle = rng() * Math.PI * 2;
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, angle, 0.55 + rng() * 0.4), rng));
      }
      return bodies;
    },
  },
  {
    name: 'CORRIDOR',
    from: 4,
    /** Two walls of mines across the arena with the pay inside: reach through, or bank the near ones. */
    build(arena, rng, counts) {
      const bodies = [];
      const tilt = rng() * Math.PI;
      const lanes = Math.max(3, Math.round(counts.mines / 2));
      for (let lane = 0; lane < lanes; lane += 1) {
        const angle = tilt + (lane / (lanes - 1)) * Math.PI * 0.9 - Math.PI * 0.45;
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, angle, 0.82), rng));
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, angle + Math.PI, 0.82), rng));
      }
      for (let index = 0; index < counts.sparks; index += 1) {
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, tilt + Math.PI / 2 + rng() * Math.PI, 0.15 + rng() * 0.4), rng));
      }
      return bodies;
    },
  },
  {
    name: 'LADDER',
    from: 6,
    /** Poles alternate along a rung line: a path up the arena that only works one pole at a time. */
    build(arena, rng, counts) {
      const bodies = [];
      const tilt = rng() * Math.PI;
      const rungs = Math.min(12, Math.max(6, counts.sparks + 2));
      for (let rung = 0; rung < rungs; rung += 1) {
        const angle = tilt + (rung / (rungs - 1)) * Math.PI * 1.6 - Math.PI * 0.8;
        bodies.push(bodyAt(rung % 2 === 0 ? KIND_SPARK : KIND_MINE, arena, rng, place(arena, angle, 0.45 + (rung % 3) * 0.18), rng));
        bodies.push(bodyAt(rung % 2 === 0 ? KIND_MINE : KIND_SPARK, arena, rng, place(arena, angle + Math.PI, 0.45 + ((rung + 1) % 3) * 0.18), rng));
      }
      return bodies;
    },
  },
  {
    name: 'VAULT',
    from: 8,
    /** The pay in the middle, a mine ring around it. Getting in is easy; getting out is the wave. */
    build(arena, rng, counts) {
      const bodies = [];
      const guard = Math.max(5, Math.round(counts.mines * 0.7));
      for (let index = 0; index < guard; index += 1) {
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, (index / guard) * Math.PI * 2 + rng() * 0.2, 0.72), rng));
      }
      for (let index = 0; index < counts.sparks; index += 1) {
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, rng() * Math.PI * 2, 0.05 + rng() * 0.34), rng));
      }
      for (let index = guard; index < counts.mines; index += 1) {
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, rng() * Math.PI * 2, 0.25 + rng() * 0.4), rng));
      }
      return bodies;
    },
  },
  {
    name: 'SIEGE',
    from: 11,
    /** Mines already skimming the ring, and a shrinking arena: the wall itself is the hazard. */
    build(arena, rng, counts) {
      const bodies = [];
      const pinned = Math.max(6, Math.round(counts.mines * 0.8));
      for (let index = 0; index < pinned; index += 1) {
        const angle = (index / pinned) * Math.PI * 2;
        const point = ringPoint(arena, angle, 26);
        const body = bodyAt(KIND_MINE, arena, rng, point);
        // Sent along the wall rather than at the skiff: a siege ring that still obeys the one rule.
        body.vx = -Math.sin(angle) * 150;
        body.vy = Math.cos(angle) * 150;
        bodies.push(body);
      }
      for (let index = 0; index < counts.sparks; index += 1) {
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, rng() * Math.PI * 2, 0.2 + rng() * 0.55), rng));
      }
      for (let index = pinned; index < counts.mines; index += 1) {
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, rng() * Math.PI * 2, 0.4 + rng() * 0.4), rng));
      }
      return bodies;
    },
  },
  {
    name: 'GOLEM',
    from: 6,
    /** A golem: a core worth a wave of points, ringed by mines that hold formation. The vault comes to you. */
    build(arena, rng, counts) {
      const bodies = [];
      const golem = makeGolem(arena, rng, place(arena, rng() * Math.PI * 2, 0.42), flip(rng));
      bodies.push(...golem);
      for (let index = 0; index < Math.max(4, counts.sparks - 4); index += 1) {
        bodies.push(bodyAt(KIND_SPARK, arena, rng, place(arena, rng() * Math.PI * 2, 0.2 + rng() * 0.6)));
      }
      for (let index = 0; index < Math.round(counts.mines * 0.6); index += 1) {
        bodies.push(bodyAt(KIND_MINE, arena, rng, place(arena, rng() * Math.PI * 2, 0.3 + rng() * 0.6)));
      }
      return bodies;
    },
  },
  {
    name: 'MAELSTROM',
    from: 14,
    /** Two counter-spirals: the field itself is moving, and the storm crosswind does the rest. */
    build(arena, rng, counts) {
      const bodies = [];
      const arms = 3;
      const per = Math.max(4, Math.round((counts.sparks + counts.mines) / arms));
      for (let arm = 0; arm < arms; arm += 1) {
        for (let step = 0; step < per; step += 1) {
          const frac = 0.12 + (step / per) * 0.82;
          const angle = (arm / arms) * Math.PI * 2 + step * 0.42;
          const kind = step % 3 === 0 ? KIND_MINE : KIND_SPARK;
          bodies.push(bodyAt(kind, arena, rng, place(arena, angle, frac), rng));
        }
      }
      return bodies;
    },
  },
];

/** A body at a point, given a little drift so a fresh wave is already moving. */
function bodyAt(kind, arena, rng, point) {
  const away = Math.atan2(point.y - arena.cy, point.x - arena.cx);
  const angle = away + Math.PI + span(rng, -0.7, 0.7);
  const speed = span(rng, 20, 75);
  return makeBody(kind, flip(rng), point.x, point.y, Math.cos(angle) * speed, Math.sin(angle) * speed, rng);
}

/** The formations available at `number`, in the order they were introduced. */
export function formationsAt(number) {
  return PATTERNS.filter((pattern) => number >= pattern.from);
}

/**
 * What wave `number` is: its formation's name, how many bodies it brings and its builder. Formations
 * rotate in the order they unlock, and a golem arrives on every third wave from its sixth: the run
 * reads as a sequence of set pieces, not a lottery.
 */
export function planWave(number, rng) {
  const golemWave = number >= WAVE.golemFrom && (number - WAVE.golemFrom) % WAVE.golemEvery === 0;
  const golem = PATTERNS.find((pattern) => pattern.name === 'GOLEM');
  const pool = formationsAt(number);
  const pattern = golemWave ? golem : pool[Math.floor(rng() * pool.length) % pool.length];
  return {
    number,
    formation: pattern.name,
    sparks: Math.min(22, Math.round(WAVE.sparks + WAVE.sparksGrowth * (number - 1))),
    mines: Math.min(34, Math.round(WAVE.mines + WAVE.minesGrowth * (number - 1))),
    build: pattern.build,
  };
}

/** Builds a wave's bodies, staggered so the field fades in from the middle outward. */
export function composeField(plan, arena, rng) {
  const bodies = plan.build(arena, rng, { sparks: plan.sparks, mines: plan.mines });
  const live = bodies.slice(0, ENTITY.maxCount);
  live.forEach((body, index) => {
    body.born = Math.min(1.4, 0.2 + index * 0.012);
  });
  return live;
}
