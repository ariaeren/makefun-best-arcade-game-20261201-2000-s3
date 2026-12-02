// The attract screen, the pause, and the game-over card — the three screens that show an arcade game is
// complete: a title with its rules, and an end that states the final score, the wave it reached and what
// caught the skiff. Everything is drawn from the game's own letterforms on top of the live field.

import { INK, POLARITY } from './config.js';
import { drawLine } from './stroke_font.js';
import { drawDeathMark, inkOf } from './paint_field.js';

const TITLE = 'MAGNETRON';
const RULE = 'YOU ATTRACT WHAT YOU OPPOSE';

/** A dark wash so the cards stay readable over a busy field, leaving the ring visible. */
function scrim(ctx, strength = 0.62) {
  ctx.save();
  const gradient = ctx.createRadialGradient(640, 360, 120, 640, 360, 780);
  gradient.addColorStop(0, `rgba(4,6,14,${strength * 0.55})`);
  gradient.addColorStop(1, `rgba(3,4,10,${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
}

/** A double keyline frame, the way a cabinet's bezel is printed. */
function frame(ctx, x, y, width, height, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.strokeRect(x, y, width, height);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 8, y + 8, width - 16, height - 16);
  ctx.restore();
}

/** The title screen: name, the one rule, the controls, and what to press. */
export function drawTitleCard(ctx, world, time) {
  // Light enough that the attract field keeps playing behind the card: the title shows a game, not a poster.
  scrim(ctx, 0.52);
  const ink = inkOf(world.skiff.pole);
  frame(ctx, 232, 84, 816, 552, ink.ink);

  drawLine(ctx, 'POLARITY ARCADE', 640, 116, 16, { align: 'center', color: INK.dim, weight: 0.2, tracking: 1 });
  drawLine(ctx, TITLE, 640, 146, 76, { align: 'center', color: INK.paper, weight: 0.14, glow: 30, tracking: 0.34 });
  ctx.save();
  ctx.globalAlpha = 0.7;
  drawLine(ctx, TITLE, 640, 150, 76, { align: 'center', color: ink.glow, weight: 0.14, glow: 40, tracking: 0.34 });
  ctx.restore();

  drawLine(ctx, RULE, 640, 254, 25, { align: 'center', color: ink.ink, weight: 0.18, glow: 16, tracking: 0.5 });

  const lines = [
    ['W A S D', 'FLY THE SKIFF'],
    ['SPACE / CLICK', 'FLIP POLARITY'],
    ['SHIFT / R CLICK', 'PURGE, SPENDS CHAIN'],
    ['GRAB A SPARK', 'CHAIN PAYS UP TO X9'],
    ['TOUCH A MINE', 'LOSE A LIFE'],
    ['P  AND  M', 'PAUSE  AND  MUTE'],
  ];
  lines.forEach(([key, what], index) => {
    const y = 312 + index * 34;
    drawLine(ctx, key, 566, y, 15, { align: 'right', color: POLARITY.minus.ink, weight: 0.2, tracking: 0.35 });
    drawLine(ctx, what, 600, y, 15, { color: INK.paper, weight: 0.2, tracking: 0.35 });
  });

  const beat = 0.55 + 0.45 * Math.sin(time * 4);
  drawLine(ctx, 'PRESS ENTER TO PLAY', 640, 540, 30, { align: 'center', color: INK.paper, weight: 0.17, glow: 22 * beat, alpha: 0.5 + beat * 0.5 });
  if (world.ledger.best > 0) {
    drawLine(ctx, `BEST ${world.ledger.best.toLocaleString('en-US')}`, 640, 592, 18, { align: 'center', color: INK.warn, weight: 0.2, tracking: 0.5 });
  }
}

/** Pause: the field holds, the reason says why. */
export function drawPauseCard(ctx, world) {
  scrim(ctx, 0.5);
  const ink = inkOf(world.skiff.pole);
  frame(ctx, 440, 260, 400, 170, ink.ink);
  drawLine(ctx, 'PAUSED', 640, 300, 46, { align: 'center', color: INK.paper, weight: 0.15, glow: 20, tracking: 0.5 });
  drawLine(ctx, 'P  RESUME      R  RESTART', 640, 372, 17, { align: 'center', color: INK.dim, weight: 0.2, tracking: 0.4 });
}

/**
 * The end of a run: the final score in the largest type the game has, the wave it reached, the best
 * chain, and the mine that ended it — so every death has a stated reason.
 */
export function drawOverCard(ctx, world, time) {
  // Lighter than the title wash: the field where the run ended, the skiff that stopped and the ring
  // around the mine that did it are all part of what this screen has to say.
  scrim(ctx, 0.58);
  frame(ctx, 286, 92, 708, 536, INK.danger);

  drawLine(ctx, 'GAME OVER', 640, 128, 62, { align: 'center', color: INK.danger, weight: 0.14, glow: 26, tracking: 0.4 });
  drawLine(ctx, 'FINAL SCORE', 640, 216, 18, { align: 'center', color: INK.dim, weight: 0.2, tracking: 0.9 });
  drawLine(ctx, world.ledger.score.toLocaleString('en-US'), 640, 242, 74, { align: 'center', color: INK.paper, weight: 0.14, glow: 24, tracking: 0.24 });

  // A wash behind the numbers only: the field and the death ring stay visible around it.
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.62)';
  ctx.fillRect(300, 330, 680, 214);
  ctx.restore();

  const rows = [
    ['WAVE REACHED', String(world.ledger.wave).padStart(2, '0')],
    ['BEST CHAIN', `X${Math.min(9, 1 + Math.floor(world.ledger.bestChain / 2))}  /  ${world.ledger.bestChain} IN A ROW`],
    ['SPARKS BANKED', String(world.ledger.sparks)],
    ['NERVE GRABS', String(world.ledger.nerve)],
    ['RUN LENGTH', `${Math.floor(world.runTime)} SEC`],
    ['PERSONAL BEST', world.ledger.best.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], index) => {
    const y = 344 + index * 32;
    drawLine(ctx, label, 330, y, 15, { color: INK.dim, weight: 0.22, tracking: 0.45 });
    drawLine(ctx, value, 950, y, 17, { align: 'right', color: INK.paper, weight: 0.2, tracking: 0.3 });
  });

  // The ring and crosshair go on last: they are drawn over the field and the panel alike, so the cause
  // of the end is the one mark nothing else can cover.
  drawDeathMark(ctx, world, time);

  const killer = world.lastKiller;
  if (killer) {
    const ink = inkOf(killer.pole);
    drawLine(ctx, `CAUGHT BY A MINE  ·  ${ink.name} POLE  ·  WAVE ${String(world.ledger.wave).padStart(2, '0')} ${killer.formation}`, 640, 556, 14, {
      align: 'center',
      color: ink.ink,
      weight: 0.24,
      tracking: 0.35,
    });
  }

  const beat = 0.5 + 0.5 * Math.sin(time * 4.5);
  drawLine(ctx, 'PRESS R TO RUN IT AGAIN', 640, 590, 24, { align: 'center', color: INK.good, weight: 0.18, glow: 18 * beat, alpha: 0.55 + beat * 0.45 });
}

/** A thin strip of type used by the HUD for the run clock and the seed. */
export function drawCornerNote(ctx, text, x, y, align = 'left', color = INK.dim) {
  drawLine(ctx, text, x, y, 12, { align, color, weight: 0.24, tracking: 0.5 });
}

/** The cabinet's bezel: four corner brackets that say this is a screen, not a web page. */
export function drawBezel(ctx, world) {
  const ink = inkOf(world.skiff.pole);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = 3;
  const arm = 34;
  for (const [x, y, sx, sy] of [[16, 16, 1, 1], [1264, 16, -1, 1], [16, 704, 1, -1], [1264, 704, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
  }
  ctx.restore();
}
