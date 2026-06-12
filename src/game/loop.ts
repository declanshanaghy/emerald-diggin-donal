// Main game loop and flow: TITLE -> PLAY -> GAME OVER -> (initials ENTRY) ->
// TITLE. Fixed ~80ms timestep (the original's default speed) driven by
// requestAnimationFrame with an accumulator.

import { bg, fb, clear, composeFrame, flush, fillRect, blit } from '../video/screen';
import { outtext } from '../video/text';
import { spr } from '../assets/decode';
import { levels } from '../assets/levels';
import { initFromLevel, drawBackg, drawField, drawEmeralds, countEm } from '../field';
import { initDigger, doDigger, donal, isGameOver } from './digger';
import { initMonsters, doMonsters, monleft } from './monster';
import { initBags, doBags } from './bags';
import { doBonus } from './bonus';
import { cur, levplan, levno, state } from './state';
import { getScore, resetExtraLife } from './scores';
import { music, musicOff } from '../sound/sound';
import { drawTitle, resetTitle } from './title';
import { loadScores, qualifies, insertScore } from './highscores';
import { consumeAnyKey, consumeTyped } from '../input';

const FRAME_MS = 80;

type Mode = 'title' | 'play' | 'gameover' | 'entry';
let mode: Mode = 'title';

export function getMode(): string {
  return mode;
}
let levelEndTimer = 0;
let gameoverTimer = 0;
let initials = '';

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
  music(1);
  levelEndTimer = 0;
}

function startPlay(): void {
  state.players[0].level = 1;
  state.players[0].score = 0;
  donal.lives = 3;
  resetExtraLife();
  buildLevel();
  mode = 'play';
}

function drawHUD(): void {
  fillRect(fb, 0, 0, 320, 12, 0);
  outtext(getScore().toString().padStart(6, '0'), 0, 1, 3);
  outtext('L' + levno(), 150, 1, 1);
  // Lives: a small digger icon per remaining life (beyond the current one).
  const icon = spr('leftlife');
  for (let i = 0; i < Math.min(donal.lives - 1, 6); i++) blit(fb, icon, 232 + i * 14, 1);
}

function playTick(): void {
  composeFrame();
  doDigger();
  doMonsters();
  doBags();
  doBonus();

  if (isGameOver()) {
    musicOff();
    mode = 'gameover';
    gameoverTimer = 0;
    return;
  }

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

function gameoverTick(): void {
  // Keep the last frame visible with a GAME OVER banner.
  composeFrame();
  fillRect(fb, 0, 0, 320, 12, 0);
  outtext('GAME OVER', 104, 1, 3);
  flush();
  gameoverTimer++;
  if (gameoverTimer > 30) {
    if (qualifies(getScore())) {
      initials = '';
      mode = 'entry';
    } else {
      mode = 'title';
      resetTitle();
    }
  }
}

function entryTick(): void {
  let ch = consumeTyped();
  while (ch !== null) {
    if (ch === '\b') initials = initials.slice(0, -1);
    else if (ch === '\n') {
      /* commit below when length 3 */
    } else if (initials.length < 3 && /[A-Z0-9. ]/.test(ch)) initials += ch;
    if (initials.length === 3) {
      insertScore(initials, getScore());
      mode = 'title';
      resetTitle();
      return;
    }
    ch = consumeTyped();
  }
  clear(fb, 0);
  outtext('NEW HIGH SCORE', 88, 40, 2);
  outtext(getScore().toString().padStart(6, '0'), 124, 60, 3);
  outtext('ENTER YOUR INITIALS', 64, 100, 3);
  const shown = (initials + '___').slice(0, 3).split('').join(' ');
  outtext(shown, 128, 130, 1);
  flush();
}

function tick(): void {
  switch (mode) {
    case 'title':
      drawTitle();
      flush();
      if (consumeAnyKey()) startPlay();
      break;
    case 'play':
      playTick();
      break;
    case 'gameover':
      gameoverTick();
      break;
    case 'entry':
      entryTick();
      break;
  }
}

// Time-based pump: advances the fixed-timestep simulation by however much real
// time has elapsed. Driven by both requestAnimationFrame (smooth when the tab
// is visible) and a setInterval fallback (so a backgrounded tab keeps running).
// Because it keys off the real-time delta, calling it from either source never
// double-steps.
let lastT = 0;
let acc = 0;
let started = false;

function pump(): void {
  const now = performance.now();
  if (lastT === 0) lastT = now;
  let dt = now - lastT;
  lastT = now;
  if (dt > FRAME_MS * 8) dt = FRAME_MS * 8;
  acc += dt;
  let steps = 0;
  while (acc >= FRAME_MS && steps < 8) {
    tick();
    acc -= FRAME_MS;
    steps++;
  }
}

function rafLoop(): void {
  pump();
  requestAnimationFrame(rafLoop);
}

export function startGame(): void {
  loadScores();
  resetTitle();
  mode = 'title';
  if (started) return;
  started = true;
  requestAnimationFrame(rafLoop);
  window.setInterval(pump, FRAME_MS);
}
