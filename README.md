[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/astutiseksi/ember-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/astutiseksi/ember-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember Duel

A two-player fighting game for make.fun's "Make the best two-player fighting game"
bounty, built as plain static files — no library, no build step, no network request.

Two duelists meet on a sunset dojo stage: **Kira, the Ember Fist** (quick, lighter
hits) and **Bram, the Frost Guard** (slower, tougher, heavier hits). Take two rounds
to win the duel. Play it against the CPU on your own, or share one keyboard with a
friend.

## Play it

```
node serve.ts          # then open http://localhost:8080
```

- **1 Player** — press `1`: you are Kira, the CPU plays Bram.
- **2 Players** — press `2`: both fighters are human on one keyboard.
- **Enter** starts with the highlighted mode; **R** restarts a finished match.

## Controls

| Action        | Player 1 (Kira) | Player 2 (Bram) |
| ------------- | --------------- | --------------- |
| Move          | `A` / `D`       | `←` / `→`       |
| Jump          | `W`             | `↑`             |
| Crouch        | `S`             | `↓`             |
| Light attack  | `F`             | `,`             |
| Heavy attack  | `G`             | `.`             |
| Block         | hold away from the opponent (add crouch to crouch-block) | same |
| Special       | heavy attack with a full meter — a lunging flame strike | same |

Blocking turns a hit into small chip damage and a shorter stun. Landing hits,
taking hits and blocking all charge the meter under your health bar; at full
meter the heavy attack becomes the special. Rounds last 60 seconds; on time-up
the healthier fighter takes the round.

## How it is built

- `game/` — the playable game: `index.html` and ES modules under `game/src/`
  (`config.js` tuning and move data, `input.js` keyboard, `audio.js` synthesized
  WebAudio effects — no audio files, `fighters.js` the fighter state machine and
  hit resolution, `render.js` the canvas arena, fighters and HUD, `main.js` the
  match controller and CPU opponent).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun library
  (`vendor/makefun-game.ts`), printing a summary of what was handed in.
- `screenshots/` — four captures of the real game (title, mid-fight, special,
  K.O.), staged with the `?shot=` scenes listed in `shots.json`.

Run the hand-in locally:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
