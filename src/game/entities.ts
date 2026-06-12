// Sprite collision system, ported from the GPL Digger Remastered sprite.c
// (collide / bcollide / bcollides). Entities carry a position, a size (width in
// 4px units like the original sprwid, height in px), and optional border insets
// (bwid/bhei) used by the "tight" bcollide test that gameplay uses.
//
// Unlike the original we don't maintain a fixed sprite-slot array; entities
// register themselves and are grouped by TYPE for the per-type collision lists
// the game logic reads (which bag to push, which monster was hit, etc.).

export const enum EType {
  Bonus = 0,
  Bag = 1,
  Monster = 2,
  Fireball = 3,
  Digger = 4,
}

export interface Entity {
  type: EType;
  x: number; // pixel x (4px aligned)
  y: number; // pixel y
  w: number; // width in 4px units (original sprwid)
  h: number; // height in px (original sprhei)
  bwid: number; // collision border inset x
  bhei: number; // collision border inset y
  enabled: boolean;
}

const registry: Entity[] = [];

export function register(e: Entity): Entity {
  registry.push(e);
  return e;
}

export function unregister(e: Entity): void {
  const i = registry.indexOf(e);
  if (i >= 0) registry.splice(i, 1);
}

/** Tight collision test with border insets (sprite.c bcollide). */
export function bcollide(a: Entity, b: Entity): boolean {
  if (a.x >= b.x) {
    if (a.x + a.bwid > (b.w << 2) + b.x - b.bwid - 1) return false;
  } else {
    if (b.x + b.bwid > (a.w << 2) + a.x - a.bwid - 1) return false;
  }
  if (a.y >= b.y) {
    if (a.y + a.bhei <= b.h + b.y - b.bhei - 1) return true;
    return false;
  }
  if (b.y + b.bhei <= a.h + a.y - a.bhei - 1) return true;
  return false;
}

/** Loose collision test, no border (sprite.c collide). */
export function collide(a: Entity, b: Entity): boolean {
  if (a.x >= b.x) {
    if (a.x > (b.w << 2) + b.x - 1) return false;
  } else {
    if (b.x > (a.w << 2) + a.x - 1) return false;
  }
  if (a.y >= b.y) {
    if (a.y <= b.h + b.y - 1) return true;
    return false;
  }
  if (b.y <= a.h + a.y - 1) return true;
  return false;
}

export interface CollisionGroups {
  bonus: Entity[];
  bags: Entity[];
  monsters: Entity[];
  fireballs: Entity[];
  diggers: Entity[];
}

const TYPE_KEYS: (keyof CollisionGroups)[] = ['bonus', 'bags', 'monsters', 'fireballs', 'diggers'];

/** All enabled entities (by type) that tight-collide with `self` (bcollides). */
export function bcollidesFor(self: Entity): CollisionGroups {
  const groups: CollisionGroups = { bonus: [], bags: [], monsters: [], fireballs: [], diggers: [] };
  for (const e of registry) {
    if (e === self || !e.enabled) continue;
    if (bcollide(self, e)) groups[TYPE_KEYS[e.type]].push(e);
  }
  return groups;
}
