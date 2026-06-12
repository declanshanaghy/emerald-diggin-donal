// Emerald Diggin' Donal — boot
// Faithful web clone of Digger (Windmill Software, 1983).

import { initScreen } from './video/screen';
import { initInput } from './input';
import { startGame } from './game/loop';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
initScreen(canvas);
initInput();
startGame();
