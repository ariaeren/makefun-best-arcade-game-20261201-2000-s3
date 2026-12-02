// The cabinet's face: the score across the top, the wave number under it on the left, the lives in the
// right corner, the chain the player is running on the left of the bar, the purge on the right, and the
// pole the skiff is holding in the middle. All of it in the game's own letterforms.

import { CHAIN, INK, PLAYER, POLARITY, PULSE } from './config.js';
import { drawLine, fitLine, measureLine } from './stroke_font.js';
import { drawMineShape, drawSparkShape, inkOf } from './paint_field.js';
import { formationsAt } from './wave_director.js';

/** Score across the top centre, the biggest thing on the screen apart from the field. */
export function drawScoreBar(ctx, world) {
  const ledger = world.ledger;
  const ink = inkOf(world.skiff.pole);
  const score = ledger.score.toLocaleString('en-US');

  panel(ctx, 418, 12, 444, 104, ink.ink);
  drawLine(ctx, 'SCORE', 640, 22, 15, { align: 'center', color: INK.dim, weight: 0.18, tracking: 0.55 });
  drawLine(ctx, score, 640, 42, 44, { align: 'center', color: INK.paper, weight: 0.17, glow: 18, tracking: 0.2 });

  const multiplier = Math.min(CHAIN.maxMultiplier, 1 + Math.floor(ledger.chain / 2));
  if (multiplier > 1) {
    drawLine(ctx, `CHAIN X${multiplier}`, 640, 92, 19, { align: 'center', color: ink.ink, weight: 0.2, glow: 14 });
  }
}

/** Wave number and formation, upper left: the run's place, in words. */
export function drawWaveTag(ctx, world) {
  const wave = world.ledger.wave;
  const formation = world.plan ? world.plan.formation : '';
  panel(ctx, 22, 14, 250, 96, INK.line);
  drawLine(ctx, `WAVE ${String(wave).padStart(2, '0')}`, 40, 26, 27, { color: INK.paper, weight: 0.17, glow: 10 });
  drawLine(ctx, formation, 40, 62, 16, { color: INK.warn, weight: 0.18, tracking: 0.45 });
  const sparks = world.bodies.reduce((count, body) => count + (body.kind === 'spark' || body.kind === 'core' ? 1 : 0), 0);
  const golem = world.bodies.some((body) => body.kind === 'core');
  drawLine(ctx, golem ? 'GOLEM IN PLAY' : `${sparks} SPARK${sparks === 1 ? '' : 'S'} LEFT`, 40, 88, 12, { color: golem ? INK.warn : INK.dim, weight: 0.22, tracking: 0.35 });
}

/** Lives in the right corner, drawn as little skiffs rather than a number. */
export function drawLives(ctx, world) {
  panel(ctx, 1026, 14, 232, 74, INK.line);
  drawLine(ctx, 'LIVES', 1240 - 18, 26, 15, { align: 'right', color: INK.dim, weight: 0.18, tracking: 0.55 });
  const held = world.skiff.lives;
  for (let index = 0; index < PLAYER.lives; index += 1) {
    const x = 1240 - 26 - index * 40;
    const y = 62;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.globalAlpha = index < held ? 1 : 0.22;
    ctx.strokeStyle = index < held ? INK.good : INK.dim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -8);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

/** The bottom bar: chain on the left, the pole in the middle, the purge on the right. */
export function drawStatusBand(ctx, world) {
  const ink = inkOf(world.skiff.pole);
  const other = inkOf(-world.skiff.pole);

  panel(ctx, 22, 634, 300, 74, INK.line);
  drawLine(ctx, 'CHAIN', 40, 646, 14, { color: INK.dim, weight: 0.2, tracking: 0.5 });
  drawLine(ctx, `X${Math.min(CHAIN.maxMultiplier, 1 + Math.floor(world.ledger.chain / 2))}`, 40, 666, 26, { color: ink.ink, weight: 0.2, glow: 12 });
  drawLine(ctx, `${world.ledger.chain} IN A ROW`, 150, 672, 13, { color: INK.dim, weight: 0.22, tracking: 0.3 });
  meter(ctx, 40, 692, 264, 7, world.ledger.chainTimer / CHAIN.windowSeconds, ink.ink);

  panel(ctx, 490, 634, 300, 74, ink.ink);
  drawLine(ctx, 'POLARITY', 640, 646, 14, { align: 'center', color: INK.dim, weight: 0.2, tracking: 0.5 });
  drawLine(ctx, ink.name, 640, 664, 24, { align: 'center', color: ink.ink, weight: 0.2, glow: 16 });
  drawLine(ctx, `PULLS ${other.name}`, 640, 694, 12, { align: 'center', color: INK.dim, weight: 0.24, tracking: 0.3 });

  const ready = world.pulseCool <= 0;
  panel(ctx, 958, 634, 300, 74, ready ? INK.good : INK.line);
  drawLine(ctx, 'PURGE PULSE', 976, 646, 14, { color: INK.dim, weight: 0.2, tracking: 0.5 });
  drawLine(ctx, ready ? 'READY  SHIFT' : 'CHARGING', 976, 666, 22, { color: ready ? INK.good : INK.dim, weight: 0.2, glow: ready ? 14 : 0 });
  meter(ctx, 976, 692, 264, 7, ready ? 1 : 1 - world.pulseCool / PULSE.cooldownSeconds, ready ? INK.good : INK.dim);
}

/**
 * The cabinet's side rails. The arena is a circle, and a circle on a wide screen leaves two dark
 * margins: they carry the run's ladder on the left and the field's key on the right, so a still frame
 * says how far the game escalates and what its shapes mean without anyone having to play it.
 */
export function drawSideRails(ctx, world) {
  const ink = inkOf(world.skiff.pole);
  const wave = world.ledger.wave;

  panel(ctx, 22, 132, 176, 434, INK.line);
  fitLine(ctx, 'WAVE LADDER', 40, 148, 140, 13, { color: INK.dim, weight: 0.22, tracking: 0.4 });
  const ladder = formationsAt(Math.max(wave, 1)).slice(-7);
  ladder.forEach((formation, index) => {
    const current = index === ladder.length - 1;
    const y = 176 + index * 54;
    fitLine(ctx, `W${String(formation.from).padStart(2, '0')}`, 40, y, 140, 11, { color: current ? ink.ink : INK.dim, weight: 0.26, tracking: 0.3 });
    fitLine(ctx, formation.name, 40, y + 16, 140, current ? 15 : 12, { color: current ? INK.paper : INK.dim, weight: 0.22, tracking: 0.26, glow: current ? 12 : 0 });
    ctx.save();
    ctx.globalAlpha = current ? 0.9 : 0.28;
    ctx.strokeStyle = current ? ink.ink : INK.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, y + 38);
    ctx.lineTo(180, y + 38);
    ctx.stroke();
    ctx.restore();
  });

  panel(ctx, 1082, 132, 176, 434, INK.line);
  fitLine(ctx, 'FIELD KEY', 1100, 148, 140, 13, { color: INK.dim, weight: 0.22, tracking: 0.4 });
  const rows = [
    { kind: 'spark', pole: 1, label: 'SPARK +' },
    { kind: 'spark', pole: -1, label: 'SPARK -' },
    { kind: 'mine', pole: 1, label: 'MINE +' },
    { kind: 'mine', pole: -1, label: 'MINE -' },
  ];
  rows.forEach((row, index) => {
    const y = 200 + index * 68;
    const sample = { kind: row.kind, pole: row.pole, radius: row.kind === 'spark' ? 10 : 14, flare: 0, bounce: 0, spin: 0.2 * index };
    ctx.save();
    ctx.translate(1116, y + 12);
    if (row.kind === 'spark') drawSparkShape(ctx, sample, inkOf(row.pole), 0);
    else drawMineShape(ctx, sample, inkOf(row.pole));
    ctx.restore();
    fitLine(ctx, row.label, 1146, y + 6, 112, 13, { color: inkOf(row.pole).ink, weight: 0.24, tracking: 0.26 });
  });
  fitLine(ctx, 'MATCH PUSHES', 1100, 478, 140, 12, { color: ink.ink, weight: 0.24, tracking: 0.2 });
  fitLine(ctx, 'OPPOSITE PULLS', 1100, 500, 140, 12, { color: inkOf(-world.skiff.pole).ink, weight: 0.24, tracking: 0.2 });
  fitLine(ctx, `RUN ${Math.floor(world.runTime)} SEC`, 1100, 532, 140, 11, { color: INK.dim, weight: 0.26, tracking: 0.3 });
}

/** A wave's announcement, big and centred, fading out on its own clock. */
export function drawBanner(ctx, world) {
  const banner = world.banner;
  if (!banner || banner.life <= 0) return;
  const left = banner.life / banner.max;
  // In fast, out slow, with the formation's name under it: the player always knows which wave they are in.
  const alpha = left > 0.86 ? (1 - left) / 0.14 : Math.min(1, left * 3);
  const rise = (1 - left) * 14;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  drawLine(ctx, banner.title, 640, 150 + rise, 52, { align: 'center', color: INK.paper, weight: 0.15, glow: 26, tracking: 0.4 });
  drawLine(ctx, banner.sub, 640, 214 + rise, 24, { align: 'center', color: INK.warn, weight: 0.18, glow: 12, tracking: 0.8 });
  ctx.restore();
}

/** The pole legend, so a first-time viewer of a still frame knows what the two colours mean. */
export function drawLegend(ctx, world) {
  const ink = inkOf(world.skiff.pole);
  const other = inkOf(-world.skiff.pole);
  const y = 592;
  chip(ctx, 24, y, ink.ink, 'YOU');
  chip(ctx, 104, y, other.ink, 'ATTRACTED');
  chip(ctx, 276, y, ink.ink, 'REPELLED');
  drawLine(ctx, 'MAGNETRON  ·  A MINE ENDS A LIFE', 1256, y + 4, 13, { align: 'right', color: INK.danger, weight: 0.22, tracking: 0.4, alpha: 0.9 });
}

function chip(ctx, x, y, color, text) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + 8, y + 8, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawLine(ctx, text, x + 22, y + 1, 12, { color: INK.dim, weight: 0.22, tracking: 0.35 });
}

/** A thin filled bar, used by the chain window and the purge cooldown. */
function meter(ctx, x, y, width, height, fraction, color) {
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = INK.line;
  ctx.fillRect(x, y, width, height);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  ctx.restore();
}

/** A bevelled panel behind a readout: the cabinet's frame, not a web card. */
function panel(ctx, x, y, width, height, edge) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,20,0.78)';
  ctx.strokeStyle = edge;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2;
  const notch = 10;
  ctx.beginPath();
  ctx.moveTo(x + notch, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height - notch);
  ctx.lineTo(x + width - notch, y + height);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x, y + notch);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
