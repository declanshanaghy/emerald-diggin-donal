// Small PRNG for monster AI jitter. The original uses a deterministic generator
// for demo playback (which we don't reproduce); for live play any decent RNG
// gives the same feel.

let seed = 0x1a2b3c4d;

export function seedRng(s: number): void {
  seed = s >>> 0 || 1;
}

/** Random integer in [0, n). Returns 0 for n <= 0 (matches original guards). */
export function randno(n: number): number {
  if (n <= 0) return 0;
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return seed % n;
}
