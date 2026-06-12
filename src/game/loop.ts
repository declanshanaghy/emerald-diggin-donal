// Main game loop: fixed ~80ms timestep (the original's default speed), driven
// by requestAnimationFrame with an accumulator. Builds a level into the static
// background, then each tick updates entities and composites the frame.

import { bg, fb, clear, composeFrame, flush, fillRect } from '../video/screen';
import { outtext } from '../video/text';
import { levels } from '../assets/levels';
import {
  initFromLevel,
  drawBackg,
  drawField,
  drawEmeralds,
  countEm,
} from '../field';
import { initDigger, doDigger, donal, isGameOver } from './digger';
import { initMonsters, doMonsters, monleft } from './monster';
import { initBags, doBags } from './bags';
import { cur, levplan, levno, state } from './state';
import { getScore } from './scores';
import { music } from '../sound/sound';

const FRAME_MS = 80;

let levelEndTimer = 0;

/** Build the current level into the background buffer and place Donal. */
export function buildLevel(): void {
  const layout = levels[levplan() - 1];
  initFromLevel(layout);
  clear(bg, 0);
  drawBackg(levplan());
  drawField();
  drawEmeralds();
  initDigger();
  initBags();
  initMonsters();
  music(1); // start the background tune
  levelEndTimer = 0;
}

function drawHUD(): void {
  fillRect(fb, 0, 0, 320, 12, 0);
  const score = getScore().toString().padStart(6, '0');
  outtext(score, 0, 1, 3);
  outtext('LEVEL ' + levno(), 200, 1, 1);
}

/** One game tick. */
function tick(): void {
  composeFrame();
  doDigger();
  doMonsters();
  doBags();

  if (isGameOver()) {
    // Full attract/score flow lands in a later chunk; for now restart the game.
    startGame();
    return;
  }

  // Level complete when all emeralds are collected OR all monsters cleared.
  if ((countEm() === 0 || monleft() === 0) && donal.alive && levelEndTimer === 0) levelEndTimer = 1;
  if (levelEndTimer > 0) {
    levelEndTimer++;
    if (levelEndTimer > 25) {
      cur().level++;
      buildLevel();
    }
  }

  drawHUD();
  flush();
}

let acc = 0;
let last = 0;

function raf(now: number): void {
  if (last === 0) last = now;
  acc += now - last;
  last = now;
  // Clamp to avoid spiral-of-death after a long pause.
  if (acc > FRAME_MS * 4) acc = FRAME_MS * 4;
  while (acc >= FRAME_MS) {
    tick();
    acc -= FRAME_MS;
  }
  requestAnimationFrame(raf);
}

export function startGame(): void {
  state.players[0].level = 1;
  state.players[0].score = 0;
  buildLevel();
  requestAnimationFrame(raf);
}
