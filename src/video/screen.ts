// CGA video layer: indexed 320x200 framebuffers rendered to a canvas with
// integer scaling, through CGA palette 0 (matching the original's gpal(0)).
//
// Two buffers, mirroring the original's model:
//   bg  — the persistent static scene: earth, carved tunnels, emeralds, resting
//         bags. Tunnels are carved into it incrementally (blob shapes) as Donal
//         and the Hobbins dig.
//   fb  — the display buffer. Each frame: fb := bg, then moving sprites (Donal,
//         monsters, fireballs, falling bags, bonus) and the HUD are drawn on
//         top, then flushed to the canvas.

import { SCREEN_W, SCREEN_H } from '../def';
import { Sprite, TRANSPARENT } from '../assets/decode';

const PALETTE_LOW = [0x000000, 0x00aa00, 0xaa0000, 0xaa5500];
const PALETTE_HIGH = [0x000000, 0x55ff55, 0xff5555, 0xffff55];

let intensity = 0;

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

export type Buffer = Uint8Array;
export const fb: Buffer = new Uint8Array(SCREEN_W * SCREEN_H);
export const bg: Buffer = new Uint8Array(SCREEN_W * SCREEN_H);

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

export function clear(buf: Buffer, c = 0): void {
  buf.fill(c & 3);
}

/** Copy the static background into the display buffer (start of a frame). */
export function composeFrame(): void {
  fb.set(bg);
}

export function setPix(buf: Buffer, x: number, y: number, c: number): void {
  if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return;
  buf[y * SCREEN_W + x] = c & 3;
}

export function fillRect(buf: Buffer, x: number, y: number, w: number, h: number, c: number): void {
  for (let yy = y; yy < y + h; yy++) {
    if (yy < 0 || yy >= SCREEN_H) continue;
    const row = yy * SCREEN_W;
    for (let xx = x; xx < x + w; xx++) {
      if (xx < 0 || xx >= SCREEN_W) continue;
      buf[row + xx] = c & 3;
    }
  }
}

/**
 * Blit a sprite at (x,y) into buf. Transparent pixels (255) are skipped; all
 * others overwrite. Works uniformly for characters, emeralds, gold, and the
 * black tunnel "blob" shapes (whose pixels are colour 0).
 */
export function blit(buf: Buffer, s: Sprite, x: number, y: number): void {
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
      buf[dstBase + sx] = v;
    }
  }
}

/** Read a packed 4-pixel "byte" of colour bits at (x,y), used by fireball
 *  collision with earth (mirrors ggetpix on the CGA 2bpp framebuffer). */
export function getpix(buf: Buffer, x: number, y: number): number {
  // The original returns the CGA byte (4 pixels x 2 bits). We approximate by
  // packing the 4 pixels starting at x&~3 into a byte, matching bit layout.
  const bx = x & ~3;
  let b = 0;
  for (let i = 0; i < 4; i++) {
    const v = bx + i >= 0 && bx + i < SCREEN_W && y >= 0 && y < SCREEN_H ? buf[y * SCREEN_W + bx + i] : 0;
    b |= (v & 3) << (6 - i * 2);
  }
  return b;
}

export function flush(): void {
  const pal = RGBA[intensity];
  for (let i = 0; i < fb.length; i++) rgbaView[i] = pal[fb[i]];
  ctx.putImageData(imageData, 0, 0);
}
