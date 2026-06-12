// Emerald Diggin' Donal — boot
// Faithful web clone of Digger (Windmill Software, 1983).

import { initScreen, clear, flush, blit } from './video/screen';
import { outtext } from './video/text';
import { levels } from './assets/levels';
import { spr } from './assets/decode';
import { initFromLevel, drawBackg, drawField, drawEmeralds, clearTop } from './field';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
initScreen(canvas);

// --- Temporary static render test of level 1 (verifies the rendering stack) ---
const level = 1;
initFromLevel(levels[level - 1]);

clear(0);
drawBackg(level);
drawField();
drawEmeralds();

// Place a Donal (digger) sprite at the bottom-centre tunnel to sanity-check.
blit(spr('rdigger1'), 7 * 20 + 12, 9 * 18 + 18);

// HUD strip
clearTop();
outtext('SCORE 0', 0, 1, 3);
outtext("EMERALD DIGGIN' DONAL", 60, 1, 1);

flush();
