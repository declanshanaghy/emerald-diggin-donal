// Bonus / cherry mode. Full behaviour (cherry pickup, eat-fleeing-monsters,
// timed flashing) is implemented in a later chunk; this provides the shared
// bonusmode flag and stubs the gameplay code references.

let bonusmode = false;
let bonusvisible = false;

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
}

// Entering bonus mode (full timing/flashing handled in the bonus chunk).
export function initBonusMode(): void {
  bonusmode = true;
  bonusvisible = false;
}
export function endBonusMode(): void {
  bonusmode = false;
}
