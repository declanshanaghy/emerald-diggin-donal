// Persistent high-score table (10 entries), modelled on the GPL Digger
// Remastered scores.c but stored in localStorage. A score qualifies if it beats
// the lowest entry; new entries are inserted in rank order with 3-char initials.

export interface HiScore {
  init: string; // 3 characters
  score: number;
}

const STORAGE_KEY = 'emerald-diggin-donal.scores';
const SIZE = 10;

const DEFAULT_TABLE: HiScore[] = [
  { init: 'DON', score: 10000 },
  { init: 'DON', score: 8000 },
  { init: 'EMR', score: 6000 },
  { init: 'DIG', score: 5000 },
  { init: 'CGA', score: 4000 },
  { init: 'AJ.', score: 3000 },
  { init: 'WIN', score: 2000 },
  { init: '198', score: 1500 },
  { init: '. .', score: 1000 },
  { init: '...', score: 500 },
];

let table: HiScore[] = [];

export function loadScores(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HiScore[];
      if (Array.isArray(parsed) && parsed.length === SIZE) {
        table = parsed.map((e) => ({ init: String(e.init).slice(0, 3), score: e.score | 0 }));
        return;
      }
    }
  } catch {
    /* fall through to default */
  }
  table = DEFAULT_TABLE.map((e) => ({ ...e }));
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(table));
  } catch {
    /* ignore quota / privacy-mode errors */
  }
}

export function getTable(): HiScore[] {
  if (table.length === 0) loadScores();
  return table;
}

export function topScore(): number {
  return getTable()[0].score;
}

/** True if `score` makes the table (beats the lowest entry). */
export function qualifies(score: number): boolean {
  return score > getTable()[SIZE - 1].score;
}

/** Insert a new high score in rank order, dropping the lowest, and persist. */
export function insertScore(init: string, score: number): void {
  getTable();
  table.push({ init: (init + '...').slice(0, 3), score });
  table.sort((a, b) => b.score - a.score);
  table = table.slice(0, SIZE);
  save();
}
