// Sound: a single square-wave "PC speaker" channel driven at the original's
// timer-interrupt rate, reproducing the GPL Digger Remastered sound.c. Each
// tick the music sequencer and the sound-effect state machines run in priority
// order (later effects override earlier ones); when no effect is sounding the
// background music plays. Frequencies come from the PIT divisor tables in
// src/assets/music.ts (Hz = PIT_CLOCK / divisor).

import { music as MUSIC } from '../assets/music';

const PIT_CLOCK = MUSIC.PIT_CLOCK;
const SILENCE = 40; // t2val sentinel meaning "no tone"
const TICK_HZ = 596; // original interrupt rate (1193180 / 0x7d0)

// ---- WebAudio plumbing ---------------------------------------------------

let ctx: AudioContext | null = null;
let osc: OscillatorNode | null = null;
let gain: GainNode | null = null;
let started = false;
let lastFreq = -1;
let lastOn = false;

const VOLUME = 0.12;

export function initSound(): void {
  // Created lazily on first interaction (autoplay policy).
}

/** Diagnostic snapshot of the audio engine (used for verification). */
export function audioState(): object {
  return { state: ctx?.state ?? 'none', freq: lastFreq, on: lastOn, musicP, tuneNo, t2val };
}

export function unlockAudio(): void {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  ctx = new AC();
  osc = ctx.createOscillator();
  gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = 440;
  gain.gain.value = 0;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  startScheduler();
}

function setTone(divisor: number): void {
  if (!ctx || !osc || !gain) return;
  const on = divisor !== SILENCE && divisor > 0;
  if (on) {
    const hz = PIT_CLOCK / divisor;
    if (hz !== lastFreq) {
      osc.frequency.setValueAtTime(Math.min(hz, 18000), ctx.currentTime);
      lastFreq = hz;
    }
  }
  if (on !== lastOn) {
    gain.gain.setValueAtTime(on ? VOLUME : 0, ctx.currentTime);
    lastOn = on;
  }
}

// High-accuracy scheduler: run TICK_HZ sound ticks per second regardless of
// the game frame rate, using an accumulator over real elapsed time.
let schedTimer: number | null = null;
let lastTime = 0;
let acc = 0;

function startScheduler(): void {
  if (started) return;
  started = true;
  lastTime = performance.now();
  schedTimer = window.setInterval(() => {
    const now = performance.now();
    let dt = now - lastTime;
    lastTime = now;
    if (dt > 100) dt = 100; // avoid bursts after a tab stall
    acc += (dt / 1000) * TICK_HZ;
    let ticks = Math.floor(acc);
    acc -= ticks;
    if (ticks > 24) ticks = 24;
    while (ticks-- > 0) soundTick();
  }, 4);
}

export function stopScheduler(): void {
  if (schedTimer !== null) {
    clearInterval(schedTimer);
    schedTimer = null;
    started = false;
  }
}

// ---- Per-tick mixing -----------------------------------------------------

let t2val = SILENCE;

function soundTick(): void {
  t2val = SILENCE;
  const musicTone = musicUpdate(); // music has lowest priority
  // Effects in original order; each may overwrite t2val (later = higher priority).
  emeraldUpdate();
  wobbleUpdate();
  ddieUpdate();
  breakUpdate();
  goldUpdate();
  emUpdate();
  explodeUpdate();
  fireUpdate();
  eatmUpdate();
  fallUpdate();
  oneUpUpdate();
  bonusUpdate();
  if (t2val !== SILENCE) setTone(t2val);
  else if (musicTone > 0) setTone(musicTone);
  else setTone(SILENCE);
}

// ---- Music sequencer -----------------------------------------------------

let musicPlaying = false;
let tuneNo = 0;
let musicP = 0;
let noteDuration = 0;
let noteValue = 0;
let noteWidth = 0;
let musicN = 0;

const TUNES = [MUSIC.bonusjingle, MUSIC.backgjingle, MUSIC.dirge];
const TUNE_MUL = [3, 6, 10];
const SENTINEL = 0x7d64;

export function music(tune: number): void {
  tuneNo = tune;
  musicP = 0;
  noteDuration = 0;
  musicPlaying = true;
  if (tune === 2) ddieFlag = false;
}
export function musicOff(): void {
  musicPlaying = false;
  musicP = 0;
}

function musicUpdate(): number {
  if (!musicPlaying) return 0;
  if (noteDuration !== 0) noteDuration--;
  else {
    musicN = 0;
    const tune = TUNES[tuneNo];
    const mul = TUNE_MUL[tuneNo];
    noteDuration = tune[musicP + 1] * mul;
    noteWidth = tuneNo === 1 ? 12 : noteDuration - mul;
    noteValue = tune[musicP];
    musicP += 2;
    if (tune[musicP] === SENTINEL) musicP = 0;
  }
  musicN++;
  // Note sounds for noteWidth ticks then gates off for the gap (staccato).
  if (musicN >= noteWidth) return 0;
  return noteValue;
}

// ---- Sound effects (ported state machines) -------------------------------

// fall
let fallFlag = false, fallVal = 0, fallN = 0, fallF = false;
export function soundFall(): void { fallVal = 1000; fallFlag = true; }
export function soundFallOff(): void { fallFlag = false; fallN = 0; }
function fallUpdate(): void {
  if (!fallFlag) return;
  if (fallN < 1) { fallN++; if (fallF) t2val = fallVal; }
  else { fallN = 0; if (fallF) { fallVal += 50; fallF = false; } else fallF = true; }
}

// break
let breakFlag = false, breakDur = 0, breakVal = 0;
export function soundBreak(): void { breakDur = 3; if (breakVal < 15000) breakVal = 15000; breakFlag = true; }
function breakUpdate(): void {
  if (!breakFlag) return;
  if (breakDur !== 0) { breakDur--; t2val = breakVal; } else breakFlag = false;
}

// wobble
let wobbleFlag = false, wobbleN = 0;
export function soundWobble(): void { wobbleFlag = true; }
export function soundWobbleOff(): void { wobbleFlag = false; wobbleN = 0; }
function wobbleUpdate(): void {
  if (!wobbleFlag) return;
  wobbleN++;
  if (wobbleN > 63) wobbleN = 0;
  if (wobbleN === 0) t2val = 0x7d0;
  else if (wobbleN === 16 || wobbleN === 48) t2val = 0x9c4;
  else if (wobbleN === 32) t2val = 0xbb8;
}

// fire
let fireFlag = false, fireVal = 0, fireN = 0;
export function soundFire(_n: number): void { fireVal = 500; fireFlag = true; }
export function soundFireOff(_n: number): void { fireFlag = false; fireN = 0; }
function fireUpdate(): void {
  if (!fireFlag) return;
  if (fireN === 1) {
    fireN = 0;
    fireVal += fireVal / 55;
    if (fireVal > 30000) { fireFlag = false; return; }
    t2val = Math.floor(fireVal + Math.random() * (fireVal / 8));
  } else fireN++;
}

// explode
let explodeFlag = false, explodeVal = 0, explodeDur = 0;
export function soundExplode(_n: number): void { explodeVal = 1500; explodeDur = 10; explodeFlag = true; fireFlag = false; }
function explodeUpdate(): void {
  if (!explodeFlag) return;
  if (explodeDur !== 0) {
    explodeVal = explodeVal - (explodeVal / 8);
    explodeDur--;
    t2val = Math.floor(explodeVal);
  } else explodeFlag = false;
}

// bonus
let bonusFlag = false, bonusN = 0;
export function soundBonus(): void { bonusFlag = true; }
export function soundBonusOff(): void { bonusFlag = false; bonusN = 0; }
function bonusUpdate(): void {
  if (!bonusFlag) return;
  bonusN++;
  if (bonusN > 15) bonusN = 0;
  if (bonusN >= 0 && bonusN < 6) t2val = 0x4ce;
  if (bonusN >= 8 && bonusN < 14) t2val = 0x5e9;
}

// em (the short emerald blip preceding the pitched note)
let emFlag = false;
export function soundEm(): void { emFlag = true; }
function emUpdate(): void { if (emFlag) { t2val = 1000; emFlag = false; } }

// emerald (pitched, by streak index)
let emeraldFlag = false, emeraldDur = 0, emerFreq = 0, emeraldN = 0;
export function soundEmerald(n: number): void {
  emerFreq = MUSIC.emfreqs[n & 7];
  emeraldDur = 7;
  emeraldN = 0;
  emeraldFlag = true;
}
function emeraldUpdate(): void {
  if (!emeraldFlag) return;
  if (emeraldDur !== 0) {
    if (emeraldN === 0 || emeraldN === 1) t2val = emerFreq;
    emeraldN++;
    if (emeraldN > 7) { emeraldN = 0; emeraldDur--; }
  } else emeraldFlag = false;
}

// gold (two-tone sweep)
let goldFlag = false, goldF = false, goldV1 = 0, goldV2 = 0, goldDur = 0;
export function soundGold(): void { goldV1 = 500; goldV2 = 4000; goldDur = 30; goldF = false; goldFlag = true; }
function goldUpdate(): void {
  if (!goldFlag) return;
  if (goldDur !== 0) goldDur--; else goldFlag = false;
  if (goldF) { goldF = false; t2val = Math.floor(goldV1); }
  else { goldF = true; t2val = Math.floor(goldV2); }
  goldV1 += goldV1 / 16;
  goldV2 -= goldV2 / 16;
}

// eat monster (bonus mode)
let eatmFlag = false, eatmVal = 0, eatmDur = 0, eatmN = 0;
export function soundEatm(): void { eatmDur = 20; eatmN = 3; eatmVal = 2000; eatmFlag = true; }
function eatmUpdate(): void {
  if (!eatmFlag) return;
  if (eatmN !== 0) {
    if (eatmDur !== 0) {
      if (eatmDur % 4 === 1) t2val = Math.floor(eatmVal);
      if (eatmDur % 4 === 3) t2val = Math.floor(eatmVal - eatmVal / 16);
      eatmDur--;
      eatmVal -= eatmVal / 16;
    } else { eatmDur = 20; eatmN--; eatmVal = 2000; }
  } else eatmFlag = false;
}

// extra life (1-up jingle)
let oneUpFlag = false, oneUpDur = 0;
export function sound1up(): void { oneUpDur = 96; oneUpFlag = true; }
function oneUpUpdate(): void {
  if (!oneUpFlag) return;
  if (Math.floor(oneUpDur / 3) % 2 !== 0) t2val = (oneUpDur << 2) + 600;
  oneUpDur--;
  if (oneUpDur < 1) oneUpFlag = false;
}

// death (descending then ascending sweep)
let ddieFlag = false, ddieN = 0, ddieVal = 0;
export function soundDie(): void { ddieN = 0; ddieVal = 20000; ddieFlag = true; }
function ddieUpdate(): void {
  if (!ddieFlag) return;
  ddieN++;
  if (ddieN === 1) musicOff();
  if (ddieN >= 1 && ddieN <= 10) ddieVal = 20000 - ddieN * 1000;
  if (ddieN > 10) ddieVal += 500;
  if (ddieVal > 30000) { ddieFlag = false; return; }
  t2val = ddieVal;
}
