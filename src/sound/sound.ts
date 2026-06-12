// Sound facade. The real WebAudio square-wave synthesis and music sequencer are
// implemented in a later chunk; for now these are safe no-ops so the gameplay
// code can call them at the correct points.

/* eslint-disable @typescript-eslint/no-unused-vars */

export function initSound(): void {}
export function unlockAudio(): void {}

export function soundEmerald(_n: number): void {}
export function soundEm(): void {}
export function soundGold(): void {}
export function soundFall(): void {}
export function soundFallOff(): void {}
export function soundBreak(): void {}
export function soundWobble(): void {}
export function soundWobbleOff(): void {}
export function soundFire(_n: number): void {}
export function soundFireOff(_n: number): void {}
export function soundExplode(_n: number): void {}
export function soundDie(): void {}
export function soundEatm(): void {}
export function soundBonus(): void {}
export function soundBonusOff(): void {}

// music(0)=bonus background, music(1)=normal background, music(2)=death dirge.
export function music(_which: number): void {}
export function musicOff(): void {}
