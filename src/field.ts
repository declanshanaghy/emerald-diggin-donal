// Playfield model and rendering, ported from the GPL Digger Remastered
// drawing.c (makefield/drawfield/eatfield) and digger.c (emerald field).
//
// The field is a 15x10 grid of per-cell bitfields. A cell holds:
//   bits 0x1f  — 5 horizontal tunnel sub-columns (4px each); bit set = earth
//   bits 0xfc0 — 6 vertical tunnel sub-rows (3px each); bit set = earth
//   bit  0x2000 — set = solid earth (nothing dug); cleared = has a tunnel
// Digging clears sub-bits (eatField); rendering carves black "blob" shapes for
// any cell that has been dug. The renderer is stateless (full redraw per frame).

import {
  MWIDTH,
  MHEIGHT,
  MSIZE,
  DIR_RIGHT,
  DIR_UP,
  DIR_LEFT,
  DIR_DOWN,
  bitmasks,
} from './def';
import { spr } from './assets/decode';
import { blit, fillRect } from './video/screen';

export const field = new Int32Array(MSIZE);
// Emerald presence per cell (single player). 1 = emerald present.
export const emfield = new Uint8Array(MSIZE);
// Gold-bag starting cells (filled by makeBagsField; bag entities live in bags.ts).
export const bagStart: Array<{ x: number; y: number }> = [];

let levelLayout: string[] = [];

/** getlevch with the original's 2-player tweak omitted (single-player port). */
export function getlevch(x: number, y: number): string {
  return levelLayout[y][x];
}

/** Build the field, emeralds and bag list from a level layout (10 rows x 15). */
export function initFromLevel(layout: string[]): void {
  levelLayout = layout;
  bagStart.length = 0;
  for (let x = 0; x < MWIDTH; x++) {
    for (let y = 0; y < MHEIGHT; y++) {
      const i = y * MWIDTH + x;
      const c = layout[y][x];
      field[i] = -1;
      if (c === 'S' || c === 'V') field[i] &= 0xd03f; // open vertical channel
      if (c === 'S' || c === 'H') field[i] &= 0xdfe0; // open horizontal channel
      emfield[i] = c === 'C' ? 1 : 0;
      if (c === 'B') bagStart.push({ x, y });
    }
  }
}

/** Carve a 4px (horizontal) / 3px (vertical) step of tunnel as Donal digs. */
export function eatField(x: number, y: number, dir: number): void {
  let h = Math.floor((x - 12) / 20);
  let xr = Math.floor(((x - 12) % 20) / 4);
  let v = Math.floor((y - 18) / 18);
  let yr = Math.floor(((y - 18) % 18) / 3);
  switch (dir) {
    case DIR_RIGHT:
      h++;
      field[v * MWIDTH + h] &= bitmasks[xr];
      if (field[v * MWIDTH + h] & 0x1f) break;
      field[v * MWIDTH + h] &= 0xdfff;
      break;
    case DIR_UP:
      yr--;
      if (yr < 0) {
        yr += 6;
        v--;
      }
      field[v * MWIDTH + h] &= bitmasks[6 + yr];
      if (field[v * MWIDTH + h] & 0xfc0) break;
      field[v * MWIDTH + h] &= 0xdfff;
      break;
    case DIR_LEFT:
      xr--;
      if (xr < 0) {
        xr += 5;
        h--;
      }
      field[v * MWIDTH + h] &= bitmasks[xr];
      if (field[v * MWIDTH + h] & 0x1f) break;
      field[v * MWIDTH + h] &= 0xdfff;
      break;
    case DIR_DOWN:
      v++;
      field[v * MWIDTH + h] &= bitmasks[6 + yr];
      if (field[v * MWIDTH + h] & 0xfc0) break;
      field[v * MWIDTH + h] &= 0xdfff;
      break;
  }
}

export function countEm(): number {
  let n = 0;
  for (let i = 0; i < MSIZE; i++) if (emfield[i]) n++;
  return n;
}

// ---- Rendering -----------------------------------------------------------

// Blob carve helpers (drawing.c). Sprite x is byte (4px) aligned in the
// original; we match with (x & ~3). Blob pixels are colour 0 (black), so
// blitting them carves rounded tunnel edges out of the earth.
const align = (x: number) => x & ~3;
function drawRightBlob(x: number, y: number) {
  blit(spr('rightblob'), align(x + 16), y - 1);
}
function drawLeftBlob(x: number, y: number) {
  blit(spr('leftblob'), align(x - 8), y - 1);
}
function drawTopBlob(x: number, y: number) {
  blit(spr('topblob'), align(x - 4), y - 6);
}
function drawBottomBlob(x: number, y: number) {
  blit(spr('bottomblob'), align(x - 4), y + 15);
}

/** Fill the whole screen with the level's earth texture (back1..back8). */
export function drawBackg(level: number): void {
  const tile = spr(`back${level}`);
  for (let y = 14; y < 200; y += 4) {
    for (let x = 0; x < 320; x += 20) blit(tile, x, y);
  }
}

/** Carve all dug tunnels for the current field state. Stateless. */
export function drawField(): void {
  for (let x = 0; x < MWIDTH; x++) {
    for (let y = 0; y < MHEIGHT; y++) {
      const i = y * MWIDTH + x;
      if (field[i] & 0x2000) continue; // solid earth, nothing dug
      const xp = x * 20 + 12;
      const yp = y * 18 + 18;
      if ((field[i] & 0xfc0) !== 0xfc0) {
        // vertical channel open
        drawBottomBlob(xp, yp - 15);
        drawBottomBlob(xp, yp - 12);
        drawBottomBlob(xp, yp - 9);
        drawBottomBlob(xp, yp - 6);
        drawBottomBlob(xp, yp - 3);
        drawTopBlob(xp, yp + 3);
      }
      if ((field[i] & 0x1f) !== 0x1f) {
        // horizontal channel open
        drawRightBlob(xp - 16, yp);
        drawRightBlob(xp - 12, yp);
        drawRightBlob(xp - 8, yp);
        drawRightBlob(xp - 4, yp);
        drawLeftBlob(xp + 4, yp);
      }
      if (x < 14 && (field[i + 1] & 0xfdf) !== 0xfdf) drawRightBlob(xp, yp);
      if (y < 9 && (field[i + MWIDTH] & 0xfdf) !== 0xfdf) drawBottomBlob(xp, yp);
    }
  }
}

/** Draw all remaining emeralds (digger.c drawemeralds; at x*20+12, y*18+21). */
export function drawEmeralds(): void {
  const e = spr('emerald');
  for (let x = 0; x < MWIDTH; x++) {
    for (let y = 0; y < MHEIGHT; y++) {
      if (emfield[y * MWIDTH + x]) blit(e, x * 20 + 12, y * 18 + 21);
    }
  }
}

/** Clear the HUD strip at the top of the screen (above the field). */
export function clearTop(): void {
  fillRect(0, 0, 320, 14, 0);
}
