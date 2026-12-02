# Sunset Ridge Rush

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Diamondpeter/racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Diamondpeter/racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down arcade circuit racer for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).
It runs in a desktop browser from static files with no network request,
played with keyboard and mouse. An original game: its own track, cars,
names and art, drawn entirely in code.

## The game

**Sunset Ridge Rush** — six cars, three laps around the Sunset Ridge
Circuit, a winding loop with a hairpin, a fast S-section and two long
straights. Out-brake the pack, ride the blue boost pads, mind the oil
slicks on the back straight, and don't get bounced by the tyre stacks.
First across the line after lap 3 wins the Grand Prix.

- A track you can recognise from one screenshot, a car on it, a lap
  counter, a live speed readout, a race position, lap timers and a
  finish line that means something (chequered, and it ends the race).
- Five rival drivers with their own colours, numbers and skill, who
  brake for corners and rubber-band gently so the field stays close.
- Drift physics: throw the car into a corner and the tail steps out,
  leaving skid marks. Grass drags, oil steals grip, boost pads surge.
- Countdown start, engine and skid sounds synthesized live with Web
  Audio (no audio files), a minimap, and a results screen with your
  position, total time and best lap.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Enter | Start race |
| R | Restart |
| P | Autopilot (watch the car drive itself) |
| M | Mute / unmute |

Mouse: click **Start race** or **Watch demo** on the title screen,
**Race again** on the results screen.

## Play it

Serve `game/` with any static server and open `index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in desktop Chrome. No build step,
no network requests, no assets to download.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/index.html`, `game/style.css` — the page and its interface.
- `game/src/config.js` — the circuit, the cars and the tuning.
- `game/src/track.js` — the spline racing line and track geometry.
- `game/src/car.js` — arcade car physics (throttle, steering, drift).
- `game/src/rivals.js` — the five AI drivers.
- `game/src/audio.js` — synthesized engine, skid and fanfare sounds.
- `game/src/render.js` — all canvas drawing, cars and minimap.
- `game/src/main.js` — the race: states, input, HUD, laps, camera.
- `screenshots/` — real renders of the running game.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
