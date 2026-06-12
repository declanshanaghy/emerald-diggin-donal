// Gold bags, ported from the GPL Digger Remastered bags.c. Bags wobble when
// undermined, fall, and break open into collectable gold after falling more
// than one row. Falling/pushed bags crush monsters and Donal. Pushing a bag
// horizontally can shove a chain of bags.

import { DIR_NONE, DIR_RIGHT, DIR_UP, DIR_LEFT, DIR_DOWN, MHEIGHT } from '../def';
import {
  bagStart,
  getField,
  eatField,
  killEmeraldAt,
  drawSquareBlob,
  drawFurryBlob,
  drawTopBlob,
} from '../field';
import { sprBySlot } from '../assets/decode';
import { blit, fb } from '../video/screen';
import { incpenalty, levof10 } from './state';
import { reversedir } from './dirutil';
import { diggerY, digAlive, killDigger, checkDiggerUnderBag, digResetTime } from './digger';
import { squashMonsters, checkMonScared, mongold } from './monster';
import { scoreGold } from './scores';
import {
  soundBreak,
  soundFall,
  soundFallOff,
  soundWobble,
  soundWobbleOff,
  soundGold,
} from '../sound/sound';
import { register, bcollidesFor, EType, Entity } from './entities';

interface Bag {
  x: number;
  y: number;
  h: number;
  v: number;
  xr: number;
  yr: number;
  dir: number;
  wt: number; // wobble timer
  gt: number; // gold (broken) timer; 0 = intact
  fallh: number; // rows fallen
  wobbling: boolean;
  unfallen: boolean;
  exist: boolean;
  dispslot: number; // current sprite slot to render
  ent: Entity;
}

const MAXBAGS = 50;
const bags: Bag[] = [];
for (let i = 0; i < MAXBAGS; i++) {
  bags.push({
    x: 0, y: 0, h: 0, v: 0, xr: 0, yr: 0, dir: DIR_NONE,
    wt: 15, gt: 0, fallh: 0, wobbling: false, unfallen: true, exist: false,
    dispslot: 62,
    ent: { type: EType.Bag, x: 0, y: 0, w: 4, h: 15, bwid: 0, bhei: 0, enabled: false },
  });
}

let pushcount = 0;
let goldtime = 0;

const wblanim = [2, 0, 1, 0];

/** Position a bag and set its current render sprite (drawing.c drawgold). */
function drawgold(b: Bag, t: number, x: number, y: number): void {
  b.x = x;
  b.y = y;
  b.dispslot = t + 62; // 62=sbag .. 65=fbag, 66..68=gold1..3
  b.ent.x = x & ~3;
  b.ent.y = y;
  b.ent.enabled = true;
}

export function initBags(): void {
  pushcount = 0;
  goldtime = 150 - levof10() * 10;
  for (const b of bags) {
    b.exist = false;
    b.ent.enabled = false;
  }
  let bag = 0;
  for (const { x, y } of bagStart) {
    if (bag >= MAXBAGS) break;
    const b = bags[bag++];
    b.exist = true;
    b.gt = 0;
    b.fallh = 0;
    b.dir = DIR_NONE;
    b.wobbling = false;
    b.wt = 15;
    b.unfallen = true;
    b.x = x * 20 + 12;
    b.y = y * 18 + 18;
    b.h = x;
    b.v = y;
    b.xr = 0;
    b.yr = 0;
    b.dispslot = 62;
    b.ent.x = b.x & ~3;
    b.ent.y = b.y;
    b.ent.enabled = true;
    register(b.ent);
  }
}

export function doBags(): void {
  let soundfalloffflag = true;
  let soundwobbleoffflag = true;
  for (const b of bags) {
    if (!b.exist) continue;
    if (b.gt !== 0) {
      if (b.gt === 1) {
        soundBreak();
        drawgold(b, 4, b.x, b.y);
        incpenalty();
      }
      if (b.gt === 3) {
        drawgold(b, 5, b.x, b.y);
        incpenalty();
      }
      if (b.gt === 5) {
        drawgold(b, 6, b.x, b.y);
        incpenalty();
      }
      b.gt++;
      if (b.gt === goldtime) removeBag(b);
      else if (b.v < MHEIGHT - 1 && b.gt < goldtime - 10)
        if ((getField(b.h, b.v + 1) & 0x2000) === 0) b.gt = goldtime - 10;
    } else {
      updateBag(b);
    }
  }
  for (const b of bags) {
    if (b.dir === DIR_DOWN && b.exist) soundfalloffflag = false;
    if (b.dir !== DIR_DOWN && b.wobbling && b.exist) soundwobbleoffflag = false;
  }
  if (soundfalloffflag) soundFallOff();
  if (soundwobbleoffflag) soundWobbleOff();

  // Render every live bag (replaces the original's persistent sprite buffers).
  for (const b of bags) {
    if (!b.exist) continue;
    const s = sprBySlot(b.dispslot);
    if (s) blit(fb, s, b.x & ~3, b.y);
  }
}

function updateBag(b: Bag): void {
  const x = b.x;
  const h = b.h;
  const xr = b.xr;
  const y = b.y;
  const v = b.v;
  const yr = b.yr;
  switch (b.dir) {
    case DIR_NONE:
      if (y < 180 && xr === 0) {
        if (b.wobbling) {
          if (b.wt === 0) {
            b.dir = DIR_DOWN;
            soundFall();
            break;
          }
          b.wt--;
          const wbl = b.wt % 8;
          if (!(wbl & 1)) {
            drawgold(b, wblanim[wbl >> 1], x, y);
            incpenalty();
            soundWobble();
          }
        } else if ((getField(h, v + 1) & 0xfdf) !== 0xfdf) {
          if (!checkDiggerUnderBag(h, v + 1)) b.wobbling = true;
        }
      } else {
        b.wt = 15;
        b.wobbling = false;
      }
      break;
    case DIR_RIGHT:
    case DIR_LEFT:
      if (xr === 0) {
        if (y < 180 && (getField(h, v + 1) & 0xfdf) !== 0xfdf) {
          b.dir = DIR_DOWN;
          b.wt = 0;
          soundFall();
        } else baghitground(b);
      }
      break;
    case DIR_DOWN:
      if (yr === 0) b.fallh++;
      if (y >= 180) baghitground(b);
      else if ((getField(h, v + 1) & 0xfdf) === 0xfdf && yr === 0) baghitground(b);
      checkMonScared(b.h);
      break;
  }
  if (b.dir !== DIR_NONE) {
    if (b.dir !== DIR_DOWN && pushcount !== 0) pushcount--;
    else pushbag(b, b.dir);
  }
}

function baghitground(b: Bag): void {
  if (b.dir === DIR_DOWN && b.fallh > 1) b.gt = 1;
  else b.fallh = 0;
  b.dir = DIR_NONE;
  b.wt = 15;
  b.wobbling = false;
  drawgold(b, 0, b.x, b.y);
  const g = bcollidesFor(b.ent);
  incpenalty();
  for (const oe of g.bags) {
    const ob = bags.find((q) => q.ent === oe);
    if (ob) removeBag(ob);
  }
}

function pushbag(b: Bag, dir: number): boolean {
  let x = b.x;
  let y = b.y;
  const h = b.h;
  const v = b.v;
  const ox = x;
  const oy = y;
  let push = true;

  if (b.gt !== 0) {
    getgold(b);
    return true;
  }

  if (b.dir === DIR_DOWN && (dir === DIR_RIGHT || dir === DIR_LEFT)) {
    drawgold(b, 3, x, y);
    const g = bcollidesFor(b.ent);
    incpenalty();
    if (digAlive() && diggerY() >= y) killDigger(1, 0);
    if (g.monsters.length) squashMonsters(g.monsters, y);
    return true;
  }

  if (
    (x === 292 && dir === DIR_RIGHT) ||
    (x === 12 && dir === DIR_LEFT) ||
    (y === 180 && dir === DIR_DOWN) ||
    (y === 18 && dir === DIR_UP)
  )
    push = false;

  if (push) {
    if (dir === DIR_RIGHT) x += 4;
    else if (dir === DIR_LEFT) x -= 4;
    else if (dir === DIR_DOWN) {
      if (b.unfallen) {
        b.unfallen = false;
        drawSquareBlob(x, y);
        drawTopBlob(x, y + 21);
      } else {
        drawFurryBlob(x, y);
      }
      eatField(x, y, dir);
      killEmeraldAt(h, v);
      y += 6;
    }

    if (dir === DIR_DOWN) {
      drawgold(b, 3, x, y);
      const g = bcollidesFor(b.ent);
      incpenalty();
      if (digAlive() && diggerY() >= y) killDigger(1, 0);
      if (g.monsters.length) squashMonsters(g.monsters, y);
    } else {
      // RIGHT / LEFT
      b.wt = 15;
      b.wobbling = false;
      drawgold(b, 0, x, y);
      const g = bcollidesFor(b.ent);
      incpenalty();
      pushcount = 1;
      if (g.bags.length && !pushbags(dir, g.bags)) {
        x = ox;
        y = oy;
        drawgold(b, 0, ox, oy);
        incpenalty();
        push = false;
      }
      let digf = false;
      for (const _de of g.diggers) if (digAlive()) digf = true;
      if (digf || g.monsters.length) {
        x = ox;
        y = oy;
        drawgold(b, 0, ox, oy);
        incpenalty();
        push = false;
      }
    }

    b.dir = push ? dir : reversedir(dir);
    b.x = x;
    b.y = y;
    b.h = ((x - 12) / 20) | 0;
    b.v = ((y - 18) / 18) | 0;
    b.xr = (x - 12) % 20;
    b.yr = (y - 18) % 18;
    b.ent.x = x & ~3;
    b.ent.y = y;
  }
  return push;
}

/** Push a group of bags (chain) horizontally (bags.c pushbags). */
export function pushbags(dir: number, group: Entity[]): boolean {
  let push = true;
  for (const e of group) {
    const b = bags.find((q) => q.ent === e);
    if (b && !pushbag(b, dir)) push = false;
  }
  return push;
}

/** Vertical push: a digger/monster can only grab gold from a broken bag. */
export function pushudbags(group: Entity[]): boolean {
  let push = true;
  for (const e of group) {
    const b = bags.find((q) => q.ent === e);
    if (!b) continue;
    if (b.gt !== 0) getgold(b);
    else push = false;
  }
  return push;
}

function removeBag(b: Bag): void {
  if (b.exist) {
    b.exist = false;
    b.ent.enabled = false;
  }
}

export function bagexist(e: Entity): boolean {
  const b = bags.find((q) => q.ent === e);
  return b ? b.exist : false;
}

export function bagY(e: Entity): number {
  const b = bags.find((q) => q.ent === e);
  return b ? b.y : 0;
}

export function getbagdir(e: Entity): number {
  const b = bags.find((q) => q.ent === e);
  return b && b.exist ? b.dir : -1;
}

export function removebags(group: Entity[]): void {
  for (const e of group) {
    const b = bags.find((q) => q.ent === e);
    if (b) removeBag(b);
  }
}

function getgold(b: Bag): void {
  drawgold(b, 6, b.x, b.y);
  const g = bcollidesFor(b.ent);
  incpenalty();
  let collected = false;
  for (const _de of g.diggers) {
    if (digAlive()) {
      scoreGold();
      soundGold();
      digResetTime();
      collected = true;
    }
  }
  if (!collected) mongold();
  removeBag(b);
}
