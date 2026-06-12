// CGA video layer: a 320x200 indexed framebuffer rendered to a canvas with
// integer scaling. Uses CGA palette 0 (green / red / brown-yellow), matching
// the original's gpal(0). Intensity toggles the palette brightness (the
// original flashes it during bonus mode via ginten()).

import { SCREEN_W, SCREEN_H } from '../def';
import { Sprite, TRANSPARENT } from '../assets/decode';

// CGA palette 0. Index 0 is the background (black). Low and high intensity.
const PALETTE_LOW = [0x000000, 0x00aa00, 0xaa0000, 0xaa5500];
const PALETTE_HIGH = [0x000000, 0x55ff55, 0xff5555, 0xffff55];

let intensity = 0; // 0 = low (normal play), 1 = high (bonus flash / brighten)

// Pre-expanded RGBA palettes (one Uint32 per colour, little-endian ABGR).
function toRGBA(rgb: number[]): Uint32Array {
  const out = new Uint32Array(rgb.length);
  for (let i = 0; i < rgb.length; i++) {
    const r = (rgb[i] >> 16) & 0xff;
    const g = (rgb[i] >> 8) & 0xff;
    const b = rgb[i] & 0xff;
    out[i] = (0xff << 24) | (b << 16) | (g << 8) | r;
  }
  return out;
}
const RGBA = [toRGBA(PALETTE_LOW), toRGBA(PALETTE_HIGH)];

// Indexed framebuffer: one byte (colour index 0-3) per pixel.
export const fb = new Uint8Array(SCREEN_W * SCREEN_H);

let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let imageData: ImageData;
let rgbaView: Uint32Array;

export function initScreen(c: HTMLCanvasElement): void {
  canvas = c;
  ctx = canvas.getContext('2d', { alpha: false })!;
  imageData = ctx.createImageData(SCREEN_W, SCREEN_H);
  rgbaView = new Uint32Array(imageData.data.buffer);
  fitToWindow();
  window.addEventListener('resize', fitToWindow);
}

export function fitToWindow(): void {
  if (!canvas) return;
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / SCREEN_W, window.innerHeight / SCREEN_H)));
  canvas.style.width = `${SCREEN_W * scale}px`;
  canvas.style.height = `${SCREEN_H * scale}px`;
}

export function setIntensity(i: number): void {
  intensity = i ? 1 : 0;
}
export function getIntensity(): number {
  return intensity;
}

export function clear(c = 0): void {
  fb.fill(c & 3);
}

export function setPix(x: number, y: number, c: number): void {
  if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return;
  fb[y * SCREEN_W + x] = c & 3;
}

export function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  for (let yy = y; yy < y + h; yy++) {
    if (yy < 0 || yy >= SCREEN_H) continue;
    const row = yy * SCREEN_W;
    for (let xx = x; xx < x + w; xx++) {
      if (xx < 0 || xx >= SCREEN_W) continue;
      fb[row + xx] = c & 3;
    }
  }
}

/**
 * Blit a sprite at (x,y). Transparent pixels (255) are skipped; every other
 * pixel overwrites with its CGA colour index. Works uniformly for characters,
 * emeralds, gold, and the black tunnel "blob" shapes (whose pixels are colour 0).
 */
export function blit(s: Sprite, x: number, y: number): void {
  const { w, h, pix } = s;
  for (let row = 0; row < h; row++) {
    const sy = y + row;
    if (sy < 0 || sy >= SCREEN_H) continue;
    const srcBase = row * w;
    const dstBase = sy * SCREEN_W;
    for (let col = 0; col < w; col++) {
      const v = pix[srcBase + col];
      if (v === TRANSPARENT) continue;
      const sx = x + col;
      if (sx < 0 || sx >= SCREEN_W) continue;
      fb[dstBase + sx] = v;
    }
  }
}

/** Push the indexed framebuffer to the canvas through the active palette. */
export function flush(): void {
  const pal = RGBA[intensity];
  for (let i = 0; i < fb.length; i++) rgbaView[i] = pal[fb[i]];
  ctx.putImageData(imageData, 0, 0);
}
