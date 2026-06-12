// Core constants, ported from the GPL Digger Remastered def.h and drawing.c.

// Directions (values chosen to match the original: even, with handy arithmetic).
export const DIR_NONE = -1;
export const DIR_RIGHT = 0;
export const DIR_UP = 2;
export const DIR_LEFT = 4;
export const DIR_DOWN = 6;

// Playfield grid.
export const MWIDTH = 15;
export const MHEIGHT = 10;
export const MSIZE = MWIDTH * MHEIGHT;

// Screen.
export const SCREEN_W = 320;
export const SCREEN_H = 200;

// Cell geometry (drawing.c): a cell is 20x18 px; the field origin is (12,18).
// Pixel position of the top-left drawing anchor for grid cell (h,v):
//   xp = h*20 + 12 ; yp = v*18 + 18
export const CELL_W = 20;
export const CELL_H = 18;
export const FIELD_X0 = 12;
export const FIELD_Y0 = 18;

// Convert grid <-> pixel (anchor used throughout the original).
export const gridToX = (h: number) => h * CELL_W + FIELD_X0;
export const gridToY = (v: number) => v * CELL_H + FIELD_Y0;

// Field cell bit layout (drawing.c):
//   bits 0x1f  (5 bits) — horizontal tunnel sub-columns (4px each across 20px)
//   bits 0xfc0 (6 bits) — vertical tunnel sub-rows (3px each across 18px)
//   bit  0x2000        — "fully open / nothing to draw" marker
export const F_HORIZ = 0x1f;
export const F_VERT = 0xfc0;
export const F_DRAWN = 0x2000;

// bitmasks[i] clears one tunnel sub-bit (drawing.c).
export const bitmasks = [
  0xfffe, 0xfffd, 0xfffb, 0xfff7, 0xffef, 0xffdf, 0xffbf, 0xff7f, 0xfeff, 0xfdff, 0xfbff, 0xf7ff,
];
