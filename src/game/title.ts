// Title / attract screen: the "EMERALD DIGGIN' DONAL" branding, a parade of the
// game's characters, the high-score table, and a flashing prompt to start.

import { fb, clear, blit, setPix } from '../video/screen';
import { outtext, outtextScaled } from '../video/text';
import { spr } from '../assets/decode';
import { getTable } from './highscores';
import { DONAL_PIX, DONAL_W, DONAL_H } from '../assets/donal';

let blink = 0;

export function resetTitle(): void {
  blink = 0;
}

/** Draw Donal's pixel portrait at (x,y), integer-scaled. */
export function drawDonal(x: number, y: number, scale: number): void {
  for (let py = 0; py < DONAL_H; py++) {
    for (let px = 0; px < DONAL_W; px++) {
      const c = DONAL_PIX[py * DONAL_W + px];
      if (c < 0) continue;
      for (let sy = 0; sy < scale; sy++)
        for (let sx = 0; sx < scale; sx++) setPix(fb, x + px * scale + sx, y + py * scale + sy, c);
    }
  }
}

/** Render one frame of the title screen into the display buffer. */
export function drawTitle(): void {
  clear(fb, 0);

  // Donal's portrait and the branded logo.
  drawDonal(18, 6, 2);
  outtextScaled('EMERALD', 72, 8, 1, 2);
  outtextScaled("DIGGIN'", 84, 30, 3, 2);
  outtext('DONAL', 120, 54, 2);

  // Character parade: a Nobbin, a Hobbin, an emerald, a gold bag.
  const row = 70;
  blit(fb, spr('nobbin1'), 120, row);
  blit(fb, spr('rhobbin1'), 160, row);
  blit(fb, spr('emerald'), 200, row + 2);
  blit(fb, spr('sbag'), 240, row);

  // High-score table (top 6 fit cleanly above the prompt).
  outtext('HIGH SCORES', 100, 96, 3);
  const table = getTable();
  const shown = Math.min(6, table.length);
  for (let i = 0; i < shown; i++) {
    const e = table[i];
    const num = e.score.toString().padStart(6, ' ');
    outtext(`${e.init} ${num}`, 100, 112 + i * 13, i === 0 ? 3 : 1);
  }

  // Flashing prompt.
  blink = (blink + 1) % 16;
  if (blink < 11) outtext('PRESS ANY KEY', 100, 192, 1);
}
