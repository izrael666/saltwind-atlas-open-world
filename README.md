# saltwind-atlas-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/izrael666/saltwind-atlas-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/izrael666/saltwind-atlas-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Saltwind Atlas** — an open-world courier adventure. Cross a painted continent on foot, by pony cart and by sail: deliver parcels between fourteen named towns and landmarks, light the beacon chain from Saffron Lighthouse to White Ridge, trade goods where they are dear, and redraw the Atlas page by page. It runs from static files in a desktop browser: no build step, no downloads, no network requests, no libraries. Every pixel is canvas paths, every sound is synthesised live with WebAudio.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Requires Node.js 22.18+ only for the tiny static server (standard library only). Any static file server pointed at `game/` works just as well. To produce the make.fun handover (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

| Input | Action |
|---|---|
| `W` `A` `S` `D` / arrows | Walk (steer the cart / sailboat when aboard) |
| `SHIFT` | Sprint (drains stamina) |
| `E` / mouse click | Talk, read signposts, ring the Sunken Bell, interact |
| `F` | Board / leave the pony cart or the sailboat |
| `M` | Open the Atlas map (gold thread = your route) |
| `J` | Journal — towns, relics and pages found |
| `B` | Notice board — side deliveries priced by distance |
| `G` | Market — buy goods where they are made, sell them far away |
| `R` | Rest at an inn (restores energy, saves) |
| `P` / `ESC` | Pause |
| `N` | Mute / unmute |
| Mouse | All menus, courier/difficulty select, dialogue and buttons |

You are a courier of Port Saffron. The eight-chapter main task relays parcels across the continent and lights the beacon chain; the quest tracker, compass and minimap always show your destination and distance, and the Atlas draws the road route as a gold thread. Energy drains as you travel — roads are fast, marsh and snow are slow, and the cart and sailboat each rule their own terrain.

## Features

- **A painted continent** — 4800×3600 world pre-rendered onto an offscreen canvas: ten biomes (harbour, farmland, pine forest, marsh, dunes, steppe, canyon, heather highlands, snow ridge, mirror lake), three rivers, a harbour bay, patchwork fields, thousands of trees, and a 19-road network with wheel-ruts and plank bridges. Seeded, so `?seed=` reproduces the exact world.
- **Fourteen landmarks** — Port Saffron, Millbrook and its windmills, Reedmere Stilt Town, Dunemarket oasis, Pinehollow, Kestrel Post, Ember Bridge Town, Mirror Ferry, Heather Croft, White Ridge Beacon, Saffron Lighthouse, the Nine Sisters, the Sunken Bell and Heron Shrine, each with painted buildings, a motto and a journal entry.
- **On foot, by cart, by sail** — sprint and stamina on foot, a pony cart that flies on roads and bogs in the marsh, and a sailboat for sea, lake and rivers. Vehicles wait where you leave them and are marked on the minimap.
- **Tasks with a route** — an eight-chapter parcel-and-beacon quest chain with dialogue and rewards, notice-board side deliveries, and a Dijkstra route-finder that threads the gold route across map, minimap, compass and tracker.
- **People and trade** — 16 named townsfolk with patrols and rotating dialogue, readable signposts, and a market of 8 goods whose prices sway by day and distance.
- **A living world** — day–dusk–night cycle with stars, moon and aurora, weather that changes travel, 12 kinds of ambient wildlife, particles, fireflies and rotating beacon beams after dark.
- **Collect and complete** — 12 lore relics, 40 Atlas pages, 70 scattered coins, inn rests with save/continue, three couriers and three difficulties, and an ending screen with full journey statistics.
- **Synthesised audio** — a generative folk score that shifts by biome and time of day, plus 20 sound effects. Starts on first click/keypress; `N` mutes.
- **Screenshot modes** — `?shot=title|world|map|quest&seed=7` renders each key scene deterministically; `?test=1` runs a 31-check headless playthrough (walking, routing, quest, cart, boat, market, beacon, save/load, win) and reports the result.

## Project layout

```
game/index.html      page shell: letterboxed canvas + screen-reader status line
game/src/data.js     regions, landmarks, NPCs, quests, goods, relics, flavour text
game/src/world.js    seeded world generation + the painted continent renderer
game/src/audio.js    WebAudio generative score and sound effects
game/src/main.js     game logic, travel, quests, market, HUD, menus, shot/test modes
main.ts              make.fun handover: copies game/ + screenshots/, writes dossier.json
serve.ts             tiny static server for local play (port 8080)
vendor/makefun-game.ts  vendored make.fun dossier library (unchanged from the kit)
screenshots/         four real browser captures (title, world, map, quest)
shots.json           the screenshot queries that produced them
```

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
