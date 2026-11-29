# Toppleworks — the crash-test sandbox

![cover](screenshots/1-title.jpg)

A 2D physics sandbox for [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — build
it up, knock it down, flip gravity, and do it all over again.

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tqphuong/physics-sandbox-toppleworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tqphuong/physics-sandbox-toppleworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built with my agent on make.fun: https://make.fun/r/3ccwy03x

## What it is

Toppleworks is a rigid-body physics playground on a 1280×720 canvas. The yard
starts with a six-storey tower and a pyramid of crates already standing. From
there it is yours: spawn crates, planks, steel blocks, rubber balls, iron
bowling balls and glass panes; grab parts and throw them; plant bombs with a
burning fuse; flip gravity and watch the whole yard fall upward; or hit one
button and get a tower, a pyramid, a domino run, or a car sitting on a launch
ramp.

## Features

- **An engine written for this game** (`game/src/physics.js`): boxes and
  circles, sequential-impulse solving with 30 passes per step, a contact skin
  so exactly-touching stacks rest instead of jittering apart, two contact
  points per face contact, restitution only on real impacts, Coulomb
  friction, and sleeping bodies — so a tower you build still stands a minute
  later.
- **Tools**: spawn six part kinds, grab and throw with a spring, drag-erase,
  bombs with a 0.75 s fuse and a radial blast, gravity flip, pause, clear.
- **One-click builds**: tower, pyramid, domino run, and a car with a launch
  ramp.
- **Synthesized sound**: spawn pops, wooden thocks on hard impacts, a deep
  bomb boom, and a flip sweep — all WebAudio, no audio files.
- **A painted yard**: sky gradient, drifting clouds, a distant skyline, a
  tower-crane silhouette, and a hazard-striped ground slab.

## How to play

Serve it locally and open it in a browser:

```sh
node serve.ts --port 8080
# then open http://localhost:8080
```

Click anywhere to dismiss the title card. Pick a tool from the toolbar on the
left, then click (or drag) in the yard. Keys: **Space** pause, **G** flip
gravity, **C** clear the yard.

## How the entry is laid out

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`. Run it with
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
- `serve.ts` — a tiny static server for local play.
- `game/index.html` — the page shell (1280×720 canvas).
- `game/src/` — the game, plain ES modules: `config.js` (view and materials),
  `physics.js` (the engine), `parts.js` (spawners and builds), `audio.js`
  (synth sounds), `input.js` (pointer and keys), `render.js` (all drawing),
  `shots.js` (the four staged screenshot scenes), `main.js` (the loop).
- `screenshots/` — four JPEGs taken with Puppeteer: the title card, a tower
  under fire, a bomb mid-collapse, and the car airborne off its ramp.
- `vendor/makefun-game.ts` — the make.fun dossier library, as shipped in the
  kit.

## License

MIT — see `LICENSE`.
