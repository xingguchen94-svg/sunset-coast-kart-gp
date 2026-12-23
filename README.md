# Sunset Coast Kart GP

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xingguchen94-svg/sunset-coast-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xingguchen94-svg/sunset-coast-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entered in [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600) on [make.fun](https://make.fun).

An original pseudo-3D kart racer that plays offline in a desktop browser.
Race 7 named rivals over 3 laps on a sunset coastal circuit — harbour
straight, lighthouse sweeper, palm esses, cliff climb and a beachfront
finish. Drift through corners to charge a boost, grab item boxes for
rockets, shields, stars, bananas and boosts, and cross the finish first.

![Race](screenshots/1-race.jpg)

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. No network
requests, no build step, no dependencies.

## Controls

| Key | Action |
|---|---|
| ↑ ↓ ← → / WASD | Drive and steer |
| Shift (held, steering) | Drift — release for a boost, hold longer for a super boost |
| Space / click | Use item |
| Enter | Start / race again |
| P | Pause |
| M | Mute |

## Features

- Designed closed circuit with elevation, sweepers, esses and a hairpin
- 7 AI rivals with racing lines, rubber-banding and name plates
- Drift-boost tiers, off-road slowdown, solid roadside scenery
- 5 items with position-based odds: rocket, boost, shield, star, banana
- Lap counter, race/best-lap times, live place, minimap, speedometer
- Countdown start on a staggered grid, finish results with confetti
- Synthesised engine hum, blips and fanfare (WebAudio, no assets)

## Layout

- `game/` — the playable static game (`index.html` + `src/*.js`)
- `screenshots/` — 4 real renders of the game (cover first)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — local play-test server

## License

MIT — see `LICENSE`.
