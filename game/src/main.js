// MAGNETRON, the entry point: it puts a canvas on the page, keeps a fixed-step simulation, hands each
// frame to the painters and routes the screens. With ?shot=name&seed=n it instead plays the real rules
// forward to that scene, paints it once and says so, which is how the entry's screenshots were taken.

import { SHOT, STAGE } from './config.js';
import { MODE, createWorld, startRun, stepWorld } from './world_sim.js';
import { attachInput } from './read_input.js';
import { shakeOffset } from './burst_effects.js';
import { drawArenaRing, drawBackplate, drawBodies, drawEffects, drawPoleTethers, drawSkiff, drawTint } from './paint_field.js';
import { drawBanner, drawLives, drawLegend, drawScoreBar, drawSideRails, drawStatusBand, drawWaveTag } from './paint_hud.js';
import { drawOverCard, drawPauseCard, drawTitleCard, drawBezel } from './paint_cards.js';
import { openAudio, setMuted, isMuted } from './sound_synthesizer.js';
import { stageScene, makePilot, pilotOrder } from './shot_scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Math.max(1, Math.round(Number(params.get('seed') || 7)) || 7);

const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
canvas.width = Math.round(STAGE.width * pixelRatio);
canvas.height = Math.round(STAGE.height * pixelRatio);

const world = createWorld(seed);
const input = attachInput(window);

// A read-only window on the run, for the browser play-test that proves the game is playable: it exposes
// the numbers, never the objects, and changes nothing about how the game plays.
window.__debug = {
  mode: () => world.mode,
  score: () => world.ledger.score,
  wave: () => world.ledger.wave,
  lives: () => world.skiff.lives,
  bodies: () => world.bodies.length,
  chain: () => world.ledger.chain,
};

/** One simulation tick, with the screen changes the player's buttons cause. */
const attract = makePilot(3);

function tick(dt, order) {
  // On the attract screen the game plays itself, so the title is always a live field, never a still.
  if (world.mode === MODE.TITLE) {
    if (order.start) {
      openAudio();
      startRun(world);
      return;
    }
    stepWorld(world, dt, pilotOrder(world, attract));
    return;
  }
  if (order.mute) setMuted(!isMuted());
  if (order.start && world.mode === MODE.TITLE) {
    openAudio();
    startRun(world);
    return;
  }
  if (order.restart && (world.mode === MODE.PLAY || world.mode === MODE.OVER)) {
    openAudio();
    startRun(world);
    return;
  }
  if (world.mode === MODE.OVER && order.start) {
    startRun(world);
    return;
  }
  if (order.pause && (world.mode === MODE.PLAY || world.mode === MODE.PAUSE)) {
    world.mode = world.mode === MODE.PLAY ? MODE.PAUSE : MODE.PLAY;
    return;
  }
  stepWorld(world, dt, order);
}

/** Paints a frame: the field, the readouts, and whichever card the screen is on. */
function paint(time) {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawBackplate(ctx, world, time);

  const shake = shotName ? { x: 0, y: 0 } : shakeOffset(world.effects);
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawArenaRing(ctx, world, time);
  drawPoleTethers(ctx, world);
  drawBodies(ctx, world);
  // Effects first, then the skiff on top of them: the craft must never be lost in its own sparks.
  drawEffects(ctx, world);
  if (world.mode !== MODE.OVER) drawSkiff(ctx, world);
  ctx.restore();

  drawTint(ctx, world);

  const chrome = world.mode !== MODE.TITLE;
  if (chrome) {
    drawScoreBar(ctx, world);
    drawWaveTag(ctx, world);
    drawLives(ctx, world);
    drawStatusBand(ctx, world);
    drawSideRails(ctx, world);
    if (world.mode !== MODE.OVER) drawLegend(ctx, world);
  }
  if (world.mode === MODE.PLAY || world.mode === MODE.PAUSE) drawBanner(ctx, world);
  if (world.mode === MODE.TITLE) drawTitleCard(ctx, world, time);
  if (world.mode === MODE.PAUSE) drawPauseCard(ctx, world);
  if (world.mode === MODE.OVER) drawOverCard(ctx, world, time);
  drawBezel(ctx, world);
}

if (shotName) {
  // A photographed frame: play the rules forward to the scene, then hold it. No audio, no loop.
  world.demo = false;
  if (shotName !== 'title') startRun(world);
  const note = stageScene(shotName, world);
  paint(world.time);
  requestAnimationFrame(() => {
    paint(world.time);
    window.__shotReady = true;
    window.__shotNote = `${shotName} seed ${seed} — ${note}`;
  });
} else {
  const STEP = SHOT.stepSeconds;
  let last = performance.now();
  let carry = 0;

  const frame = (now) => {
    const elapsed = Math.min(0.2, (now - last) / 1000);
    last = now;
    carry += elapsed;
    let steps = 0;
    while (carry >= STEP && steps < 5) {
      tick(STEP, input.take());
      carry -= STEP;
      steps += 1;
    }
    if (steps === 5) carry = 0;
    paint(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
