// Nobbins and Hobbins, ported from the GPL Digger Remastered monster.c.
// Nobbins roam existing tunnels; they periodically become Hobbins that dig
// through earth. Monsters chase Donal (and flee in bonus mode), spawning from
// the top-right corner. Difficulty (count, speed, hobbin frequency) scales with
// the level.

import { DIR_NONE, DIR_RIGHT, DIR_UP, DIR_LEFT, DIR_DOWN, MWIDTH } from '../def';
import {
  field,
  eatField,
  hitEmerald,
  drawRightBlob,
  drawLeftBlob,
  drawTopBlob,
  drawBottomBlob,
} from '../field';
import { sprBySlot } from '../assets/decode';
import { blit, fb } from '../video/screen';
import { incpenalty, levof10 } from './state';
import { randno } from './rng';
import { reversedir } from './dirutil';
import {
  diggerX,
  diggerY,
  digAlive,
  isAlive,
  killDigger,
  donal,
} from './digger';
import { scoreKill, scoreEatm } from './scores';
import { isBonusMode, createBonus } from './bonus';
import { pushbags, pushudbags, removebags, bagexist } from './bags';
import { soundEatm } from '../sound/sound';
import { register, unregister, bcollidesFor, EType, Entity } from './entities';

const MONSTERS = 6;

interface Monster {
  x: number;
  y: number;
  h: number;
  v: number;
  xr: number;
  yr: number;
  dir: number;
  hdir: number;
  t: number; // direction-change time penalty counter
  hnt: number; // hobbin time counter
  death: number;
  bag: Entity | null;
  dtime: number;
  stime: number; // start delay
  chase: number;
  flag: boolean; // active slot
  nob: boolean; // true = Nobbin, false = Hobbin
  alive: boolean;
  monspr: number;
  monspd: number;
  ent: Entity;
}

const mondat: Monster[] = [];
for (let i = 0; i < MONSTERS; i++) {
  mondat.push({
    x: 0, y: 0, h: 0, v: 0, xr: 0, yr: 0,
    dir: DIR_LEFT, hdir: DIR_LEFT, t: 0, hnt: 0,
    death: 0, bag: null, dtime: 0, stime: 0, chase: 0,
    flag: false, nob: true, alive: true, monspr: 0, monspd: 1,
    ent: { type: EType.Monster, x: 0, y: 0, w: 4, h: 15, bwid: 0, bhei: 0, enabled: false },
  });
}

let nextmonster = 0;
let totalmonsters = 0;
let maxmononscr = 0;
let nextmontime = 0;
let mongaptime = 0;
let unbonusflag = false;
let mongotgold = false;

export function mongold(): void {
  mongotgold = true;
}

function getfield(x: number, y: number): number {
  return field[y * MWIDTH + x];
}

export function initMonsters(): void {
  for (let i = 0; i < MONSTERS; i++) {
    mondat[i].flag = false;
    mondat[i].ent.enabled = false;
    unregister(mondat[i].ent);
  }
  nextmonster = 0;
  mongaptime = 45 - (levof10() << 1);
  totalmonsters = levof10() + 5;
  const l = levof10();
  maxmononscr = l === 1 ? 3 : l >= 8 ? 5 : 4;
  nextmontime = 10;
  unbonusflag = true;
}

export function nmononscr(): number {
  let n = 0;
  for (let i = 0; i < MONSTERS; i++) if (mondat[i].flag) n++;
  return n;
}

export function monleft(): number {
  return nmononscr() + totalmonsters - nextmonster;
}

function createMonster(): void {
  for (let i = 0; i < MONSTERS; i++) {
    const m = mondat[i];
    if (!m.flag) {
      m.flag = true;
      m.alive = true;
      m.t = 0;
      m.nob = true;
      m.hnt = 0;
      m.h = 14;
      m.v = 0;
      m.x = 292;
      m.y = 18;
      m.xr = 0;
      m.yr = 0;
      m.dir = DIR_LEFT;
      m.hdir = DIR_LEFT;
      m.chase = 0;
      m.stime = 5;
      m.monspr = 0;
      m.monspd = 1;
      m.ent.x = m.x;
      m.ent.y = m.y;
      m.ent.enabled = true;
      register(m.ent);
      nextmonster++;
      nextmontime = mongaptime;
      break;
    }
  }
}

export function doMonsters(): void {
  if (nextmontime > 0) nextmontime--;
  else {
    if (nextmonster < totalmonsters && nmononscr() < maxmononscr && isAlive() && !isBonusMode())
      createMonster();
    if (unbonusflag && nextmonster === totalmonsters && nextmontime === 0 && isAlive()) {
      unbonusflag = false;
      createBonus();
    }
  }
  for (let i = 0; i < MONSTERS; i++) {
    const m = mondat[i];
    if (!m.flag) continue;
    if (m.hnt > 10 - levof10()) {
      if (m.nob) {
        m.nob = false;
        m.hnt = 0;
      }
    }
    if (m.alive) {
      if (m.t === 0) {
        monai(i);
        if (randno(15 - levof10()) === 0 && m.nob && m.alive) monai(i);
      } else m.t--;
    } else mondie(i);
  }
}

function fieldclear(dir: number, x: number, y: number): boolean {
  switch (dir) {
    case DIR_RIGHT:
      if (x < 14 && (getfield(x + 1, y) & 0x2000) === 0)
        if ((getfield(x + 1, y) & 1) === 0 || (getfield(x, y) & 0x10) === 0) return true;
      break;
    case DIR_UP:
      if (y > 0 && (getfield(x, y - 1) & 0x2000) === 0)
        if ((getfield(x, y - 1) & 0x800) === 0 || (getfield(x, y) & 0x40) === 0) return true;
      break;
    case DIR_LEFT:
      if (x > 0 && (getfield(x - 1, y) & 0x2000) === 0)
        if ((getfield(x - 1, y) & 0x10) === 0 || (getfield(x, y) & 1) === 0) return true;
      break;
    case DIR_DOWN:
      if (y < 9 && (getfield(x, y + 1) & 0x2000) === 0)
        if ((getfield(x, y + 1) & 0x40) === 0 || (getfield(x, y) & 0x800) === 0) return true;
      break;
  }
  return false;
}

function monai(mon: number): void {
  const m = mondat[mon];
  const monox = m.x;
  const monoy = m.y;
  let dir: number;
  let mdirp1 = DIR_NONE, mdirp2 = DIR_NONE, mdirp3 = DIR_NONE, mdirp4 = DIR_NONE;

  if (m.xr === 0 && m.yr === 0) {
    // Hobbin reverts to Nobbin after its time.
    if (m.hnt > 30 + (levof10() << 1) && !m.nob) {
      m.hnt = 0;
      m.nob = true;
    }

    const dx = diggerX();
    const dy = diggerY();
    if (Math.abs(dy - m.y) > Math.abs(dx - m.x)) {
      if (dy < m.y) { mdirp1 = DIR_UP; mdirp4 = DIR_DOWN; }
      else { mdirp1 = DIR_DOWN; mdirp4 = DIR_UP; }
      if (dx < m.x) { mdirp2 = DIR_LEFT; mdirp3 = DIR_RIGHT; }
      else { mdirp2 = DIR_RIGHT; mdirp3 = DIR_LEFT; }
    } else {
      if (dx < m.x) { mdirp1 = DIR_LEFT; mdirp4 = DIR_RIGHT; }
      else { mdirp1 = DIR_RIGHT; mdirp4 = DIR_LEFT; }
      if (dy < m.y) { mdirp2 = DIR_UP; mdirp3 = DIR_DOWN; }
      else { mdirp2 = DIR_DOWN; mdirp3 = DIR_UP; }
    }

    if (isBonusMode()) {
      let t = mdirp1; mdirp1 = mdirp4; mdirp4 = t;
      t = mdirp2; mdirp2 = mdirp3; mdirp3 = t;
    }

    // Prefer not to reverse direction.
    dir = reversedir(m.dir);
    if (dir === mdirp1) { mdirp1 = mdirp2; mdirp2 = mdirp3; mdirp3 = mdirp4; mdirp4 = dir; }
    if (dir === mdirp2) { mdirp2 = mdirp3; mdirp3 = mdirp4; mdirp4 = dir; }
    if (dir === mdirp3) { mdirp3 = mdirp4; mdirp4 = dir; }

    if (randno(levof10() + 5) === 1 && levof10() < 6) {
      const t = mdirp1; mdirp1 = mdirp3; mdirp3 = t;
    }

    dir = m.dir;
    if (fieldclear(mdirp1, m.h, m.v)) dir = mdirp1;
    else if (fieldclear(mdirp2, m.h, m.v)) dir = mdirp2;
    else if (fieldclear(mdirp3, m.h, m.v)) dir = mdirp3;
    else if (fieldclear(mdirp4, m.h, m.v)) dir = mdirp4;

    if (!m.nob) dir = mdirp1; // Hobbins ignore the field

    if (m.dir !== dir) m.t++;
    m.dir = dir;
  }

  if (
    (m.x === 292 && m.dir === DIR_RIGHT) ||
    (m.x === 12 && m.dir === DIR_LEFT) ||
    (m.y === 180 && m.dir === DIR_DOWN) ||
    (m.y === 18 && m.dir === DIR_UP)
  )
    m.dir = DIR_NONE;

  if (m.dir === DIR_LEFT || m.dir === DIR_RIGHT) m.hdir = m.dir;

  if (!m.nob) eatField(m.x, m.y, m.dir);

  switch (m.dir) {
    case DIR_RIGHT: if (!m.nob) drawRightBlob(m.x, m.y); m.x += 4; break;
    case DIR_UP: if (!m.nob) drawTopBlob(m.x, m.y); m.y -= 3; break;
    case DIR_LEFT: if (!m.nob) drawLeftBlob(m.x, m.y); m.x -= 4; break;
    case DIR_DOWN: if (!m.nob) drawBottomBlob(m.x, m.y); m.y += 3; break;
  }

  if (!m.nob)
    hitEmerald(((m.x - 12) / 20) | 0, ((m.y - 18) / 18) | 0, (m.x - 12) % 20, (m.y - 18) % 18, m.dir);

  if (!isAlive()) { m.x = monox; m.y = monoy; }
  if (m.stime !== 0) { m.stime--; m.x = monox; m.y = monoy; }
  if (!m.nob && m.hnt < 100) m.hnt++;

  let push = true;
  drawMon(mon);
  const g = bcollidesFor(m.ent);
  incpenalty();

  // Collision with another monster: nudge it the other way.
  if (g.monsters.length) {
    m.t++;
    for (const oe of g.monsters) {
      const om = mondat.find((q) => q.ent === oe);
      if (om && m.dir === om.dir && om.stime === 0 && m.stime === 0) om.dir = reversedir(om.dir);
      incpenalty();
    }
  }

  // Collision with a bag.
  let bagf = false;
  for (const be of g.bags) if (bagexist(be)) { bagf = true; break; }
  if (bagf) {
    m.t++;
    mongotgold = false;
    if (m.dir === DIR_RIGHT || m.dir === DIR_LEFT) {
      push = pushbags(m.dir, g.bags);
      m.t++;
    } else if (!pushudbags(g.bags)) push = false;
    if (mongotgold) m.t = 0;
    if (!m.nob && m.hnt > 1) removebags(g.bags);
  }

  if (m.nob && g.monsters.length && isAlive()) m.hnt++;

  if (!push) {
    m.x = monox;
    m.y = monoy;
    drawMon(mon);
    incpenalty();
    if (m.nob) m.hnt++;
    if ((m.dir === DIR_UP || m.dir === DIR_DOWN) && m.nob) m.dir = reversedir(m.dir);
  }

  // Collision with Donal.
  if (g.diggers.length && isAlive()) {
    if (isBonusMode()) {
      killmon(mon);
      if (digAlive()) {
        scoreEatm(donal.msc);
        donal.msc <<= 1;
      }
      soundEatm();
    } else {
      if (digAlive()) killDigger(3, 0);
    }
  }

  m.h = ((m.x - 12) / 20) | 0;
  m.v = ((m.y - 18) / 18) | 0;
  m.xr = (m.x - 12) % 20;
  m.yr = (m.y - 18) % 18;
  m.ent.x = m.x & ~3;
  m.ent.y = m.y;
}

function mondie(mon: number): void {
  const m = mondat[mon];
  // Bag-squash death animation lands with the bags chunk; resolve to a kill.
  if (m.death === 1 || m.death === 4) {
    if (m.dtime > 0) m.dtime--;
    else {
      killmon(mon);
      scoreKill();
    }
  }
}

export function killmon(mon: number): void {
  const m = mondat[mon];
  if (m.flag) {
    m.flag = false;
    m.alive = false;
    m.ent.enabled = false;
    unregister(m.ent);
    if (isBonusMode()) totalmonsters++;
  }
}

/** A falling/dropped bag squashes monsters at or below its level. */
export function squashMonsters(group: Entity[], bagY: number): void {
  for (const e of group) {
    const m = mondat.find((q) => q.ent === e);
    if (m && m.y >= bagY) {
      m.alive = false;
      m.death = 1;
      m.dtime = 0;
    }
  }
}

/** Monsters digging up in column h get scared back down when a bag falls. */
export function checkMonScared(h: number): void {
  for (const m of mondat) if (m.h === h && m.dir === DIR_UP) m.dir = DIR_DOWN;
}

export function killMonsters(group: Entity[]): number {
  let n = 0;
  for (const e of group) {
    const idx = mondat.findIndex((q) => q.ent === e);
    if (idx >= 0) {
      killmon(idx);
      n++;
    }
  }
  return n;
}

/** Draw monster `mon` with its current Nobbin/Hobbin frame and animation. */
function drawMon(mon: number): void {
  const m = mondat[mon];
  m.monspr += m.monspd;
  if (m.monspr === 2 || m.monspr === 0) m.monspd = -m.monspd;
  if (m.monspr > 2) m.monspr = 2;
  if (m.monspr < 0) m.monspr = 0;
  let slot: number;
  if (m.nob) slot = m.monspr + 69;
  else if (m.hdir === DIR_RIGHT) slot = m.monspr + 73;
  else slot = m.monspr + 77;
  const s = sprBySlot(slot);
  if (s) blit(fb, s, m.x & ~3, m.y);
}
