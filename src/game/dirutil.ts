// Direction helpers shared by Donal and the monsters.

import { DIR_RIGHT, DIR_UP, DIR_LEFT, DIR_DOWN } from '../def';

export function reversedir(dir: number): number {
  switch (dir) {
    case DIR_RIGHT: return DIR_LEFT;
    case DIR_LEFT: return DIR_RIGHT;
    case DIR_UP: return DIR_DOWN;
    case DIR_DOWN: return DIR_UP;
  }
  return dir;
}
