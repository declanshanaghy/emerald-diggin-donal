// Text rendering using the extracted 12x12 CGA font. Mirrors the original
// outtext()/gwrite(): glyphs advance 12px; unknown characters render blank.

import { glyphFor, FONT_W, FONT_H } from '../assets/decode';
import { setPix, fb, Buffer } from './screen';

/** Draw a single character at pixel (x,y) in colour c (CGA index 1-3). */
export function gwrite(x: number, y: number, ch: string, c: number, buf: Buffer = fb): void {
  const g = glyphFor(ch);
  if (!g) return;
  for (let gy = 0; gy < FONT_H; gy++) {
    for (let gx = 0; gx < FONT_W; gx++) {
      if (g[gy * FONT_W + gx]) setPix(buf, x + gx, y + gy, c);
    }
  }
}

/** Draw a string left-to-right; each glyph is 12px wide (original spacing). */
export function outtext(p: string, x: number, y: number, c: number, buf: Buffer = fb): void {
  for (let i = 0; i < p.length; i++) {
    gwrite(x, y, p[i], c, buf);
    x += 12;
  }
}

/** Draw a string at an integer scale (used for the title screen lettering). */
export function outtextScaled(p: string, x: number, y: number, c: number, scale: number, buf: Buffer = fb): void {
  for (let i = 0; i < p.length; i++) {
    const g = glyphFor(p[i]);
    if (g) {
      for (let gy = 0; gy < FONT_H; gy++) {
        for (let gx = 0; gx < FONT_W; gx++) {
          if (g[gy * FONT_W + gx]) {
            for (let sy = 0; sy < scale; sy++)
              for (let sx = 0; sx < scale; sx++) setPix(buf, x + gx * scale + sx, y + gy * scale + sy, c);
          }
        }
      }
    }
    x += 12 * scale;
  }
}
