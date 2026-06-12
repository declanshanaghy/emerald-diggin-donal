// Scoring. Point values match the original Digger. The high-score table and
// extra-life thresholds are completed in a later chunk; this provides the
// scoring primitives the gameplay needs.

import { cur } from './state';
import { donal } from './digger';
import { sound1up } from '../sound/sound';

// Point values (original Digger).
export const PTS_EMERALD = 25;
export const PTS_OCTAVE = 250; // 8 emeralds in a row
export const PTS_GOLD = 500;
export const PTS_KILL = 250; // shoot or crush a monster
export const PTS_BONUS = 1000; // entering bonus mode

const BONUS_SCORE = 20000; // extra life every 20,000 points
let nextbs = BONUS_SCORE;

export function resetExtraLife(): void {
  nextbs = BONUS_SCORE;
}

export function addScore(n: number): void {
  const p = cur();
  p.score += n;
  if (p.score > 999999) p.score = 0;
  // Extra life at each 20,000-point threshold (capped at 5 lives).
  if (p.score >= nextbs && p.score < 1000000) {
    if (donal.lives < 5) {
      donal.lives++;
      sound1up();
    }
    nextbs += BONUS_SCORE;
  }
}

export function getScore(): number {
  return cur().score;
}

export function scoreEmerald(): void {
  addScore(PTS_EMERALD);
}
export function scoreOctave(): void {
  addScore(PTS_OCTAVE);
}
export function scoreGold(): void {
  addScore(PTS_GOLD);
}
export function scoreKill(): void {
  addScore(PTS_KILL);
}
export function scoreBonus(): void {
  addScore(PTS_BONUS);
}
/** Eating a monster in bonus mode: 200, 400, 800, ... (msc doubles). */
export function scoreEatm(msc: number): void {
  addScore(200 * msc);
}
