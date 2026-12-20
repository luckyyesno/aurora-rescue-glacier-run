# aurora-rescue-glacier-run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/luckyyesno/aurora-rescue-glacier-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/luckyyesno/aurora-rescue-glacier-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Aurora Rescue: Glacier Run** — a polar-night flight game in one static
page. Three climbers are stranded on glacier benches under the aurora.
You fly a red ski plane out of the ice runway, find each camp by its
beacon pillar and flare, hold a low slow pass while the winch hauls the
climber up, then land back on the frozen fjord before fuel or hull
runs out.

- Chase and cockpit cameras, banked turns, stall, terrain and ice-spire
  hazards, rough snow landings, fuel and hull that make the sortie a
  series of decisions.
- Lit instrument HUD: compass tape with target bug, airspeed and
  altitude tapes, attitude ball, vertical speed, height above snow,
  mission card and a glacier-valley minimap.
- Software-rendered 3D polar night (heightfield glacier fjord, aurora
  curtains, stars, pine forest, cabins, ice spires, beacon pillars)
  with canvas paths only — no images, no libraries, no network
  requests. Synthesised radial engine, slipstream wind and rescue
  chimes.
- Keyboard and mouse: W/S throttle, arrows to climb, descend and bank,
  hold the mouse to steer, hold E to winch, Space searchlight,
  C camera, P pause, M mute, R restart.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
# hand-in dossier (what the grader runs):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/world.js` (glacier valley, camps, props),
`render.js` (software 3D sky, terrain, plane), `hud.js` (instruments
and screens), `audio.js` (synthesised sound), `main.js` (flight model,
winch rescue rules, game loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
