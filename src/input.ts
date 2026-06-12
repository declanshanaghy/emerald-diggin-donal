// Keyboard and touch input, porting the direction model from the GPL
// Digger Remastered input.c (readdir/getdir): the most-recently-pressed
// direction wins, falling back to another still-held direction when it is
// released. Fire is edge-triggered and consumed on read.
//
// Player 1: arrow keys or WASD to move, Space / F1 to fire.
// Player 2: (reserved for the two-player chunk).

import { DIR_NONE, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from './def';

interface PlayerInput {
  held: { u: boolean; d: boolean; l: boolean; r: boolean };
  o: { u: boolean; d: boolean; l: boolean; r: boolean };
  staticdir: number;
  dynamicdir: number;
  keydir: number;
  firepflag: boolean;
}

function blank(): PlayerInput {
  return {
    held: { u: false, d: false, l: false, r: false },
    o: { u: false, d: false, l: false, r: false },
    staticdir: DIR_NONE,
    dynamicdir: DIR_NONE,
    keydir: DIR_NONE,
    firepflag: false,
  };
}

const players: PlayerInput[] = [blank(), blank()];

/** Recompute keydir for player n from current key state (input.c readdir). */
export function readdir(n: number): void {
  const p = players[n];
  const { held, o } = p;
  const u = held.u,
    d = held.d,
    l = held.l,
    r = held.r;
  if (u && !o.u) p.staticdir = p.dynamicdir = DIR_UP;
  if (d && !o.d) p.staticdir = p.dynamicdir = DIR_DOWN;
  if (l && !o.l) p.staticdir = p.dynamicdir = DIR_LEFT;
  if (r && !o.r) p.staticdir = p.dynamicdir = DIR_RIGHT;
  if (
    (o.u && !u && p.dynamicdir === DIR_UP) ||
    (o.d && !d && p.dynamicdir === DIR_DOWN) ||
    (o.l && !l && p.dynamicdir === DIR_LEFT) ||
    (o.r && !r && p.dynamicdir === DIR_RIGHT)
  ) {
    p.dynamicdir = DIR_NONE;
    if (u) p.dynamicdir = p.staticdir = DIR_UP;
    if (d) p.dynamicdir = p.staticdir = DIR_DOWN;
    if (l) p.dynamicdir = p.staticdir = DIR_LEFT;
    if (r) p.dynamicdir = p.staticdir = DIR_RIGHT;
  }
  o.u = u;
  o.d = d;
  o.l = l;
  o.r = r;
  p.keydir = p.staticdir;
  if (p.dynamicdir !== DIR_NONE) p.keydir = p.dynamicdir;
  p.staticdir = DIR_NONE;
}

export function getdir(n: number): number {
  return players[n].keydir;
}

// "Any key" edge (for the title screen) and a typed-character queue (initials).
let anyKey = false;
const typed: string[] = [];

export function consumeAnyKey(): boolean {
  const a = anyKey;
  anyKey = false;
  return a;
}
export function consumeTyped(): string | null {
  return typed.length ? typed.shift()! : null;
}
function pushTyped(e: KeyboardEvent): void {
  anyKey = true;
  if (/^[a-zA-Z0-9. ]$/.test(e.key)) typed.push(e.key.toUpperCase());
  else if (e.key === 'Backspace') typed.push('\b');
  else if (e.key === 'Enter') typed.push('\n');
}

/** Read-and-consume the fire-pressed edge for player n. */
export function getfirepflag(n: number): boolean {
  const f = players[n].firepflag;
  players[n].firepflag = false;
  return f;
}

// ---- Keyboard wiring -----------------------------------------------------

const KEYMAP: Record<string, { n: number; key: 'u' | 'd' | 'l' | 'r' | 'fire' }> = {
  ArrowUp: { n: 0, key: 'u' },
  ArrowDown: { n: 0, key: 'd' },
  ArrowLeft: { n: 0, key: 'l' },
  ArrowRight: { n: 0, key: 'r' },
  KeyW: { n: 0, key: 'u' },
  KeyS: { n: 0, key: 'd' },
  KeyA: { n: 0, key: 'l' },
  KeyD: { n: 0, key: 'r' },
  Space: { n: 0, key: 'fire' },
  F1: { n: 0, key: 'fire' },
  ControlLeft: { n: 0, key: 'fire' },
};

// Called when the user first interacts (used to unlock WebAudio elsewhere).
export type InteractionHook = () => void;
let interactionHook: InteractionHook | null = null;
export function onFirstInteraction(h: InteractionHook): void {
  interactionHook = h;
}
function fireInteraction(): void {
  if (interactionHook) {
    interactionHook();
    interactionHook = null;
  }
}

function setHeld(n: number, key: 'u' | 'd' | 'l' | 'r', down: boolean): void {
  players[n].held[key] = down;
}

export function initInput(): void {
  window.addEventListener('keydown', (e) => {
    if (!e.repeat) pushTyped(e);
    const m = KEYMAP[e.code];
    if (!m) {
      fireInteraction();
      return;
    }
    e.preventDefault();
    fireInteraction();
    if (m.key === 'fire') {
      if (!e.repeat) players[m.n].firepflag = true;
    } else {
      setHeld(m.n, m.key, true);
    }
  });
  window.addEventListener('keyup', (e) => {
    const m = KEYMAP[e.code];
    if (!m || m.key === 'fire') return;
    e.preventDefault();
    setHeld(m.n, m.key, false);
  });
  initTouch();
}

// ---- Touch (swipe to move, tap to fire) ----------------------------------

function initTouch(): void {
  let sx = 0,
    sy = 0,
    moved = false;
  const THRESH = 16;
  const clearDirs = () => {
    const h = players[0].held;
    h.u = h.d = h.l = h.r = false;
  };
  window.addEventListener(
    'touchstart',
    (e) => {
      fireInteraction();
      anyKey = true;
      const t = e.changedTouches[0];
      sx = t.clientX;
      sy = t.clientY;
      moved = false;
    },
    { passive: false }
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) < THRESH && Math.abs(dy) < THRESH) return;
      moved = true;
      clearDirs();
      const h = players[0].held;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) h.r = true;
        else h.l = true;
      } else {
        if (dy > 0) h.d = true;
        else h.u = true;
      }
    },
    { passive: false }
  );
  window.addEventListener(
    'touchend',
    (e) => {
      e.preventDefault();
      clearDirs();
      if (!moved) players[0].firepflag = true; // tap = fire
    },
    { passive: false }
  );
}
