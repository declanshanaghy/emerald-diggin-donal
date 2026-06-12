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
import { blit, fillRect, setPix, bg, Buffer } from './video/screen';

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

// Emerald collection thresholds per direction (digger.c embox). As Donal digs
// into a cell, the emerald is (re)drawn at embox[dir] and collected at
// embox[dir+1].
const embox = [8, 12, 12, 9, 16, 12, 6, 9];

/** Returns true if Donal just collected the emerald in the cell he's entering. */
export function hitEmerald(x: number, y: number, rx: number, ry: number, dir: number): boolean {
  let hit = false;
  if (dir !== DIR_RIGHT && dir !== DIR_UP && dir !== DIR_LEFT && dir !== DIR_DOWN) return hit;
  if (dir === DIR_RIGHT && rx !== 0) x++;
  if (dir === DIR_DOWN && ry !== 0) y++;
  const r = dir === DIR_RIGHT || dir === DIR_LEFT ? rx : ry;
  const i = y * MWIDTH + x;
  if (emfield[i]) {
    if (r === embox[dir]) drawEmeraldAt(x, y);
    if (r === embox[dir + 1]) {
      eraseEmeraldAt(x, y);
      hit = true;
      emfield[i] = 0;
    }
  }
  return hit;
}

export function countEm(): number {
  let n = 0;
  for (let i = 0; i < MSIZE; i++) if (emfield[i]) n++;
  return n;
}

export function getField(h: number, v: number): number {
  return field[v * MWIDTH + h];
}

// ---- Rendering -----------------------------------------------------------

// Blob carve helpers (drawing.c). Sprite x is byte (4px) aligned in the
// original; we match with (x & ~3). Blob pixels are colour 0 (black), so
// blitting them carves rounded tunnel edges out of the earth. These carve into
// the persistent background buffer by default (the dug tunnel stays dug).
const align = (x: number) => x & ~3;
export function drawRightBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('rightblob'), align(x + 16), y - 1);
}
export function drawLeftBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('leftblob'), align(x - 8), y - 1);
}
export function drawTopBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('topblob'), align(x - 4), y - 6);
}
export function drawBottomBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('bottomblob'), align(x - 4), y + 15);
}
export function drawSquareBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('squareblob'), align(x - 4), y + 17);
}
export function drawFurryBlob(x: number, y: number, buf: Buffer = bg) {
  blit(buf, spr('furryblob'), align(x - 4), y + 15);
}

/** Remove the emerald in the cell below (h, v+1) when a falling bag passes
 *  through it (digger.c killemerald). */
export function killEmeraldAt(h: number, v: number): void {
  const i = (v + 1) * MWIDTH + h;
  if (v + 1 < MHEIGHT && emfield[i]) {
    emfield[i] = 0;
    eraseEmeraldAt(h, v + 1);
  }
}

/** Fill the whole screen with the level's earth texture (back1..back8). */
export function drawBackg(level: number, buf: Buffer = bg): void {
  const tile = spr(`back${level}`);
  for (let y = 14; y < 200; y += 4) {
    for (let x = 0; x < 320; x += 20) blit(buf, tile, x, y);
  }
}

/** Carve all dug tunnels for the current field state. Stateless. */
export function drawField(buf: Buffer = bg): void {
  for (let x = 0; x < MWIDTH; x++) {
    for (let y = 0; y < MHEIGHT; y++) {
      const i = y * MWIDTH + x;
      if (field[i] & 0x2000) continue; // solid earth, nothing dug
      const xp = x * 20 + 12;
      const yp = y * 18 + 18;
      if ((field[i] & 0xfc0) !== 0xfc0) {
        // vertical channel open
        drawBottomBlob(xp, yp - 15, buf);
        drawBottomBlob(xp, yp - 12, buf);
        drawBottomBlob(xp, yp - 9, buf);
        drawBottomBlob(xp, yp - 6, buf);
        drawBottomBlob(xp, yp - 3, buf);
        drawTopBlob(xp, yp + 3, buf);
      }
      if ((field[i] & 0x1f) !== 0x1f) {
        // horizontal channel open
        drawRightBlob(xp - 16, yp, buf);
        drawRightBlob(xp - 12, yp, buf);
        drawRightBlob(xp - 8, yp, buf);
        drawRightBlob(xp - 4, yp, buf);
        drawLeftBlob(xp + 4, yp, buf);
      }
      if (x < 14 && (field[i + 1] & 0xfdf) !== 0xfdf) drawRightBlob(xp, yp, buf);
      if (y < 9 && (field[i + MWIDTH] & 0xfdf) !== 0xfdf) drawBottomBlob(xp, yp, buf);
    }
  }
}

/** Draw all remaining emeralds (digger.c drawemeralds; at x*20+12, y*18+21). */
export function drawEmeralds(buf: Buffer = bg): void {
  const e = spr('emerald');
  for (let x = 0; x < MWIDTH; x++) {
    for (let y = 0; y < MHEIGHT; y++) {
      if (emfield[y * MWIDTH + x]) blit(buf, e, x * 20 + 12, y * 18 + 21);
    }
  }
}

/** Draw / erase a single emerald at grid (gx,gy). Erasing carves an
 *  emerald-shaped black hole (the original's eraseemerald = slot 109). */
export function drawEmeraldAt(gx: number, gy: number, buf: Buffer = bg): void {
  blit(buf, spr('emerald'), gx * 20 + 12, gy * 18 + 21);
}
export function eraseEmeraldAt(gx: number, gy: number, buf: Buffer = bg): void {
  // The "erase" sprite is the emerald mask filled with colour 0 — i.e. carve a
  // black emerald-shaped hole. We approximate with the emerald shape in colour 0.
  const e = spr('emerald');
  const px = gx * 20 + 12;
  const py = gy * 18 + 21;
  for (let row = 0; row < e.h; row++) {
    for (let col = 0; col < e.w; col++) {
      if (e.pix[row * e.w + col] !== 255) setPix(buf, px + col, py + row, 0);
    }
  }
}

/** Clear the HUD strip at the top of the screen (above the field). */
export function clearTop(buf: Buffer = bg): void {
  fillRect(buf, 0, 0, 320, 14, 0);
}
