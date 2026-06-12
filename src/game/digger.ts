// Donal (the digger): movement, digging, emerald collection, animation, and the
// death / lives / RIP sequence. Ported from the GPL Digger Remastered digger.c
// (initdigger / updatedigger / drawdigger / diggerdie / killdigger). Firing and
// bonus-mode entry are layered on in later chunks.

import { DIR_NONE, DIR_RIGHT, DIR_UP, DIR_LEFT, DIR_DOWN } from '../def';
import { readdir, getdir, getfirepflag } from '../input';
import {
  eatField,
  hitEmerald,
  drawRightBlob,
  drawLeftBlob,
  drawTopBlob,
  drawBottomBlob,
} from '../field';
import { sprBySlot } from '../assets/decode';
import { blit, fb, bg, getpix } from '../video/screen';
import { incpenalty, levof10 } from './state';
import { scoreEmerald, scoreOctave, scoreKill, scoreBonus, scoreEatm } from './scores';
import { register, bcollidesFor, EType, Entity } from './entities';
import { reversedir } from './dirutil';
import { isBonusMode, initBonusMode } from './bonus';
import { bagexist, pushbags, pushudbags } from './bags';
import {
  soundEm,
  soundEmerald,
  soundDie,
  soundFire,
  soundFireOff,
  soundExplode,
  soundEatm,
  music,
  musicOff,
} from '../sound/sound';
import { killMonsters } from './monster';

export interface Digger {
  x: number;
  y: number;
  h: number;
  v: number;
  rx: number;
  ry: number;
  dir: number;
  mdir: number;
  digspr: number;
  digspd: number;
  notfiring: boolean;
  rechargetime: number;
  emn: number;
  emocttime: number;
  alive: boolean;
  dead: boolean;
  invin: boolean;
  ivt: number;
  lives: number;
  msc: number; // bonus-mode eat-monster multiplier
  bagtime: number;
  deathstage: number;
  deathani: number;
  deathtime: number;
  deathbag: number;
  // Fireball
  fx: number;
  fy: number;
  fdir: number;
  expsn: number;
  firespr: number;
  firepressed: boolean;
}

export const donal: Digger = newDigger();
function newDigger(): Digger {
  return {
    x: 0, y: 0, h: 7, v: 9, rx: 0, ry: 0,
    dir: DIR_RIGHT, mdir: DIR_NONE,
    digspr: 0, digspd: 1,
    notfiring: true, rechargetime: 0,
    emn: 0, emocttime: 0,
    alive: true, dead: false, invin: false, ivt: 0,
    lives: 3, msc: 1, bagtime: 0,
    deathstage: 1, deathani: 0, deathtime: 0, deathbag: 0,
    fx: 0, fy: 0, fdir: DIR_RIGHT, expsn: 0, firespr: 0, firepressed: false,
  };
}

// Collision entity for Donal (16px wide = 4 units, 15px tall, no border inset).
export const donalEnt: Entity = register({
  type: EType.Digger, x: 0, y: 0, w: 4, h: 15, bwid: 0, bhei: 0, enabled: true,
});

// Fireball collision entity (8px wide = 2 units, 8px tall). Enabled while in flight.
const fireEnt: Entity = register({
  type: EType.Fireball, x: 0, y: 0, w: 2, h: 8, bwid: 0, bhei: 0, enabled: false,
});

const deatharc = [3, 5, 6, 6, 5, 3, 0];

let gameOver = false;
export function isGameOver(): boolean {
  return gameOver;
}
export function setDead(v: boolean): void {
  gameOver = v;
}

// Exports used by the monster AI.
export function diggerX(): number {
  return donal.x;
}
export function diggerY(): number {
  return donal.y;
}
export function digAlive(): boolean {
  return donal.alive;
}
export function isAlive(): boolean {
  return donal.alive;
}

/** True if Donal is digging vertically directly under cell (h,v) — used to
 *  decide whether a bag above him starts to wobble (digger.c). */
export function checkDiggerUnderBag(h: number, v: number): boolean {
  const d = donal;
  if (!d.alive) return false;
  if (d.mdir !== DIR_UP && d.mdir !== DIR_DOWN) return false;
  const dh = ((d.x - 12) / 20) | 0;
  const dv = ((d.y - 18) / 18) | 0;
  return dh === h && (dv === v || dv + 1 === v);
}

/** Reset Donal's move penalty after grabbing gold (no-op under fixed timestep). */
export function digResetTime(): void {}

/** Reset Donal to the level start (keeps lives/score). */
export function initDigger(keepLives = true): void {
  const lives = keepLives ? donal.lives : 3;
  Object.assign(donal, newDigger(), { lives });
  donal.x = donal.h * 20 + 12;
  donal.y = donal.v * 18 + 18;
  syncEnt();
  donal.alive = true;
  gameOver = false;
}

function syncEnt(): void {
  donalEnt.x = donal.x & ~3;
  donalEnt.y = donal.y;
  donalEnt.enabled = donal.alive;
}

/** Top-level per-frame dispatch for Donal (digger.c dodigger inner body). */
export function doDigger(): void {
  if (donal.expsn !== 0) drawExplosion();
  else updateFire();
  if (donal.alive) {
    if (donal.bagtime !== 0) {
      drawDiggerFrame(donal.mdir === DIR_NONE ? donal.dir : donal.mdir, donal.x, donal.y);
      incpenalty();
      donal.bagtime--;
    } else {
      updateDigger();
    }
  } else {
    diggerDie();
  }
}

/** One movement/dig/collect step (digger.c updatedigger). */
export function updateDigger(): void {
  const d = donal;
  readdir(0);
  const dir = getdir(0);
  let ddir: number;
  if (dir === DIR_RIGHT || dir === DIR_UP || dir === DIR_LEFT || dir === DIR_DOWN) ddir = dir;
  else ddir = DIR_NONE;

  if (d.rx === 0 && (ddir === DIR_UP || ddir === DIR_DOWN)) d.dir = d.mdir = ddir;
  if (d.ry === 0 && (ddir === DIR_RIGHT || ddir === DIR_LEFT)) d.dir = d.mdir = ddir;
  if (dir === DIR_NONE) d.mdir = DIR_NONE;
  else d.mdir = d.dir;

  if (
    (d.x === 292 && d.mdir === DIR_RIGHT) ||
    (d.x === 12 && d.mdir === DIR_LEFT) ||
    (d.y === 180 && d.mdir === DIR_DOWN) ||
    (d.y === 18 && d.mdir === DIR_UP)
  )
    d.mdir = DIR_NONE;

  const ox = d.x;
  const oy = d.y;
  if (d.mdir !== DIR_NONE) eatField(ox, oy, d.mdir);
  switch (d.mdir) {
    case DIR_RIGHT: drawRightBlob(d.x, d.y); d.x += 4; break;
    case DIR_UP: drawTopBlob(d.x, d.y); d.y -= 3; break;
    case DIR_LEFT: drawLeftBlob(d.x, d.y); d.x -= 4; break;
    case DIR_DOWN: drawBottomBlob(d.x, d.y); d.y += 3; break;
  }

  if (hitEmerald(((d.x - 12) / 20) | 0, ((d.y - 18) / 18) | 0, (d.x - 12) % 20, (d.y - 18) % 18, d.mdir)) {
    if (d.emocttime === 0) d.emn = 0;
    scoreEmerald();
    soundEm();
    soundEmerald(d.emn);
    d.emn++;
    if (d.emn === 8) {
      d.emn = 0;
      scoreOctave();
    }
    d.emocttime = 9;
  }
  if (d.emocttime > 0) d.emocttime--;

  d.h = ((d.x - 12) / 20) | 0;
  d.rx = (d.x - 12) % 20;
  d.v = ((d.y - 18) / 18) | 0;
  d.ry = (d.y - 18) % 18;

  drawDiggerFrame(d.dir, d.x, d.y);
  syncEnt();

  // Collisions with bags, the cherry, and (in bonus mode) monsters.
  const g = bcollidesFor(donalEnt);
  incpenalty();
  let push = true;
  let bagf = false;
  for (const be of g.bags) if (bagexist(be)) { bagf = true; break; }
  if (bagf) {
    if (d.mdir === DIR_RIGHT || d.mdir === DIR_LEFT) {
      push = pushbags(d.mdir, g.bags);
      d.bagtime++;
    } else if (!pushudbags(g.bags)) push = false;
    if (!push) {
      d.x = ox;
      d.y = oy;
      drawDiggerFrame(d.mdir, d.x, d.y);
      d.dir = reversedir(d.mdir);
      syncEnt();
    }
  }
  if (g.monsters.length && isBonusMode() && d.alive) {
    const n = killMonsters(g.monsters);
    for (let k = 0; k < n; k++) {
      soundEatm();
      scoreEatm(d.msc);
      d.msc <<= 1;
    }
  }
  if (g.bonus.length) {
    scoreBonus();
    d.msc = 1;
    initBonusMode();
  }
}

/** Mark Donal as dying (monster.c/digger.c killdigger). stage 3 = monster kill. */
export function killDigger(stage: number, bag: number): void {
  const d = donal;
  if (d.invin) return;
  if (d.deathstage < 2 || d.deathstage > 4) {
    d.alive = false;
    d.deathstage = stage;
    d.deathbag = bag;
    syncEnt();
  }
}

/** The death state machine: RIP bounce -> dissolve -> respawn / game over. */
function diggerDie(): void {
  const d = donal;
  switch (d.deathstage) {
    case 1: // crushed by a bag (full bag handling arrives with the bags chunk)
      d.deathstage = 5;
      d.deathani = 0;
      break;
    case 3:
      d.deathstage = 5;
      d.deathani = 0;
      d.deathtime = 0;
      break;
    case 5:
      if (d.deathani >= 0 && d.deathani <= 6) {
        drawDiggerFrame(15, d.x, d.y - deatharc[d.deathani], false);
        incpenalty();
        d.deathani++;
        if (d.deathani === 1) soundDie();
        if (d.deathani === 7) {
          d.deathtime = 5;
          d.deathani = 0;
          d.deathstage = 2;
        }
      }
      break;
    case 2:
      if (d.deathtime !== 0) {
        d.deathtime--;
        break;
      }
      if (d.deathani === 0) music(2);
      drawDiggerFrame(14 - d.deathani, d.x, d.y, false);
      incpenalty();
      if (d.deathani < 4) {
        d.deathani++;
        d.deathtime = 2;
      } else {
        d.deathstage = 4;
        d.deathtime = 60;
      }
      break;
    case 4:
      if (d.deathtime !== 0) {
        d.deathtime--;
      } else {
        d.dead = true;
        if (d.lives <= 1) {
          d.lives = 0;
          gameOver = true;
          musicOff();
        } else {
          d.lives--;
          respawn();
          music(1);
        }
      }
      break;
  }
}

function respawn(): void {
  const d = donal;
  d.v = 9;
  d.h = 7;
  d.x = d.h * 20 + 12;
  d.y = d.v * 18 + 18;
  d.dir = DIR_RIGHT;
  d.mdir = DIR_NONE;
  d.rx = 0;
  d.ry = 0;
  d.alive = true;
  d.dead = false;
  d.invin = true;
  d.ivt = 50;
  d.deathstage = 1;
  d.notfiring = true;
  d.emocttime = 0;
  d.rechargetime = 0;
  d.emn = 0;
  d.msc = 1;
  clearFire();
  syncEnt();
}

// ---- Firing (digger.c updatefire / drawexplosion) ------------------------

/** Fire and advance Donal's fireball; handle recharge and collisions. */
function updateFire(): void {
  const d = donal;
  if (d.notfiring) {
    if (d.rechargetime !== 0) d.rechargetime--;
    else if (getfirepflag(0) && d.alive) {
      d.rechargetime = levof10() * 3 + 60;
      d.notfiring = false;
      switch (d.dir) {
        case DIR_RIGHT: d.fx = d.x + 8; d.fy = d.y + 4; break;
        case DIR_UP: d.fx = d.x + 4; d.fy = d.y; break;
        case DIR_LEFT: d.fx = d.x; d.fy = d.y + 4; break;
        case DIR_DOWN: d.fx = d.x + 4; d.fy = d.y + 8; break;
      }
      d.fdir = d.dir;
      fireEnt.enabled = true;
      drawFire(d.fx, d.fy, 0);
      soundFire(0);
    }
    return;
  }

  let pix = 0;
  switch (d.fdir) {
    case DIR_RIGHT:
      d.fx += 8;
      pix = getpix(bg, d.fx, d.fy + 4) | getpix(bg, d.fx + 4, d.fy + 4);
      break;
    case DIR_UP:
      d.fy -= 7;
      for (let i = 0; i < 7; i++) pix |= getpix(bg, d.fx + 4, d.fy + i);
      pix &= 0xc0;
      break;
    case DIR_LEFT:
      d.fx -= 8;
      pix = getpix(bg, d.fx, d.fy + 4) | getpix(bg, d.fx + 4, d.fy + 4);
      break;
    case DIR_DOWN:
      d.fy += 7;
      for (let i = 0; i < 7; i++) pix |= getpix(bg, d.fx, d.fy + i);
      pix &= 0x3;
      break;
  }
  drawFire(d.fx, d.fy, 0);
  const g = bcollidesFor(fireEnt);
  incpenalty();

  // Hit monsters: kill each, score, explode.
  if (g.monsters.length) {
    const n = killMonsters(g.monsters);
    for (let k = 0; k < n; k++) scoreKill();
    d.expsn = 1;
  }
  const clflag =
    g.monsters.length > 0 ||
    g.bags.length > 0 ||
    g.bonus.length > 0 ||
    g.diggers.length > 0 ||
    g.fireballs.length > 0;

  switch (d.fdir) {
    case DIR_RIGHT:
      if (d.fx > 296) d.expsn = 1;
      else if (pix !== 0 && !clflag) { d.expsn = 1; d.fx -= 8; drawFire(d.fx, d.fy, 0); }
      break;
    case DIR_UP:
      if (d.fy < 15) d.expsn = 1;
      else if (pix !== 0 && !clflag) { d.expsn = 1; d.fy += 7; drawFire(d.fx, d.fy, 0); }
      break;
    case DIR_LEFT:
      if (d.fx < 16) d.expsn = 1;
      else if (pix !== 0 && !clflag) { d.expsn = 1; d.fx += 8; drawFire(d.fx, d.fy, 0); }
      break;
    case DIR_DOWN:
      if (d.fy > 183) d.expsn = 1;
      else if (pix !== 0 && !clflag) { d.expsn = 1; d.fy -= 7; drawFire(d.fx, d.fy, 0); }
      break;
  }
}

function drawExplosion(): void {
  const d = donal;
  if (d.expsn >= 1 && d.expsn <= 3) {
    if (d.expsn === 1) soundExplode(0);
    drawFire(d.fx, d.fy, d.expsn);
    incpenalty();
    d.expsn++;
  } else {
    killFire();
    d.expsn = 0;
  }
}

function killFire(): void {
  const d = donal;
  if (!d.notfiring) {
    d.notfiring = true;
    fireEnt.enabled = false;
    soundFireOff(0);
  }
}

function clearFire(): void {
  donal.notfiring = true;
  donal.expsn = 0;
  fireEnt.enabled = false;
}

/** Draw the fireball (t=0, animated) or an explosion frame (t=1..3). */
function drawFire(x: number, y: number, t: number): void {
  const d = donal;
  let slot: number;
  if (t === 0) {
    d.firespr++;
    if (d.firespr > 2) d.firespr = 0;
    slot = 82 + d.firespr;
  } else {
    slot = 84 + t;
  }
  fireEnt.x = x & ~3;
  fireEnt.y = y;
  const s = sprBySlot(slot);
  if (s) blit(fb, s, x & ~3, y);
}

/**
 * Draw a Donal animation frame. t in {0,2,4,6} = walking (with leg/mouth anim);
 * t in 10..15 = death frames (diggerd / grave1..grave5). f = mouth-open.
 * Composited to the display buffer; also handles the post-respawn flashing.
 */
export function drawDiggerFrame(t: number, x: number, y: number, f = true): void {
  const d = donal;
  d.digspr += d.digspd;
  if (d.digspr === 2 || d.digspr === 0) d.digspd = -d.digspd;
  if (d.digspr > 2) d.digspr = 2;
  if (d.digspr < 0) d.digspr = 0;

  let slot: number;
  if (t >= 0 && t <= 6 && !(t & 1)) {
    const ff = f && d.notfiring && d.rechargetime === 0;
    slot = (t + (ff ? 0 : 1)) * 3 + d.digspr + 1;
  } else if (t >= 10 && t <= 15) {
    slot = 40 - t; // diggerd (t=15) / grave1..grave5 (t=14..10)
  } else {
    return;
  }

  // Post-respawn invincibility flashes Donal on and off.
  let visible = true;
  if (d.invin) {
    d.ivt--;
    if (d.ivt === 0) d.invin = false;
    else if (d.ivt % 10 < 5) visible = false;
  }
  if (visible) {
    const s = sprBySlot(slot);
    if (s) blit(fb, s, x & ~3, y);
  }
  incpenalty();
}
