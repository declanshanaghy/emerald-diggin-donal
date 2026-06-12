// Gold bags. Full physics (push / fall / break / collect / squash) is
// implemented in its own chunk; these stubs let the digger and monster code
// reference bags before that lands. With no bag entities registered yet, the
// collision groups never contain bags, so the push paths stay inert.

import { Entity } from './entities';

export function initBags(): void {}
export function doBags(): void {}

export function pushbags(_dir: number, _first: Entity[], _all: Entity[]): boolean {
  return true;
}
export function pushudbags(_first: Entity[], _all: Entity[]): boolean {
  return true;
}
export function removebags(_first: Entity[], _all: Entity[]): void {}

export function bagexist(_e: Entity): boolean {
  return true;
}
export function bagy(_e: Entity): number {
  return 0;
}
export function getbagdir(_e: Entity): number {
  return -1;
}
