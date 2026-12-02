// Score, and the two things that make a score worth chasing: a chain that pays for keeping the pole
// set, and a nerve bonus that pays for taking a spark while a mine is close enough to kill you.

import { CHAIN } from './config.js';

/** A run's books, empty. */
export function createLedger() {
  return {
    score: 0,
    chain: 0,
    chainTimer: 0,
    bestChain: 0,
    sparks: 0,
    hits: 0,
    nerve: 0,
    nerveRadius: 96,
    wave: 1,
    waveClean: true,
    best: 0,
  };
}

/** What the chain is worth right now: 1, then a step every two sparks, capped. */
export function multiplierOf(ledger) {
  return Math.min(CHAIN.maxMultiplier, 1 + Math.floor(ledger.chain / 2));
}

/**
 * Bank one spark, or one golem core (`bonus`, on top of the spark's own pay). `nearestMine` is the
 * distance to the closest live mine, so a grab made with a mine at the skiff's shoulder pays the nerve
 * bonus as well as the spark.
 */
export function bankSpark(ledger, nearestMine, bonus = 0) {
  ledger.chain += 1;
  ledger.chainTimer = CHAIN.windowSeconds;
  ledger.bestChain = Math.max(ledger.bestChain, ledger.chain);
  ledger.sparks += 1;
  const multiplier = multiplierOf(ledger);
  let points = CHAIN.pointsPerSpark * multiplier + bonus * multiplier;
  const labels = [`+${points}`];
  if (nearestMine <= ledger.nerveRadius) {
    const extra = 240 * multiplier;
    points += extra;
    ledger.nerve += 1;
    labels.push(`NERVE +${extra}`);
  }
  ledger.score += points;
  return { points, multiplier, labels, bonus: bonus > 0 };
}

/** Lets the chain lapse: returns true on the frame it broke, so the game can say so. */
export function updateChain(ledger, dt) {
  if (ledger.chain === 0) return false;
  ledger.chainTimer -= dt;
  if (ledger.chainTimer > 0) return false;
  ledger.chain = 0;
  ledger.chainTimer = 0;
  return true;
}

/** Wipes the chain without paying anything: a hit, or a purge. */
export function breakChain(ledger) {
  const was = ledger.chain;
  ledger.chain = 0;
  ledger.chainTimer = 0;
  return was;
}

/** Pays a completed wave: the wave's own worth, doubled if the skiff was never touched. */
export function awardWaveClear(ledger, wave) {
  const base = CHAIN.waveBonusBase + wave * 150;
  const perfect = ledger.waveClean;
  const points = base + (perfect ? CHAIN.perfectBonus : 0);
  ledger.score += points;
  return { points, perfect, base };
}

/** Starts the next wave's books. */
export function beginWave(ledger, wave) {
  ledger.wave = wave;
  ledger.waveClean = true;
}

/** Marks the run's damage, and whether the wave is still clean. */
export function markDamage(ledger) {
  ledger.hits += 1;
  ledger.waveClean = false;
}

/** Sets the best score a finished run has to beat. */
export function recordBest(ledger) {
  ledger.best = Math.max(ledger.best, ledger.score);
  return ledger.best;
}
