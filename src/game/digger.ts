// Donal (the digger): movement, digging, emerald collection, animation, and the
// death / lives / RIP sequence. Ported from the GPL Digger Remastered digger.c
// (initdigger / updatedigger / drawdigger / diggerdie / killdigger). Firing and
// bonus-mode entry are layered on in later chunks.

import { DIR_NONE, DIR_RIGHT, DIR_UP, DIR_LEFT, DIR_DOWN } from '../def';
import { readdir, getdir } from '../input';
import {
  eatField,
  hitEmerald,
  drawRightBlob,
  drawLeftBlob,
  drawTopBlob,
  drawBottomBlob,
} from '../field';
import { sprBySlot } from '../assets/decode';
import { blit, fb } from '../video/screen';
import { incpenalty } from './state';
import { scoreEmerald, scoreOctave } from './scores';
import { register, EType, Entity } from './entities';
import { soundEm, soundEmerald, soundDie, music, musicOff } from '../sound/sound';

export interface Digger {
  x: number;
  y: number;
  h: number;
  v: number;
  rx: number;
  ry: number;
  dir: number;
  mdir: number;
  digspr: number;
  digspd: number;
  notfiring: boolean;
  rechargetime: number;
  emn: number;
  emocttime: number;
  alive: boolean;
  dead: boolean;
  invin: boolean;
  ivt: number;
  lives: number;
  msc: number; // bonus-mode eat-monster multiplier
  bagtime: number;
  deathstage: number;
  deathani: number;
  deathtime: number;
  deathbag: number;
}

export const donal: Digger = newDigger();
function newDigger(): Digger {
  return {
    x: 0, y: 0, h: 7, v: 9, rx: 0, ry: 0,
    dir: DIR_RIGHT, mdir: DIR_NONE,
    digspr: 0, digspd: 1,
    notfiring: true, rechargetime: 0,
    emn: 0, emocttime: 0,
    alive: true, dead: false, invin: false, ivt: 0,
    lives: 3, msc: 1, bagtime: 0,
    deathstage: 1, deathani: 0, deathtime: 0, deathbag: 0,
  };
}

// Collision entity for Donal (16px wide = 4 units, 15px tall, no border inset).
export const donalEnt: Entity = register({
  type: EType.Digger, x: 0, y: 0, w: 4, h: 15, bwid: 0, bhei: 0, enabled: true,
});

const deatharc = [3, 5, 6, 6, 5, 3, 0];

let gameOver = false;
export function isGameOver(): boolean {
  return gameOver;
}
export function setDead(v: boolean): void {
  gameOver = v;
}

// Exports used by the monster AI.
export function diggerX(): number {
  return donal.x;
}
export function diggerY(): number {
  return donal.y;
}
export function digAlive(): boolean {
  return donal.alive;
}
export function isAlive(): boolean {
  return donal.alive;
}

/** Reset Donal to the level start (keeps lives/score). */
export function initDigger(keepLives = true): void {
  const lives = keepLives ? donal.lives : 3;
  Object.assign(donal, newDigger(), { lives });
  donal.x = donal.h * 20 + 12;
  donal.y = donal.v * 18 + 18;
  syncEnt();
  donal.alive = true;
  gameOver = false;
}

function syncEnt(): void {
  donalEnt.x = donal.x & ~3;
  donalEnt.y = donal.y;
  donalEnt.enabled = donal.alive;
}

/** Top-level per-frame dispatch for Donal (digger.c dodigger inner body). */
export function doDigger(): void {
  if (donal.alive) {
    if (donal.bagtime !== 0) {
      drawDiggerFrame(donal.mdir === DIR_NONE ? donal.dir : donal.mdir, donal.x, donal.y);
      incpenalty();
      donal.bagtime--;
    } else {
      updateDigger();
    }
  } else {
    diggerDie();
  }
}

/** One movement/dig/collect step (digger.c updatedigger). */
export function updateDigger(): void {
  const d = donal;
  readdir(0);
  const dir = getdir(0);
  let ddir: number;
  if (dir === DIR_RIGHT || dir === DIR_UP || dir === DIR_LEFT || dir === DIR_DOWN) ddir = dir;
  else ddir = DIR_NONE;

  if (d.rx === 0 && (ddir === DIR_UP || ddir === DIR_DOWN)) d.dir = d.mdir = ddir;
  if (d.ry === 0 && (ddir === DIR_RIGHT || ddir === DIR_LEFT)) d.dir = d.mdir = ddir;
  if (dir === DIR_NONE) d.mdir = DIR_NONE;
  else d.mdir = d.dir;

  if (
    (d.x === 292 && d.mdir === DIR_RIGHT) ||
    (d.x === 12 && d.mdir === DIR_LEFT) ||
    (d.y === 180 && d.mdir === DIR_DOWN) ||
    (d.y === 18 && d.mdir === DIR_UP)
  )
    d.mdir = DIR_NONE;

  const ox = d.x;
  const oy = d.y;
  if (d.mdir !== DIR_NONE) eatField(ox, oy, d.mdir);
  switch (d.mdir) {
    case DIR_RIGHT: drawRightBlob(d.x, d.y); d.x += 4; break;
    case DIR_UP: drawTopBlob(d.x, d.y); d.y -= 3; break;
    case DIR_LEFT: drawLeftBlob(d.x, d.y); d.x -= 4; break;
    case DIR_DOWN: drawBottomBlob(d.x, d.y); d.y += 3; break;
  }

  if (hitEmerald(((d.x - 12) / 20) | 0, ((d.y - 18) / 18) | 0, (d.x - 12) % 20, (d.y - 18) % 18, d.mdir)) {
    if (d.emocttime === 0) d.emn = 0;
    scoreEmerald();
    soundEm();
    soundEmerald(d.emn);
    d.emn++;
    if (d.emn === 8) {
      d.emn = 0;
      scoreOctave();
    }
    d.emocttime = 9;
  }
  if (d.emocttime > 0) d.emocttime--;

  d.h = ((d.x - 12) / 20) | 0;
  d.rx = (d.x - 12) % 20;
  d.v = ((d.y - 18) / 18) | 0;
  d.ry = (d.y - 18) % 18;

  drawDiggerFrame(d.dir, d.x, d.y);
  syncEnt();
}

/** Mark Donal as dying (monster.c/digger.c killdigger). stage 3 = monster kill. */
export function killDigger(stage: number, bag: number): void {
  const d = donal;
  if (d.invin) return;
  if (d.deathstage < 2 || d.deathstage > 4) {
    d.alive = false;
    d.deathstage = stage;
    d.deathbag = bag;
    syncEnt();
  }
}

/** The death state machine: RIP bounce -> dissolve -> respawn / game over. */
function diggerDie(): void {
  const d = donal;
  switch (d.deathstage) {
    case 1: // crushed by a bag (full bag handling arrives with the bags chunk)
      d.deathstage = 5;
      d.deathani = 0;
      break;
    case 3:
      d.deathstage = 5;
      d.deathani = 0;
      d.deathtime = 0;
      break;
    case 5:
      if (d.deathani >= 0 && d.deathani <= 6) {
        drawDiggerFrame(15, d.x, d.y - deatharc[d.deathani], false);
        incpenalty();
        d.deathani++;
        if (d.deathani === 1) soundDie();
        if (d.deathani === 7) {
          d.deathtime = 5;
          d.deathani = 0;
          d.deathstage = 2;
        }
      }
      break;
    case 2:
      if (d.deathtime !== 0) {
        d.deathtime--;
        break;
      }
      if (d.deathani === 0) music(2);
      drawDiggerFrame(14 - d.deathani, d.x, d.y, false);
      incpenalty();
      if (d.deathani < 4) {
        d.deathani++;
        d.deathtime = 2;
      } else {
        d.deathstage = 4;
        d.deathtime = 60;
      }
      break;
    case 4:
      if (d.deathtime !== 0) {
        d.deathtime--;
      } else {
        d.dead = true;
        if (d.lives <= 1) {
          d.lives = 0;
          gameOver = true;
          musicOff();
        } else {
          d.lives--;
          respawn();
          music(1);
        }
      }
      break;
  }
}

function respawn(): void {
  const d = donal;
  d.v = 9;
  d.h = 7;
  d.x = d.h * 20 + 12;
  d.y = d.v * 18 + 18;
  d.dir = DIR_RIGHT;
  d.mdir = DIR_NONE;
  d.rx = 0;
  d.ry = 0;
  d.alive = true;
  d.dead = false;
  d.invin = true;
  d.ivt = 50;
  d.deathstage = 1;
  d.notfiring = true;
  d.emocttime = 0;
  d.rechargetime = 0;
  d.emn = 0;
  d.msc = 1;
  syncEnt();
}

/**
 * Draw a Donal animation frame. t in {0,2,4,6} = walking (with leg/mouth anim);
 * t in 10..15 = death frames (diggerd / grave1..grave5). f = mouth-open.
 * Composited to the display buffer; also handles the post-respawn flashing.
 */
export function drawDiggerFrame(t: number, x: number, y: number, f = true): void {
  const d = donal;
  d.digspr += d.digspd;
  if (d.digspr === 2 || d.digspr === 0) d.digspd = -d.digspd;
  if (d.digspr > 2) d.digspr = 2;
  if (d.digspr < 0) d.digspr = 0;

  let slot: number;
  if (t >= 0 && t <= 6 && !(t & 1)) {
    const ff = f && d.notfiring && d.rechargetime === 0;
    slot = (t + (ff ? 0 : 1)) * 3 + d.digspr + 1;
  } else if (t >= 10 && t <= 15) {
    slot = 40 - t; // diggerd (t=15) / grave1..grave5 (t=14..10)
  } else {
    return;
  }

  // Post-respawn invincibility flashes Donal on and off.
  let visible = true;
  if (d.invin) {
    d.ivt--;
    if (d.ivt === 0) d.invin = false;
    else if (d.ivt % 10 < 5) visible = false;
  }
  if (visible) {
    const s = sprBySlot(slot);
    if (s) blit(fb, s, x & ~3, y);
  }
  incpenalty();
}
