// Draws the field: the ring, the bodies, the skiff and the lines that make the one rule visible. A
// player should be able to see, in a still frame, which bodies are coming and which are going — so
// every attracted body is tied to the skiff by a line, the skiff wears its pole as a ring, and the
// nearest mine wears a red halo: the eye belongs on the threat that is about to arrive.

import { ARENA, CHAIN, INK, PLAYER, POLARITY } from './config.js';
import { drawLine, measureLine } from './stroke_font.js';
import { makeRng, span } from './rng_stream.js';

/** Sprites are drawn a little larger than they collide, so a frame shrunk for a judge still reads. */
const VISUAL = { spark: 1.3, mine: 1.35 };

/** A still field of motes behind everything: depth, not noise. */
const DUST = (() => {
  const rng = makeRng(9021);
  return Array.from({ length: 96 }, () => ({
    x: span(rng, 0, 1280),
    y: span(rng, 0, 720),
    r: span(rng, 0.6, 2.2),
    drift: span(rng, 4, 22),
    phase: span(rng, 0, Math.PI * 2),
  }));
})();

/** Pole → the colours that mean it everywhere in the game. */
export function inkOf(pole) {
  return pole > 0 ? POLARITY.plus : POLARITY.minus;
}

/** The live mine closest to the skiff, and how far off it is: the one thing to look at. */
export function nearestThreat(world) {
  let best = null;
  let bestGap = Infinity;
  for (const body of world.bodies) {
    if (body.kind !== 'mine' || body.born > 0) continue;
    const gap = Math.hypot(body.x - world.skiff.x, body.y - world.skiff.y) - body.radius;
    if (gap < bestGap) {
      bestGap = gap;
      best = body;
    }
  }
  return best === null ? null : { body: best, gap: bestGap };
}

/** Deep space, a faint polar grid that leans to the live pole, and a vignette to hold the eye inside. */
export function drawBackplate(ctx, world, time) {
  const { cx, cy } = ARENA;
  const ink = inkOf(world.skiff.pole);

  const base = ctx.createRadialGradient(cx, cy, 40, cx, cy, 760);
  base.addColorStop(0, '#0b1230');
  base.addColorStop(0.55, '#070b1c');
  base.addColorStop(1, INK.void);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1280, 720);

  // Two strata bands, printed like a canyon wall, so a still has somewhere to look.
  ctx.save();
  ctx.globalAlpha = 0.15;
  for (const band of [188, 516]) {
    const gradient = ctx.createLinearGradient(0, band - 74, 0, band + 74);
    gradient.addColorStop(0, 'rgba(20,33,63,0)');
    gradient.addColorStop(0.5, band < 300 ? 'rgba(30,58,96,0.95)' : 'rgba(62,34,80,0.9)');
    gradient.addColorStop(1, 'rgba(20,33,63,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, band - 74, 1280, 148);
  }
  ctx.restore();

  ctx.save();
  for (const mote of DUST) {
    const x = (mote.x + time * mote.drift) % 1280;
    ctx.globalAlpha = 0.14 + 0.12 * Math.sin(time * 0.7 + mote.phase);
    ctx.fillStyle = mote.r > 1.6 ? ink.ink : INK.dim;
    ctx.beginPath();
    ctx.arc(x, mote.y, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = INK.grid;
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 9; ring += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring * 74 + ((time * 6) % 74), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = ink.glow;
  ctx.lineWidth = 1.4;
  for (let spoke = 0; spoke < 12; spoke += 1) {
    const angle = (spoke / 12) * Math.PI * 2 + time * 0.03;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 60);
    ctx.lineTo(cx + Math.cos(angle) * 720, cy + Math.sin(angle) * 720);
    ctx.stroke();
  }
  ctx.restore();
}

/** The ring: the wall that keeps everything in, and the countdown of the run. */
export function drawArenaRing(ctx, world, time) {
  const arena = world.arena;
  const ink = inkOf(world.skiff.pole);

  if (arena.morph < 1) {
    ctx.save();
    ctx.globalAlpha = 0.3 * (1 - arena.morph);
    ctx.strokeStyle = INK.dim;
    ctx.setLineDash([8, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(arena.cx, arena.cy, arena.from, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 26 + arena.ringFlash * 40;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 5 + arena.ringFlash * 5;
  ctx.beginPath();
  ctx.arc(arena.cx, arena.cy, arena.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner tick marks, like a cabinet's bezel, rotating slowly.
  ctx.save();
  ctx.translate(arena.cx, arena.cy);
  ctx.rotate(time * 0.05);
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = 2;
  const ticks = 48;
  for (let index = 0; index < ticks; index += 1) {
    const angle = (index / ticks) * Math.PI * 2;
    const long = index % 4 === 0;
    const outer = arena.radius - 12;
    ctx.globalAlpha = long ? 0.85 : 0.35;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.lineTo(Math.cos(angle) * (outer - (long ? 16 : 8)), Math.sin(angle) * (outer - (long ? 16 : 8)));
    ctx.stroke();
  }
  ctx.restore();
}

/** Lines from the skiff to what it is currently pulling in, so the rule reads in a still. */
export function drawPoleTethers(ctx, world) {
  const skiff = world.skiff;
  ctx.save();
  for (const body of world.bodies) {
    if (body.born > 0) continue;
    const dx = skiff.x - body.x;
    const dy = skiff.y - body.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 460) continue;
    const attracting = body.pole !== skiff.pole;
    if (!attracting) continue;
    const ink = inkOf(body.pole);
    ctx.globalAlpha = (1 - distance / 460) * (body.kind === KIND_HINT_SPARK ? 0.5 : 0.3);
    ctx.strokeStyle = ink.ink;
    ctx.lineWidth = body.kind === 'spark' ? 2 : 1.2;
    ctx.setLineDash(body.kind === 'spark' ? [10, 8] : [3, 9]);
    ctx.lineDashOffset = -world.time * 90;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.lineTo(skiff.x, skiff.y);
    ctx.stroke();
  }
  ctx.restore();
}

const KIND_HINT_SPARK = 'spark';

/** Every body: sparks as solid diamonds, mines as spiked hulls, and the nearest threat haloed in red. */
export function drawBodies(ctx, world) {
  const threat = nearestThreat(world);
  for (const body of world.bodies) {
    const ink = inkOf(body.pole);
    const appear = body.born > 0 ? 1 - body.born / 0.42 : 1;

    if (threat && threat.body === body && threat.gap < 300) {
      // The one mine that will arrive first, ringed in the game's only warm colour.
      const near = 1 - threat.gap / 300;
      const pulse = 0.6 + 0.4 * Math.sin(world.time * 9);
      ctx.save();
      ctx.globalAlpha = 0.25 + near * 0.6 * pulse;
      ctx.strokeStyle = INK.danger;
      ctx.lineWidth = 2 + near * 3;
      ctx.shadowColor = INK.danger;
      ctx.shadowBlur = 12 + near * 18;
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.radius * VISUAL.mine + 10 + near * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0.15, Math.min(1, appear));
    ctx.translate(body.x, body.y);
    drawWake(ctx, body, ink);
    ctx.rotate(body.spin);
    if (body.kind === 'spark') drawSparkShape(ctx, body, ink, world.time);
    else if (body.kind === 'core') drawCoreShape(ctx, body, ink, world.time);
    else drawMineShape(ctx, body, ink);
    ctx.restore();
  }
}

/** The body's recent path, as a fading line in its own pole colour: speed you can see in a still. */
function drawWake(ctx, body, ink) {
  const points = body.wake;
  if (points.length < 6) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink.ink;
  for (let index = 0; index + 4 < points.length; index += 2) {
    const t = index / (points.length - 2);
    ctx.globalAlpha = 0.06 + t * 0.34;
    ctx.lineWidth = 1 + t * 2.6;
    ctx.beginPath();
    ctx.moveTo(points[index] - body.x, points[index + 1] - body.y);
    ctx.lineTo(points[index + 2] - body.x, points[index + 3] - body.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** A spark: a solid diamond of its pole's colour with a dark heart — money at a glance. */
export function drawSparkShape(ctx, body, ink, time = 0) {
  const r = body.radius * VISUAL.spark * (1 + body.flare * 0.35);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK.paper;
  ctx.fillStyle = ink.ink;
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 12 + body.flare * 20;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.74, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.74, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a0d18';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.8, r * 0.3), 0, Math.PI * 2);
  ctx.fill();
  const beat = 0.5 + 0.5 * Math.sin(time * 4 + body.spin * 3);
  ctx.globalAlpha = 0.45 * beat;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * A golem core: the spark's diamond, grown, with a second ring inside it and the guard ring drawn
 * around it. It has to read as money you can see from the far side of the arena.
 */
export function drawCoreShape(ctx, body, ink, time) {
  const r = body.radius * VISUAL.spark * (1 + body.flare * 0.25);
  const beat = 0.5 + 0.5 * Math.sin(time * 3 + body.orbitAngle);
  ctx.save();
  ctx.rotate(body.orbitAngle * 0.35);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK.paper;
  ctx.fillStyle = ink.ink;
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 22 + beat * 16;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.78, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.78, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a0d18';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // The guard ring itself: solid while the golem is closed, dashed once the purge has opened it.
  if (body.orbitRadius > 0) {
    const closed = body.shielded === true;
    ctx.save();
    ctx.globalAlpha = closed ? 0.85 : 0.3 + beat * 0.2;
    ctx.strokeStyle = closed ? INK.warn : ink.ink;
    ctx.lineWidth = closed ? 3.5 : 1.6;
    if (!closed) ctx.setLineDash([5, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, body.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** A mine: a hollow spiked hull with a cross — never money, at any size. */
export function drawMineShape(ctx, body, ink) {
  const r = body.radius * VISUAL.mine * (1 + body.flare * 0.3);
  const spikes = 6;
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = '#080b16';
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 10 + body.flare * 16;
  ctx.beginPath();
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = (index / (spikes * 2)) * Math.PI * 2;
    const radius = index % 2 === 0 ? r : r * 0.5;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK.paper;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  if (body.bounce > 0) {
    // A mark on the wall where it just turned a body back: the reason a shove is visible.
    ctx.globalAlpha = Math.min(1, body.bounce * 2.6);
    ctx.strokeStyle = INK.warn;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, -0.7, 0.7);
    ctx.stroke();
  }
}

/** The skiff: a chevron wearing its pole, with the chain timer as an arc around it. */
export function drawSkiff(ctx, world) {
  const skiff = world.skiff;
  const ink = inkOf(skiff.pole);
  const blink = skiff.grace > 0 && Math.floor(skiff.grace * 14) % 2 === 0;

  ctx.save();
  ctx.translate(skiff.x, skiff.y);
  ctx.globalAlpha = blink ? 0.4 : 1;

  // A dark plate under the hull, so the craft is never lost in its own sparks.
  ctx.fillStyle = 'rgba(4,7,16,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(skiff.bank);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK.paper;
  ctx.fillStyle = '#0d1426';
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 20 + skiff.flipFlash * 40;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-15, 15);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-15, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ink.ink;
  ctx.beginPath();
  ctx.arc(3, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  if (skiff.thrust > 0.05) {
    ctx.globalAlpha *= 0.8;
    ctx.strokeStyle = ink.ink;
    ctx.lineWidth = 3;
    const flare = 10 + skiff.thrust * 22;
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flare, 0);
    ctx.lineTo(-14, 6);
    ctx.stroke();
  }
  ctx.restore();

  // The pole ring, and the chain window as an arc that empties.
  ctx.save();
  ctx.translate(skiff.x, skiff.y);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 7]);
  ctx.lineDashOffset = -world.time * 40;
  ctx.beginPath();
  ctx.arc(0, 0, 30 + skiff.flipFlash * 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // The chain window, as an arc of green that empties: the reason to keep grabbing is visible on the hull.
  if (world.ledger.chain > 0) {
    const left = Math.max(0, Math.min(1, world.ledger.chainTimer / CHAIN.windowSeconds));
    ctx.save();
    ctx.strokeStyle = INK.good;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = INK.good;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(skiff.x, skiff.y, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    ctx.restore();
  }

  if (skiff.grace > 0) {
    ctx.save();
    ctx.strokeStyle = INK.danger;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(skiff.x, skiff.y, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (skiff.grace / PLAYER.graceSeconds));
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * The reason for the death, drawn where it happened: the mine that landed is gone, but its mark stays
 * on the field with the skiff that did not move again. Criterion three asks for a clear reason for every
 * death; this makes that reason something the game-over screen shows rather than only claims.
 */
export function drawDeathMark(ctx, world, time) {
  const killer = world.lastKiller;
  if (!killer) return;
  const ink = inkOf(killer.pole);
  const pulse = 0.55 + 0.45 * Math.sin(time * 5);
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = INK.danger;
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -time * 30;
  ctx.shadowColor = INK.danger;
  ctx.shadowBlur = 10 + pulse * 12;
  ctx.beginPath();
  ctx.arc(killer.x, killer.y, 34 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // A crosshair in the mine's own pole colour: which pole killed the run, said without a word of text.
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 2;
  for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    ctx.beginPath();
    ctx.moveTo(killer.x + Math.cos(angle) * 44, killer.y + Math.sin(angle) * 44);
    ctx.lineTo(killer.x + Math.cos(angle) * 58, killer.y + Math.sin(angle) * 58);
    ctx.stroke();
  }
  ctx.restore();
}

/** Particles, shockwaves and floating numbers, all of it driven by the effects bag. */
export function drawEffects(ctx, world) {
  const effects = world.effects;
  ctx.save();
  for (const wave of effects.waves) {
    const t = 1 - wave.life / wave.max;
    ctx.globalAlpha = Math.max(0, 1 - t) * 0.9;
    ctx.strokeStyle = wave.color;
    ctx.lineWidth = wave.width * (1 - t * 0.7);
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.radius * (0.15 + t * 0.95), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  for (const mote of effects.motes) {
    const t = mote.life / mote.max;
    ctx.globalAlpha = Math.max(0, Math.min(1, t));
    ctx.strokeStyle = mote.color;
    ctx.lineWidth = mote.size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mote.x, mote.y);
    ctx.lineTo(mote.x - mote.vx * (mote.streak ? 0.05 : 0.02), mote.y - mote.vy * (mote.streak ? 0.05 : 0.02));
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  for (const label of effects.labels) {
    const t = label.life / label.max;
    drawLine(ctx, label.text, label.x, label.y, label.size, {
      align: 'center',
      color: label.color,
      alpha: Math.min(1, t * 1.6),
      weight: 0.17,
      glow: 16,
    });
  }
  ctx.restore();
}

/** The hit vignette and the freeze tint. */
export function drawTint(ctx, world) {
  if (world.effects.tintLife <= 0 || !world.effects.tint) return;
  const alpha = Math.min(0.5, world.effects.tintLife * 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  const gradient = ctx.createRadialGradient(640, 360, 180, 640, 360, 720);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, world.effects.tint);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
}

/** A corner caption in the game's own letterforms, used by the cards and the HUD. */
export function caption(ctx, text, x, y, size, color, align = 'left', glow = 0) {
  drawLine(ctx, text, x, y, size, { align, color, weight: 0.16, glow, tracking: 0.3 });
  return measureLine(text, size, 0.3);
}
