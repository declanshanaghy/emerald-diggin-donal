# Emerald Diggin' Donal 💚

A faithful web clone of **Digger** (Windmill Software, 1983). **Donal** digs tunnels,
dodges Nobbins and Hobbins, drops gold bags on his enemies, and collects **emeralds** —
his goal in life is to dig the most emeralds ever and beat his high score.

Play it: https://declanshanaghy.github.io/emerald-diggin-donal/

## Fidelity

The game is written from scratch in TypeScript, but its **sprites, level layouts, music
note-tables, and sound effects are derived from the GPL _Digger Remastered_ source** by
Andrew Jenner (reverse-engineered from the 1983 original). Gameplay aims to match the
original behaviour, rendered in the authentic **CGA 4-colour** look at 320×200.

Deviations from the original, by design:

- The hero is **Donal** — pixel-arted from a real likeness (white hair, glasses, blue shirt).
- The title screen says **Emerald Diggin' Donal**.

## Controls

- **Arrow keys / WASD** — move
- **Space / F1** — fire
- On touch devices: **swipe** to move, **tap** to fire.

## Development

```sh
npm install
npm run dev       # local dev server
npm run build     # type-check + production build
npm run extract   # regenerate src/assets/* from the GPL reference source
```

The GPL reference source lives in `reference/digger-jenner/` (downloaded from
<http://www.digger.org/>, file `digsrc.zip`). `npm run extract` parses it into
`src/assets/*` so the derived data is reproducible, not hand-edited.

## Credits & License

- Original game **Digger**: Windmill Software (1983). Portions Copyright © 1983 Windmill
  Software Inc.
- **Digger Remastered** by Andrew Jenner (<http://www.digger.org/>), Copyright © 1998–2004,
  produced with permission of Rob Sleath — the GPL source this clone's assets derive from.
- This project is licensed under the **GNU GPL v2** (see [LICENSE](LICENSE)).
- **Non-commercial:** per Windmill Software's terms on the original source, no money may be
  made from Digger-derived works without their permission. This is a personal, non-commercial
  fan project.
