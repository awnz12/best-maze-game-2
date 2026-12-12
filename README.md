# best-maze-game-2

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/awnz12/best-maze-game-2/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/awnz12/best-maze-game-2/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Tideglass Labyrinth — chart the drowned maze

A complete, original maze game that plays offline in a desktop browser from
static files. No build step, no library, no network request: open
`game/index.html` and dive.

You are a chart-diver in a brass helmet, swimming a sunken labyrinth that
grows fresh from a seed on every run. The maze is yours to see, the exit gate
is marked from the first second — but it stays sealed until you gather the
**three tide shards** hidden in far dead ends. The chart on the right fills
in only where you have actually swum, so the map is earned, not given.
Undertow wisps patrol the corridors; a touch costs a heart and five seconds.

Every run is **timed and counted**: time, steps, shards, depth, charted
percent and score stay on screen from the first stroke to the final grade.

## How to play

- **WASD / arrow keys** swim; **click a corridor** and the diver paths there
  through the maze (BFS), charting as they go.
- **Shift** dashes (stamina bar), **F** fires a flare that inks a wide circle
  of the chart (3 per depth), **P** pauses, **R** starts a new seed, **M** mutes.
- Escape all **three depths** — the Sunken Steps, the Coral Galleries, and
  the Bell Vault — each bigger, differently lit, and patrolled by more wisps.
- The EXIT beacon at the screen edge always points at the marked gate.
- Finish for a grade (S/A/B/C) from your time, steps, shards and hearts.

Sound is synthesized live with WebAudio (sonar shard pings, a gate bell, wisp
stings) — there are no audio or image files; every pixel is drawn with code.

## Run it

```sh
# play: open game/index.html in desktop Chrome, or serve the folder
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080

# hand in (what the make.fun grader runs): copies game/ + screenshots/
# to the output directory and writes dossier.json, byte-identically
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, taken from its
deterministic `?shot=cover|play|deep|win` states (fixed seed 7).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
