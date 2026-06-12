// Decode the generated base64 asset data into typed arrays usable by the renderer.

import { sprites as rawSprites, spriteIndex, spriteSlots } from './sprites';
import { font as rawFont } from './font';

export const TRANSPARENT = 255;

export interface Sprite {
  name: string;
  w: number;
  h: number;
  pix: Uint8Array; // w*h bytes; CGA colour index 0-3, or TRANSPARENT (255)
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const SPRITES: Sprite[] = rawSprites.map((s) => ({
  name: s.name,
  w: s.w,
  h: s.h,
  pix: b64ToBytes(s.data),
}));

export const SPR = spriteIndex;

/** Look up a sprite by its reference name (e.g. "rdigger1", "emerald", "nobbin1"). */
export function spr(name: string): Sprite {
  const i = SPR[name];
  if (i === undefined) throw new Error(`unknown sprite: ${name}`);
  return SPRITES[i];
}

/** Look up a sprite by its game-logic cgatable slot number. Null slots (blank)
 *  return undefined (draw nothing). */
export function sprBySlot(slot: number): Sprite | undefined {
  const name = spriteSlots[slot];
  return name ? SPRITES[SPR[name]] : undefined;
}

// ---- Font ----------------------------------------------------------------

export interface Glyph {
  pix: Uint8Array; // 12*12 bytes, 0 or 1
}

export const FONT_W = rawFont.w;
export const FONT_H = rawFont.h;

const glyphBytes = rawFont.glyphs.map(b64ToBytes);

// Map a character to its glyph (case-insensitive, like the original ascii2cga).
const charToGlyph = new Map<string, Uint8Array>();
for (let i = 0; i < rawFont.clist.length; i++) {
  charToGlyph.set(rawFont.clist[i], glyphBytes[i]);
}

export function glyphFor(ch: string): Uint8Array | undefined {
  return charToGlyph.get(ch.toUpperCase());
}
