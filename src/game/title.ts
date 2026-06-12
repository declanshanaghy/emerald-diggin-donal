// Title / attract screen: the "EMERALD DIGGIN' DONAL" branding, a parade of the
// game's characters, the high-score table, and a flashing prompt to start.

import { fb, clear, blit } from '../video/screen';
import { outtext, outtextScaled } from '../video/text';
import { spr } from '../assets/decode';
import { getTable } from './highscores';

let blink = 0;

export function resetTitle(): void {
  blink = 0;
}

/** Render one frame of the title screen into the display buffer. */
export function drawTitle(): void {
  clear(fb, 0);

  // Branded logo (scaled CGA lettering).
  outtextScaled('EMERALD', 64, 4, 1, 2);
  outtextScaled("DIGGIN'", 76, 26, 3, 2);
  outtextScaled('DONAL', 100, 48, 2, 2);

  // Character parade: Donal, a Nobbin, a Hobbin, an emerald, a gold bag.
  const row = 74;
  blit(fb, spr('rdigger1'), 60, row);
  blit(fb, spr('nobbin1'), 110, row);
  blit(fb, spr('rhobbin1'), 160, row);
  blit(fb, spr('emerald'), 210, row + 2);
  blit(fb, spr('sbag'), 250, row);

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
