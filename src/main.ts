// Emerald Diggin' Donal — boot
// Faithful web clone of Digger (Windmill Software, 1983).

import { initScreen } from './video/screen';
import { initInput, onFirstInteraction } from './input';
import { startGame } from './game/loop';
import { unlockAudio } from './sound/sound';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
initScreen(canvas);
onFirstInteraction(unlockAudio);
initInput();
startGame();
