# Age of Kingdoms

**A single-player isometric real-time strategy game that runs entirely in the browser.**

Raise a village, grow an economy across four ages, fortify with walls and gates, and outfight a rival crown — on desktop or on a phone with two fingers. No backend, no accounts, no runtime dependencies: everything is TypeScript, Canvas 2D, DOM UI, procedural art and synthesized Web Audio.

![Age of Kingdoms title screen](docs/screenshots/title.jpg)

| Desktop skirmish | Phone · landscape |
| --- | --- |
| ![Gameplay on desktop](docs/screenshots/gameplay.jpg) | ![Gameplay on a phone in landscape](docs/screenshots/mobile-landscape.jpg) |

## Highlights

- **Classic RTS economy** — 4 resources (food, wood, gold, stone), 5 starting villagers, resource nodes, drop-off buildings, farms, houses and a population cap of up to 80.
- **Four ages** — Dark → Feudal → Castle → Imperial, each unlocking new structures, units and a permanent stat bonus for newly trained soldiers.
- **Six unit types** — Villagers, Swordsmen, Spearmen, Archers, Scouts and Knights, with counters, bonuses, projectiles and animated attacks.
- **Twelve buildings** — Town Center, House, Windmill, Lumber Camp, Mining Camp, Farm, Barracks, Archery Range, Stable, Watch Tower, Stone Wall and Gate.
- **Walls & gates** — drag a whole line of instant Stone Walls in one stroke; build Gates that open only for your own troops, with automatically connecting sprites.
- **A thinking opponent** — three difficulties (Squire, Knight, Warlord). The Crimson AI manages villagers, expands its base, advances ages, fortifies once in Feudal Age, and attacks in growing, telegraphed waves.
- **Living world** — seed-generated 52×52 symmetric map, fog of war, cached minimap, 4-frame directional unit animation (idle, walk, windup, strike), work-swing loops, churning particles, swaying crops and shaking resource nodes.
- **Save & resume** — 3 manual slots plus an autosave every 25 seconds and on page unload. The title screen offers **Continue** for the most recent chronicle.
- **Desktop and touch** — full mouse/keyboard controls with hotkeys and control groups, plus a dedicated two-finger touch scheme, draggable quick bar and responsive HUD for phone landscape and portrait.
- **Zero runtime dependencies** — the shipped app depends only on browser APIs; Vite and TypeScript are development-time tools.

## Quick start

Requirements: **Node.js 20.19+ or 22.12+** (developed on Node 24) and npm.

```bash
npm install
npm run dev
```

Vite prints a **Local** URL (`http://localhost:5173/`) and a **Network** URL (`http://<your-lan-ip>:5173/`). The dev server binds `0.0.0.0` so a phone on the same Wi-Fi can open the Network URL. Keep the computer awake while playing on the phone.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server on `0.0.0.0:5173` (desktop and LAN play). |
| `npm start` | Alias for `npm run dev`. |
| `npm run build` | Type-check (`tsc --noEmit`) and build the production bundle into `dist/`. |
| `npm run preview` | Serve the production build on `0.0.0.0:4173`. |
| `npm run typecheck` | Run the TypeScript compiler in strict, no-emit mode. |

For a local-only dev server: `npm run dev -- --host 127.0.0.1`. For a LAN-only production preview: `npm run build && npm run preview`.

## How to play

**Goal:** destroy the Crimson Town Center. If your own Town Center falls, the realm is lost.

New to the game? The in-game **Field Manual** (F1, or **How to Play** on the title screen) explains the economy, ages and controls.

### Desktop controls

| Input | Action |
| --- | --- |
| Left-click / drag | Select a unit, building or resource; drag a box to select units. |
| Shift + click | Add to or remove from the current selection. |
| Double-click a unit | Select all visible units of that type. |
| Right-click | Context command: move, gather, build/repair, attack, set a rally point, or cancel placement. |
| Arrow keys / middle-drag / minimap | Pan the camera. |
| Mouse wheel | Zoom in and out. |
| `H` | Select and center the Town Center. |
| `.` or `` ` `` | Cycle through idle villagers. |
| `Space` | Center on the current selection. |
| `A` then click | Attack-move (soldiers). |
| `S` / `X` | Stop soldiers / stop villagers. |
| `C` then drag | Raise a line of Stone Walls. |
| `G` then click | Place a Gate (opens for your troops, blocks the enemy). |
| `Q W E R A S D F Z C G` | Build card hotkeys when villagers are selected. |
| `Ctrl` + `1`–`9`, then `1`–`9` | Assign and recall control groups (double-tap a group to center). |
| `Delete` / `Backspace` | Demolish the selected wall or gate. |
| `Esc` | Cancel placement, clear selection, or open/close the pause menu. |
| `F1` | Open the Field Manual while playing. |
| `F3` | Toggle the renderer's debug overlay. |

Selected buildings use the command grid to train units, advance ages or cancel queued training. With a building selected, right-click the world (or a resource) to set its rally point.

### Touch controls

| Gesture / button | Action |
| --- | --- |
| 1-finger tap | Select a unit, building or resource (double-tap selects all visible units of that type). |
| 1-finger drag | Pan the camera. |
| 2-finger drag | Pan the camera. |
| Pinch | Zoom in and out. |
| **2-finger tap** | Context command: move, gather, attack, help build, set rally point, or cancel placement / attack-move. |
| **Army** | Select all of your soldiers and center on them. |
| **Box** | Arm box-select, then drag a rectangle with one finger. |
| **Command** | Arm a single tap-to-command (useful for rally points). |
| **Keep** / **Idle** | Select and center the Town Center / cycle idle villagers. |
| **Cancel** | Clear placement, attack-move, Box or Command mode. |

With a villager selected, tap a build card and then tap the ground. Stone Walls are drawn by dragging one finger; a second finger cancels the stroke and switches to pan/pinch.

### Playing on a phone

1. Connect the phone and the computer to the same Wi-Fi network.
2. Keep `npm run dev` running and open the printed **Network** URL on the phone, for example `http://192.168.1.9:5173/`.
3. Rotate to landscape for the widest view, or stay in portrait — both layouts are supported. Add to Home Screen for a full-screen experience.
4. Saves live in the browser's `localStorage`, so a phone keeps its own chronicles, separate from a desktop browser.

If the page does not load, check that both devices are on the same non-guest network, disable VPNs or router client isolation, and confirm the computer's current LAN IP (`ipconfig getifaddr en0` on macOS). The dev server must stay running and the computer awake.

<p align="center">
  <img src="docs/screenshots/mobile-portrait.jpg" width="300" alt="Age of Kingdoms on a phone in portrait orientation" />
</p>

## Game systems

### Ages

| Age | Advance cost | Research time | Unlocks |
| --- | --- | --- | --- |
| Dark Age | — | — | Town Center, House, Windmill, Lumber Camp, Mining Camp, Farm, Barracks, Stone Wall, Gate, Villager, Swordsman, Spearman. |
| Feudal Age | 200 food, 100 gold | 20 s | Archery Range, Stable, Watch Tower, Archer, Scout. |
| Castle Age | 350 food, 180 gold | 28 s | Knight. |
| Imperial Age | 600 food, 350 gold | 38 s | Final age; no further advance. |

Every age increases the health and attack of newly trained units by 10% (Feudal +10%, Castle +20%, Imperial +30%). Advance from the Town Center's command card, the crown button in the top bar, or hotkey `E` while the Town Center is selected. Training pauses at the Town Center while research is underway.

### Units

| Unit | Trained at | Cost | Age | Notes |
| --- | --- | --- | --- | --- |
| Villager | Town Center | 50 food | Dark | Gathers, builds and repairs. 32 HP; carry capacity 10. |
| Swordsman | Barracks | 60 food, 20 gold | Dark | Armoured infantry. 82 HP, 8 attack, 2 armour. |
| Spearman | Barracks | 45 food, 20 wood | Dark | Longer reach; +9 bonus damage versus cavalry. |
| Archer | Archery Range | 40 wood, 25 gold | Feudal | Ranged (range 5.5), fragile in melee. |
| Scout | Stable | 55 food, 15 gold | Feudal | Fast cavalry with 9-tile vision; +3 versus villagers. |
| Knight | Stable | 90 food, 45 gold | Castle | Heavy cavalry. 130 HP, 11 attack, 2 armour; weak to spearmen. |

Units are trained at their building, pop 1 population each and can be queued; tapping/clicking a queued portrait cancels and refunds it.

### Buildings

| Building | Cost | Build time | Age | Purpose |
| --- | --- | --- | --- | --- |
| Town Center | — | — | Dark | Trains villagers, accepts all resources, fires arrows (range 7). 1500 HP. |
| House | 30 wood | 8 s | Dark | +5 population. |
| Windmill | 100 wood | 11 s | Dark | Food drop-off; anchors farms. |
| Lumber Camp | 100 wood | 11 s | Dark | Wood drop-off. |
| Mining Camp | 100 wood | 11 s | Dark | Gold and stone drop-off. |
| Farm | 60 wood | 5 s | Dark | Renewable 300-food field worked by villagers. Does not block movement. |
| Barracks | 150 wood | 16 s | Dark | Trains Swordsmen and Spearmen. |
| Archery Range | 140 wood | 17 s | Feudal | Trains Archers. |
| Stable | 140 wood | 17 s | Feudal | Trains Scouts and (from Castle Age) Knights. |
| Watch Tower | 100 wood, 50 stone | 14 s | Feudal | Defensive tower; fires arrows (range 8, 10 damage). |
| Stone Wall | 3 stone | instant | Dark | Blocks all movement; drag a line to place several segments. 260 HP, 3 armour. |
| Gate | 10 wood, 10 stone | instant | Dark | Owner-passable, enemy-blocking gatehouse. Opens automatically for friendly units. 380 HP. |

Select one of your walls or gates to demolish it (no refund). Walls and gates block every unit, so leave a Gate in your line for your own villagers.

### Economy

- Start with a Town Center, 5 villagers and 300 food / 250 wood / 120 gold / 80 stone.
- Resource nodes: oak and pine trees (100 wood), berry bushes (140 food), gold veins (800 gold) and stone outcrops (500 stone). Farms yield 300 food.
- Villagers carry 10 units per trip and automatically choose the nearest valid drop-off, including the Town Center.
- Population starts at 10 (Town Center). Houses add 5 each; the hard cap is 80.
- New games assign starting villagers to nearby food, wood and gold automatically.

### Opponent AI

| Difficulty | Economy rate | Starting bonus | First attack | First wave / growth / interval | Villager target | Tower limit |
| --- | --- | --- | --- | --- | --- | --- |
| Squire | ×0.85 | 50 food, 50 wood | 175 s | 2 / +1 / 95 s | 9 | 0 |
| Knight | ×0.97 | — | 100 s | 4 / +1 / 56 s | 14 | 1 |
| Warlord | ×1.12 | 120 food, 120 wood, 60 gold, 40 stone | 80 s | 5 / +1 / 44 s | 17 | 2 |

The AI ages up on its own schedule, builds a Feudal fortification (a 5-piece wall line with a gate) once resources allow, defends its base, raids with telegraphed waves and marches its army across the map.

### Save system

- **Slots:** autosave plus manual slots I, II and III (`aok_save_v1_auto`, `aok_save_v1_1`, `aok_save_v1_2`, `aok_save_v1_3`).
- **Autosave:** every 25 seconds while unpaused and on `beforeunload` while a skirmish is active. Hiding or backgrounding the tab opens the pause menu automatically.
- **What is stored:** schema version, timestamp, summary metadata, camera position/zoom, full simulation state (teams, units, buildings, resource nodes, remnants, explored fog, selection, AI controller state, RNG seed).
- **Restoring:** rebuilds the world from the stored seed, validates format/version and required collections, resets transient animation fields, then resumes exactly where the chronicle paused.
- **Title screen:** **Continue** loads the newest valid save across all slots. Settings (`aok_quality`, `aok_speed`, `aok_audio`) are stored separately.

Saves are local to the browser and origin — they are not synced between devices.

## Tech stack and architecture

- **TypeScript 5.9** in strict mode, bundled by **Vite 8**.
- **Canvas 2D** for the isometric world, terrain, sprites, effects, fog and minimap.
- **DOM + CSS** for the HUD, tooltips, menus, modals and touch controls.
- **Web Audio** for synthesized music, ambience and sound effects — no audio files.
- **Procedural art at runtime** — units, buildings, walls/gates, resources, icons and terrain are drawn to offscreen canvases; only the title illustration and two font families are bundled.
- **LocalStorage** for saves and settings.

```text
.
├── index.html                  # DOM shell: HUD, modals, touch bar, title screen
├── src/
│   ├── main.ts                 # Boot, fixed-timestep loop, save/load orchestration, debug handle
│   ├── styles.css              # Visual design + responsive/touch layouts
│   └── game/
│       ├── config.ts           # Units, buildings, ages, nodes, difficulties, projection helpers
│       ├── game.ts             # Simulation core: entities, orders, economy, combat, visibility, saves
│       ├── grid.ts             # 52×52 occupancy grid and team-aware A* pathfinding
│       ├── ai.ts               # Crimson AI controller (economy, production, waves, fortification)
│       ├── mapgen.ts           # Seeded symmetric map generation
│       ├── terrain.ts          # Cached terrain rendering
│       ├── renderer.ts         # Isometric renderer, camera, fog composite, adaptive resolution
│       ├── sprites.ts          # Sprite bank / building & unit icon cache
│       ├── unitsprites.ts      # Procedural unit and 4-frame pose animation art
│       ├── buildingart.ts      # Procedural buildings, walls, gates and connectors
│       ├── ressprites.ts       # Resource node and environment sprites
│       ├── art.ts              # Shared low-level drawing helpers
│       ├── icons.ts            # Inline SVG UI icons
│       ├── input.ts            # Mouse, keyboard, control groups, touch gesture recognizer
│       ├── ui.ts               # HUD controller, command grid, selection panel, tooltips, modals
│       ├── minimap.ts          # Cached minimap rendering and navigation
│       ├── save.ts             # Versioned save schema and slot helpers
│       └── audio.ts            # Web Audio synthesizer
├── public/
│   ├── assets/title-bg.jpg     # Title illustration
│   └── fonts/                  # Cinzel and Alegreya Sans (woff2)
├── docs/screenshots/           # Images used in this README
├── agent.md                    # Architecture, invariants and conventions for AI contributors
└── skill.md                    # Operational playbook for AI assistants working on this repo
```

### Runtime in one paragraph

`main.ts` runs a `requestAnimationFrame` loop with a fixed 60 Hz simulation step (up to six catch-up steps per frame). `InputController` translates mouse, keyboard and touch gestures into `Game` mutations. `UIController` renders the DOM HUD at roughly 10 Hz and dispatches command-card actions through `UIActions`. `Renderer` draws the isometric world through a cached terrain/ground composite with baked fog, while `Minimap` draws from the same game state. `Game` communicates outward through typed `GameEvent`s (toasts, banners, sounds, alerts, age-ups, game over) handled in `main.ts`.

## Development and verification

```bash
npm run typecheck
npm run build
```

Both commands must finish cleanly before a change is considered complete. The project has no committed automated test suite; verification is done in a real Chromium browser. `playwright-core` is included as a dev dependency and drives an installed Chrome/Chromium (for example `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`). Useful checks after gameplay, UI, input or rendering changes:

- Title flow on desktop (`1440×900`) and touch layouts (`844×390` landscape, `390×844` portrait) using Playwright's `isMobile`/`hasTouch` contexts and CDP `Input.dispatchTouchEvent` for multi-touch.
- Selecting units, gathering, building, training, aging, combat, walls/gates, save → reload → Continue, and victory/defeat.
- No `pageerror` or console errors; the in-game FPS readout (F3) and `window.__aok` debug handle help inspect state.

For deeper implementation details, invariants and contribution guidance, read [`agent.md`](agent.md) and [`skill.md`](skill.md).

## Credits and assets

- Game design, engine, procedural art and synthesized audio were built for this project.
- **Cinzel** and **Alegreya Sans** are bundled under `public/fonts/` (SIL Open Font License).
- The title illustration (`public/assets/title-bg.jpg`) was generated for this project. Raw design scratch under `vibe_images/` is local-only and not tracked.
