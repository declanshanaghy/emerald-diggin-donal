// Donal's likeness as a CGA pixel portrait, drawn from the reference photo:
// a friendly older gentleman with silver-white hair, glasses, and a blue shirt.
// Mapped to CGA palette 0: hair -> 3 (bright), face -> 2, glasses -> 0 (black
// frames), shirt -> 1 (the closest cool colour to blue).
//
// Legend: ' ' transparent, '.' black(0)/glasses, 'g' shirt(1), 'R' face(2),
//         'Y' hair(3).

const ART = [
  '      YYYYYYYY      ',
  '    YYYYYYYYYYYY    ',
  '   YYYYYYYYYYYYYY   ',
  '  YYYYYYYYYYYYYYYY  ',
  '  YYYYYYYYYYYYYYYY  ',
  '  YYYRRRRRRRRRRYYY  ',
  '  YYRRRRRRRRRRRRYY  ',
  '  YR..R..RR..R..RY  ',
  '  YR.RR.RRR.RR.R.Y  ',
  '  YR..R..RR..R..RY  ',
  '  YRRRRRRRRRRRRRRY  ',
  '  YRRRRRRRRRRRRRRY  ',
  '   YRRRRR..RRRRRY   ',
  '   YRRRRRRRRRRRRY   ',
  '   YRRR.RRRR.RRRY   ',
  '    YRR.RRRR.RRY    ',
  '    YRRR....RRRY    ',
  '     RRRRRRRRRR     ',
  '     gggggggggg     ',
  '   gggggggggggggg   ',
  '  gggggg.gg.gggggg  ',
  '  gggggggggggggggg  ',
];

const COLOR: Record<string, number> = { '.': 0, g: 1, R: 2, Y: 3 };

export const DONAL_W = ART[0].length;
export const DONAL_H = ART.length;

/** Decoded portrait: -1 = transparent, else CGA colour index. */
export const DONAL_PIX: Int8Array = (() => {
  const out = new Int8Array(DONAL_W * DONAL_H).fill(-1);
  for (let y = 0; y < DONAL_H; y++) {
    for (let x = 0; x < ART[y].length; x++) {
      const c = ART[y][x];
      if (c !== ' ') out[y * DONAL_W + x] = COLOR[c];
    }
  }
  return out;
})();
