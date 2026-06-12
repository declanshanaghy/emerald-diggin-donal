// Central game state, mirroring the per-player gamedat[] in the GPL main.c.

export interface PlayerData {
  level: number; // 1-based current level
  score: number;
  levdone: boolean;
}

export const state = {
  curplayer: 0,
  diggers: 1, // number of simultaneous diggers (1 for single player)
  players: [
    { level: 1, score: 0, levdone: false },
    { level: 1, score: 0, levdone: false },
  ] as PlayerData[],
  // Global frame penalty counter (drives original game speed; informational here).
  penalty: 0,
};

export function cur(): PlayerData {
  return state.players[state.curplayer];
}

export function incpenalty(): void {
  state.penalty++;
}

/** Current level number (1-based). */
export function levno(): number {
  return cur().level;
}

/** Level layout selector (main.c levplan): cycles after level 8. */
export function levplan(): number {
  let l = levno();
  if (l > 8) l = (l & 3) + 5; // 12345678, 678, (5678) ..., 5 forever
  return l;
}

/** Difficulty scalar capped at 10 (main.c levof10). */
export function levof10(): number {
  const l = levno();
  return l > 10 ? 10 : l;
}
