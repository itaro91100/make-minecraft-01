# BLOCKVERSE: Chaos Dimension

[![BLOCKVERSE on make.fun](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![BLOCKVERSE rank](https://make.fun/badge/make-minecraft-01/itaro91100/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![BLOCKVERSE reward](https://make.fun/badge/make-minecraft-01/itaro91100/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

**BLOCKVERSE: Chaos Dimension** is a first-person voxel sandbox where the dimension rewrites itself
while you play. Mine, build, fight and survive the storm that is already starting: meteors crater the
ground and leave star-metal, gravity flips, water climbs, blocks mutate, the sun goes out, and a
three-phase Chaos King waits at the end of it all.

One seed grows the whole dimension — ten surface regions, cave hollows, floating Skyfall Isles, six
bosses and five trials. Everything you see and hear is painted or synthesized by the game at runtime.

![BLOCKVERSE: Chaos Dimension title screen](screenshots/1-title.jpg)

## The twist: a world with opinions

BLOCKVERSE: Chaos Dimension runs on a live chaos clock. Between storms the dimension is calm; then a
warning drops, the countdown starts, and the rules change under your feet. Every event carries its own
objective, timer and reward, and some events fuse into combo storms:

| Storm | What it does to the dimension |
| --- | --- |
| Meteor Apocalypse | The sky falls in; craters leave minable star-metal. |
| Gravity Flip | Down becomes up; you fall onto the underside of the isles. |
| Tsunami Disaster | Water climbs the terrain and keeps climbing. |
| Chaos Dragon | A dragon takes the sky and hunts from above. |
| Dimension Rift | Portals tear open and spill riftlings. |
| World Collapse | Blocks crumble at the edges of everything you built. |
| Lava Rain / Flood Survival | Molten or rising water; the ground stops being a floor. |
| Time Freeze / Darkness Night | The clock stalls, or the light goes out entirely. |
| Block Mutation / Alien Invasion | Familiar blocks become something else; something else becomes hostile. |
| Treasure Storm / Sky Island Race / Boss Raid / Chaos Fusion | Loot, altitude, a boss, or all of it at once. |
| Seedbloom | A seed you plant grows — sprout, sapling, crystal tree — into minable blocks. |
| Crumbling Sky Isles | A floating isle falls away at its rim while you build outward or fall. |

Combo storms — **Starfall Collapse**, **Drowned Horde**, **Night Terror**, **Molten Ruin**,
**Invasion Gate**, **Living Ruin** — pair two events and double the trouble.

## What you can do

- **Mine and build** in a seeded voxel world: break and place blocks, sprint, jump, take fall damage,
  and leave your edits in localStorage.
- **Explore ten biomes** — Verdant Hollow, Sunscar Dunes, Frostpeak Reach, Emberfall Wastes, Fungal
  Marsh, Crystal Caverns, Obsidian Spires, Aurora Tundra, Chaos Scar and the Skyfall Isles.
- **Fight six bosses** — Inferno Dragon, Void Titan, Ancient Golem, Storm Serpent, Shadow Beast and
  **THE CHAOS KING** — plus riftlings, shades, brutes and flying wraiths. Companion **BOT**s are
  labelled and offline; there is no networking.
- **Grow a character** with health, stamina, hunger, XP, levels, a hotbar and pack, six crafting
  recipes, daily missions, achievements and five classes with one ability each: Warrior, Mage,
  Archer, Engineer, Explorer.
- **Run five trials** on a sky platform: Parkour Race, Zombie Defense, Treasure Hunt, Sky Island
  Survival and Block Battle.
- **Feel it** — every texture is painted in code, every sound and note of music is synthesized with
  WebAudio, and the game makes no network request at runtime.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
node serve.ts --port 8123
```

Then open the printed URL in a desktop browser. WASD to move, mouse to look, hold LMB to mine, RMB to
place, `1-9`/wheel for the hotbar, `E` for your class ability, `B` at the altar to summon a boss,
`Tab` for the codex, `R` to save and `Esc` to pause.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory (default `/output`), validates
every screenshot against the 256 KiB / 1280 px / 480 px limits and cross-checks `shots.json`, writes
`dossier.json` with make.fun's `buildDossier`, and prints the caps it measured.

## Screenshots and staged scenes

The four images in `screenshots/` are real renders of the game, staged by `?shot=` and listed in
`shots.json`:

| Image | Scene | URL |
| --- | --- | --- |
| `1-title.jpg` | Cinematic title orbit: dragon, portals, cast, sky plates | `?shot=title&seed=7` |
| `2-play.jpg` | Meteor Apocalypse at full tilt — falling rocks, dragon, seedbloom and a crumbling isle | `?shot=play&seed=7` |
| `3-build.jpg` | Skyfall Bridge — a player-built span over the frost line | `?shot=build&seed=7` |
| `4-boss.jpg` | The Chaos King, an Inferno Dragon and the whole raid | `?shot=boss&seed=7` |

## Repository map

```
game/
  index.html        the shell: HUD, title, pause, death, victory, codex, trials
  style.css         the whole look, drawn without external assets
  src/main.js       boot, ?seed / ?shot, the one loop
  src/game.js       world, player, effects and the frame
  src/world.js      seeded terrain, regions, caves and sky isles
  src/chaos.js      the chaos clock, events, combos and objectives
  src/seedbloom.js  seeds you plant that grow into blocks
  src/crumbling-isles.js  a floating isle that crumbles at its edge while you build outward
  src/entities.js   mobs, bosses, pickups and companions
  src/render.js     three.js renderer, meshes, particles, portals, meteors
  src/mesher.js     block meshing and face culling
  src/textures.js   every texture, painted at runtime
  src/shots.js      the four staged screenshot scenes
  src/hud.js        vitals, chaos panel, boss bar, hotbar, toasts
  src/ui.js         shell screens, codex and trials
  src/minigames.js  five trials
  src/player.js     movement, mining, building, combat
  src/progress.js   XP, classes, crafting, missions, achievements
  src/config.js     blocks, regions, events, bosses, trials
  src/audio.js      synthesized sound and music
  src/input.js      keyboard and pointer lock
  src/rng.js        deterministic seeded randomness
main.ts             validates and hands the entry in
serve.ts            local static server for game/
shots.json          the scene behind each screenshot
vendor/             make.fun's dossier library
```

BLOCKVERSE: Chaos Dimension is an original game: its own name, blocks, world, art, sounds and music,
built for desktop browsers with no build step and no network request. three.js r186 is vendored
minified under `game/vendor/three.min.js` (MIT); nothing else is reused.

---

<sub>BLOCKVERSE: Chaos Dimension, entered on [make.fun](https://make.fun/?ref=vg0kgv1n&utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
