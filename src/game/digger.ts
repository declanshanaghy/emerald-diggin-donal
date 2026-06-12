// Donal (the digger): movement, digging, emerald collection and animation.
// Ported from the GPL Digger Remastered digger.c (initdigger / updatedigger /
// drawdigger). Firing, death and bonus-eating are layered on in later chunks.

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

export interface Digger {
  x: number;
  y: number;
  h: number;
  v: number;
  rx: number;
  ry: number;
  dir: number; // facing direction
  mdir: number; // movement direction this frame
  digspr: number; // animation frame 0..2
  digspd: number; // animation direction +/-1
  notfiring: boolean;
  rechargetime: number;
  emn: number; // consecutive-emerald counter (for the 8-in-a-row bonus)
  emocttime: number; // frames left before the emerald streak resets
  alive: boolean;
}

export const donal: Digger = {
  x: 0,
  y: 0,
  h: 7,
  v: 9,
  rx: 0,
  ry: 0,
  dir: DIR_RIGHT,
  mdir: DIR_NONE,
  digspr: 0,
  digspd: 1,
  notfiring: true,
  rechargetime: 0,
  emn: 0,
  emocttime: 0,
  alive: true,
};

export function initDigger(): void {
  const d = donal;
  d.v = 9;
  d.h = 7;
  d.x = d.h * 20 + 12;
  d.y = d.v * 18 + 18;
  d.dir = DIR_RIGHT;
  d.mdir = DIR_NONE;
  d.rx = 0;
  d.ry = 0;
  d.digspr = 0;
  d.digspd = 1;
  d.notfiring = true;
  d.rechargetime = 0;
  d.emn = 0;
  d.emocttime = 0;
  d.alive = true;
}

/** One movement/dig/collect step for Donal (digger.c updatedigger). */
export function updateDigger(): void {
  const d = donal;
  readdir(0);
  const dir = getdir(0);
  let ddir: number;
  if (dir === DIR_RIGHT || dir === DIR_UP || dir === DIR_LEFT || dir === DIR_DOWN) ddir = dir;
  else ddir = DIR_NONE;

  // Turn vertically only when horizontally cell-aligned, and vice-versa.
  if (d.rx === 0 && (ddir === DIR_UP || ddir === DIR_DOWN)) d.dir = d.mdir = ddir;
  if (d.ry === 0 && (ddir === DIR_RIGHT || ddir === DIR_LEFT)) d.dir = d.mdir = ddir;
  if (dir === DIR_NONE) d.mdir = DIR_NONE;
  else d.mdir = d.dir;

  // Stop at the field edges.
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
    case DIR_RIGHT:
      drawRightBlob(d.x, d.y);
      d.x += 4;
      break;
    case DIR_UP:
      drawTopBlob(d.x, d.y);
      d.y -= 3;
      break;
    case DIR_LEFT:
      drawLeftBlob(d.x, d.y);
      d.x -= 4;
      break;
    case DIR_DOWN:
      drawBottomBlob(d.x, d.y);
      d.y += 3;
      break;
  }

  if (hitEmerald((d.x - 12) / 20 | 0, (d.y - 18) / 18 | 0, (d.x - 12) % 20, (d.y - 18) % 18, d.mdir)) {
    if (d.emocttime === 0) d.emn = 0;
    scoreEmerald();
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

  drawDigger();
}

/** Composite Donal onto the display buffer with leg/mouth animation. */
export function drawDigger(): void {
  const d = donal;
  d.digspr += d.digspd;
  if (d.digspr === 2 || d.digspr === 0) d.digspd = -d.digspd;
  if (d.digspr > 2) d.digspr = 2;
  if (d.digspr < 0) d.digspr = 0;
  const t = d.dir; // 0,2,4,6
  const f = d.notfiring && d.rechargetime === 0;
  const slot = (t + (f ? 0 : 1)) * 3 + d.digspr + 1;
  const s = sprBySlot(slot);
  if (s) blit(fb, s, d.x & ~3, d.y);
  incpenalty();
}
