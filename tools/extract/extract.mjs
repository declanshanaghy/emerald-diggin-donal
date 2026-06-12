// Asset extractor for Emerald Diggin' Donal.
//
// Reads the GPL "Digger Remastered" reference source in reference/digger-jenner/
// and regenerates src/assets/{sprites,font,levels,music}.ts. All sprite/font
// pixel data, level layouts and music note-tables are DERIVED from that source
// (parsed straight out of the C, so the result is reproducible and faithful).
//
// Run with:  npm run extract
//
// Sprite/font binary format is CHARDES: 1 byte per pixel, laid out in 32x32
// blocks (1024 bytes each), no headers. The colour mapping mirrors mkgc()/mkga()
// in the reference's mkg.c.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..', '..');
const REF = join(ROOT, 'reference', 'digger-jenner');
const OUT = join(ROOT, 'src', 'assets');

const TRANSPARENT = 255;
// ccol[v & 7] in mkg.c: source byte -> 2-bit CGA colour index.
const ccol = [0, 0, 1, 0, 2, 0, 3, 0];

function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

// Pull the brace body of a named C array declaration, e.g. `int heights[]={...}`.
function arrayBody(src, declRe) {
  const m = src.match(declRe);
  if (!m) throw new Error(`array not found: ${declRe}`);
  const start = src.indexOf('{', m.index);
  // find matching close brace
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start + 1, i);
    }
  }
  throw new Error(`unterminated array: ${declRe}`);
}

function parseInts(body) {
  return stripComments(body)
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .map((t) => (t.startsWith('0x') || t.startsWith('0X') ? parseInt(t, 16) : parseInt(t, 10)));
}

function parseStrings(body) {
  const out = [];
  const re = /"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    // Unescape the few escapes C-level strings might carry (none expected in levels).
    out.push(m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
  }
  return out;
}

function b64(bytes) {
  return Buffer.from(bytes).toString('base64');
}

// ---------------------------------------------------------------------------
// Sprites (cga.spr via mkgc layout)
// ---------------------------------------------------------------------------
function extractSprites() {
  const mkg = readFileSync(join(REF, 'mkg.c'), 'utf8');
  const gnames = parseStrings(arrayBody(mkg, /char\s*\*\s*gnames\s*\[\s*\]\s*=/));
  const heights = parseInts(arrayBody(mkg, /int\s+heights\s*\[\s*\]\s*=/));
  const widths = parseInts(arrayBody(mkg, /int\s+widths\s*\[\s*\]\s*=/));
  const nspr = gnames.length;
  if (heights.length !== nspr || widths.length !== nspr) {
    throw new Error(`sprite metadata length mismatch: ${nspr}/${heights.length}/${widths.length}`);
  }

  const spr = readFileSync(join(REF, 'cga.spr'));
  const sprites = [];
  const index = {};
  for (let i = 0; i < nspr; i++) {
    const w = widths[i] * 4;
    const h = heights[i];
    const base = i * 1024;
    const data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let c = 0; c < w; c++) {
        const v = spr[base + y * 32 + c];
        data[y * w + c] = (v & 7) === 7 ? TRANSPARENT : ccol[v & 7];
      }
    }
    index[gnames[i]] = i;
    sprites.push({ name: gnames[i], w, h, data: b64(data) });
  }

  // Parse cgatable[] (slot -> data/mask sprite pairs). Game logic references
  // sprites by these slot numbers, so build slot -> data sprite name. The
  // "zero60" blank maps to null (draw nothing).
  const tStart = mkg.indexOf('{', mkg.indexOf('cgatable[]='));
  const tEnd = mkg.indexOf('};', tStart);
  const tableSrc = mkg.slice(tStart + 1, tEnd);
  const tokens = [...tableSrc.matchAll(/cga([A-Za-z0-9]+)/g)].map((m) => m[1]);
  const slots = [];
  for (let k = 0; k < tokens.length; k += 2) {
    const name = tokens[k];
    slots.push(name === 'zero60' ? null : name);
  }

  return { sprites, index, slots };
}

// ---------------------------------------------------------------------------
// Font (cgatext.spr via mkga layout): 12x12 monochrome glyphs.
// clist maps glyph order -> character.
// ---------------------------------------------------------------------------
function extractFont() {
  const mkg = readFileSync(join(REF, 'mkg.c'), 'utf8');
  const clistMatch = mkg.match(/char\s+clist\s*\[\s*\]\s*=\s*"((?:[^"\\]|\\.)*)"/);
  if (!clistMatch) throw new Error('clist not found');
  const clist = clistMatch[1];

  const spr = readFileSync(join(REF, 'cgatext.spr'));
  const glyphs = [];
  for (let i = 0; i < clist.length; i++) {
    const base = i * 1024;
    const data = new Uint8Array(12 * 12);
    for (let y = 0; y < 12; y++) {
      for (let c = 0; c < 12; c++) {
        data[y * 12 + c] = spr[base + y * 32 + c] !== 0 ? 1 : 0;
      }
    }
    glyphs.push(b64(data));
  }
  return { clist, glyphs, w: 12, h: 12 };
}

// ---------------------------------------------------------------------------
// Levels (main.c leveldat): 8 levels x 10 rows x 15 cols.
// Legend: S=start, H=horizontal tunnel, V=vertical tunnel, C=emerald,
//         B=gold bag, space=earth.
// ---------------------------------------------------------------------------
function extractLevels() {
  const main = readFileSync(join(REF, 'main.c'), 'utf8');
  const rows = parseStrings(arrayBody(main, /Sint3\s+leveldat\s*\[\s*8\s*\]\s*\[[^\]]*\]\s*\[[^\]]*\]\s*=/));
  if (rows.length !== 80) throw new Error(`expected 80 level rows, got ${rows.length}`);
  const levels = [];
  for (let l = 0; l < 8; l++) {
    levels.push(rows.slice(l * 10, l * 10 + 10));
  }
  // sanity: each row 15 wide
  for (const lv of levels) for (const r of lv) if (r.length !== 15) throw new Error(`bad row width: "${r}"`);
  return levels;
}

// ---------------------------------------------------------------------------
// Music (sound.c): PIT-divisor note tables.
//   newlevjingle: flat list of divisors, fixed duration.
//   emfreqs:      emerald-pickup octave divisors.
//   bonusjingle/backgjingle/dirge: (divisor, duration) pairs, 0x7d64 sentinel.
// Frequency(Hz) = PIT_CLOCK / divisor.
// ---------------------------------------------------------------------------
function extractMusic() {
  const snd = readFileSync(join(REF, 'sound.c'), 'utf8');
  const grab = (re) => parseInts(arrayBody(snd, re));
  return {
    PIT_CLOCK: 1193180,
    newlevjingle: grab(/Sint4\s+newlevjingle\s*\[[^\]]*\]\s*=/),
    emfreqs: grab(/Sint4\s+emfreqs\s*\[[^\]]*\]\s*=/),
    bonusjingle: grab(/Sint4\s+bonusjingle\s*\[[^\]]*\]\s*=/),
    backgjingle: grab(/Sint4\s+backgjingle\s*\[[^\]]*\]\s*=/),
    dirge: grab(/Sint4\s+dirge\s*\[[^\]]*\]\s*=/),
  };
}

// ---------------------------------------------------------------------------

const banner = `// GENERATED by tools/extract/extract.mjs from the GPL Digger Remastered
// reference source. Do not edit by hand — run \`npm run extract\` to regenerate.
`;

function writeSprites({ sprites, index, slots }) {
  const body =
    banner +
    `\nexport interface SpriteData { name: string; w: number; h: number; data: string }\n` +
    `\n// Pixel data is base64; each decoded byte is a CGA colour index 0-3, or 255 for transparent.\n` +
    `export const sprites: SpriteData[] = ${JSON.stringify(sprites)};\n` +
    `\nexport const spriteIndex: Record<string, number> = ${JSON.stringify(index, null, 0)};\n` +
    `\n// cgatable: game-logic sprite slot -> data sprite name (null = blank).\n` +
    `export const spriteSlots: (string | null)[] = ${JSON.stringify(slots)};\n`;
  writeFileSync(join(OUT, 'sprites.ts'), body);
  return sprites.length;
}

function writeFont(font) {
  const body =
    banner +
    `\n// 12x12 monochrome glyphs (base64, 1 byte per pixel: 0 or 1).\n` +
    `// clist[i] is the character drawn by glyph i.\n` +
    `export const font = ${JSON.stringify(font)} as { clist: string; glyphs: string[]; w: number; h: number };\n`;
  writeFileSync(join(OUT, 'font.ts'), body);
  return font.glyphs.length;
}

function writeLevels(levels) {
  const body =
    banner +
    `\n// 8 levels, each 10 rows of 15 chars.\n` +
    `// S=start  H=horizontal tunnel  V=vertical tunnel  C=emerald  B=gold bag  ' '=earth\n` +
    `export const levels: string[][] = ${JSON.stringify(levels, null, 0)};\n`;
  writeFileSync(join(OUT, 'levels.ts'), body);
  return levels.length;
}

function writeMusic(music) {
  const body =
    banner +
    `\n// PIT-divisor note tables. Frequency(Hz) = PIT_CLOCK / divisor.\n` +
    `export const music = ${JSON.stringify(music)};\n`;
  writeFileSync(join(OUT, 'music.ts'), body);
  return Object.keys(music).length;
}

const sprites = extractSprites();
const font = extractFont();
const levels = extractLevels();
const music = extractMusic();

const ns = writeSprites(sprites);
const nf = writeFont(font);
const nl = writeLevels(levels);
writeMusic(music);

console.log(`extracted: ${ns} sprites, ${nf} font glyphs ("${font.clist}"), ${nl} levels`);
console.log(
  `music: newlevjingle=${music.newlevjingle.length}, emfreqs=${music.emfreqs.length}, ` +
    `bonusjingle=${music.bonusjingle.length}, backgjingle=${music.backgjingle.length}, dirge=${music.dirge.length}`
);
