// Draws the field: the ring, the bodies, the skiff and the lines that make the one rule visible. A
// player should be able to see, in a still frame, which bodies are coming and which are going — so
// every attracted body is tied to the skiff by a line, and the skiff wears its pole as a ring.

import { ARENA, INK, POLARITY } from './config.js';
import { drawLine, measureLine } from './stroke_font.js';

/** Pole → the colours that mean it everywhere in the game. */
export function inkOf(pole) {
  return pole > 0 ? POLARITY.plus : POLARITY.minus;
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

/** Every body: sparks as open diamonds, mines as spiked hulls, both ringed by their pole's colour. */
export function drawBodies(ctx, world) {
  for (const body of world.bodies) {
    const ink = inkOf(body.pole);
    const appear = body.born > 0 ? 1 - body.born / 0.42 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, Math.min(1, appear));
    ctx.translate(body.x, body.y);
    ctx.rotate(body.spin);
    if (body.kind === 'spark') drawSpark(ctx, body, ink, world);
    else drawMine(ctx, body, ink, world);
    ctx.restore();
  }
}

/** A spark: a four-point diamond with a hot core, drawn as line work so it stays crisp when shrunk. */
function drawSpark(ctx, body, ink, world) {
  const r = body.radius * (1 + body.flare * 0.35);
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = ink.deep;
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 14 + body.flare * 22;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK.paper;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.6, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
  const beat = 0.5 + 0.5 * Math.sin(world.time * 4 + body.spin * 3);
  ctx.globalAlpha = 0.5 * beat;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.stroke();
}

/** A mine: a spiked hull with a dark core and a cross, unmistakably not money. */
function drawMine(ctx, body, ink, world) {
  const r = body.radius * (1 + body.flare * 0.3);
  const spikes = 8;
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = '#0a0d18';
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 12 + body.flare * 18;
  ctx.beginPath();
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = (index / (spikes * 2)) * Math.PI * 2;
    const radius = index % 2 === 0 ? r : r * 0.55;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = ink.ink;
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, -r * 0.34);
  ctx.lineTo(r * 0.34, r * 0.34);
  ctx.moveTo(r * 0.34, -r * 0.34);
  ctx.lineTo(-r * 0.34, r * 0.34);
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

  ctx.rotate(skiff.bank);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK.paper;
  ctx.fillStyle = '#0d1426';
  ctx.shadowColor = ink.glow;
  ctx.shadowBlur = 18 + skiff.flipFlash * 40;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-13, 13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-13, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ink.ink;
  ctx.beginPath();
  ctx.arc(2, 0, 4.2, 0, Math.PI * 2);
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

  if (skiff.grace > 0) {
    ctx.save();
    ctx.strokeStyle = INK.danger;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(skiff.x, skiff.y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (skiff.grace / 1.8));
    ctx.stroke();
    ctx.restore();
  }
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
