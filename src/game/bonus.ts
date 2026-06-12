// Bonus / cherry mode, ported from the GPL Digger Remastered digger.c bonus
// logic. Once all monsters for a level have spawned a cherry appears at the
// top-right. Eating it flips the monsters to flee and lets Donal eat them for
// escalating points; the screen flashes (intensity toggles) and the mode ends
// after a level-scaled timer.

import { setIntensity, blit, fb } from '../video/screen';
import { spr } from '../assets/decode';
import { levof10 } from './state';
import { music } from '../sound/sound';
import { soundBonus, soundBonusOff } from '../sound/sound';
import { donal, isAlive } from './digger';

let bonusmode = false;
let bonusvisible = false;
let bonustimeleft = 0;
let startbonustimeleft = 0;

export function isBonusMode(): boolean {
  return bonusmode;
}
export function setBonusMode(v: boolean): void {
  bonusmode = v;
}
export function bonusOnScreen(): boolean {
  return bonusvisible;
}

/** A cherry appears at the top-right once all monsters have spawned. */
export function createBonus(): void {
  bonusvisible = true;
}
export function eraseBonus(): void {
  bonusvisible = false;
  setIntensity(0);
}

/** Donal ate the cherry: enter bonus mode (digger.c initbonusmode). */
export function initBonusMode(): void {
  bonusmode = true;
  bonusvisible = false;
  setIntensity(1);
  bonustimeleft = 250 - levof10() * 20;
  startbonustimeleft = 20;
  donal.msc = 1;
}

export function endBonusMode(): void {
  bonusmode = false;
  setIntensity(0);
}

/** Per-frame bonus update: flashing + countdown + end. Also draws the cherry. */
export function doBonus(): void {
  if (bonusvisible) {
    blit(fb, spr('bonus'), 292, 18);
  }
  if (bonusmode && isAlive()) {
    if (bonustimeleft !== 0) {
      bonustimeleft--;
      if (startbonustimeleft !== 0 || bonustimeleft < 20) {
        if (startbonustimeleft > 0) startbonustimeleft--;
        // Flash the palette each frame while bonus is active.
        setIntensity(bonustimeleft & 1 ? 0 : 1);
        soundBonus();
      }
    } else {
      endBonusMode();
      soundBonusOff();
      music(1);
    }
  }
  if (bonusmode && !isAlive()) {
    endBonusMode();
    soundBonusOff();
    music(1);
  }
}
