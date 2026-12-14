# agent.md — AI Contributor Guide

This file is the canonical mental model for AI coding agents working on **Age of Kingdoms**. Read it before changing code. Human-facing documentation lives in [`README.md`](README.md); step-by-step task recipes live in [`skill.md`](skill.md).

## 1. Mission and constraints

- **What this is:** a complete single-player isometric RTS that runs entirely in the browser. Title screen, economy, base building, four ages, army combat, fortifications (walls/gates), fog of war, minimap, AI opponent, saves, audio, desktop controls and two-finger touch controls all ship in this repo.
- **Stack:** TypeScript (strict, no framework), Vite 8, Canvas 2D for the world, DOM/CSS for HUD and overlays, Web Audio synthesized sound, `localStorage` persistence.
- **Zero runtime dependencies.** `dependencies` is intentionally absent. Do not add UI frameworks, game engines, physics libraries, state managers, icon packs or audio files. Dev dependencies are limited to TypeScript, Vite and `playwright-core`.
- **Two first-class input modes.** Every gameplay action must remain usable with mouse + keyboard and with touch alone. Do not hide required actions behind hover, right-click or keyboard-only shortcuts.
- **Performance budget:** target 60 FPS on integrated GPUs and mid-range phones (desktop 1440×900 and mobile 844×390 / 390×844). Respect the adaptive-resolution and cached-canvas architecture described below.
- **Style:** follow existing patterns and naming; keep code direct and minimal; add a comment only when the *why* is non-obvious (an invariant, a hardware workaround, a subtle ordering rule). Do not add planning/analysis markdown files.

## 2. Commands

```bash
npm install          # install dev dependencies
npm run dev          # Vite dev server on 0.0.0.0:5173 (localhost + LAN/phone)
npm start            # alias of dev
npm run typecheck    # tsc --noEmit (strict)
npm run build        # typecheck + production bundle into dist/
npm run preview      # serve dist/ on 0.0.0.0:4173
```

- The dev server binds `0.0.0.0` on purpose so phones on the same Wi-Fi can connect to `http://<lan-ip>:5173/`. Use `npm run dev -- --host 127.0.0.1` only for local-only testing.
- Run `npm run typecheck` and `npm run build` after any change. Both must pass before work is considered finished.
- `playwright-core` is installed, but test scripts are intentionally not committed. Verify in a real Chromium/Chrome browser (see §12).

## 3. Repository map

| Path | Responsibility |
| --- | --- |
| `index.html` | DOM shell: HUD (top bar, objective, bottom panels), touch quick bar `#touch-bar`, title screen, help/pause/end modals, loading curtain. |
| `src/main.ts` | App bootstrap; `requestAnimationFrame` loop with fixed 60 Hz steps; event handling (toast/banner/sound/alert/ageUp/end); save slot orchestration; autosave; `window.__aok` debug handle. |
| `src/styles.css` | Entire visual system and responsive/touch layouts. Touch overrides are keyed on `body.is-touch`; portrait rules use `@media (orientation: portrait)`. |
| `src/game/config.ts` | Single source of truth for constants, types, iso projection helpers, teams, resources, ages, units, buildings, nodes, build order, difficulties, start points, `MAX_POP`. |
| `src/game/game.ts` | Simulation core (~2.7k lines): entity maps, orders, gathering, construction, combat, projectiles, particles, corpses, fog visibility, selection, commands, events, `toSave()`/`loadFromData()`. |
| `src/game/grid.ts` | `52×52` occupancy grid (terrain, nodes, buildings, gates) and team-aware A* pathfinding with BFS fallback and string pulling. |
| `src/game/ai.ts` | Crimson AI controller: economy, villager/army production, aging, defense, attack waves, Feudal fortification; `serialize()`/`restore()`. |
| `src/game/mapgen.ts` | Deterministic seeded symmetric map generator (`generateMap(seed)`): tiles, variants, water, resource node specs, spawn. |
| `src/game/terrain.ts` | Renders the static terrain to an offscreen canvas; minimap tile colors. |
| `src/game/renderer.ts` | Canvas 2D world renderer: camera/zoom, cached ground+fog composite, visibility culling, entities, effects, selection rings, ghosts, debug overlay, adaptive resolution. |
| `src/game/sprites.ts` | `SpriteBank`: caches resource sprites, building art sets (including 16 wall masks and gate states), lazily builds unit sprite sets, exposes `buildingIcon`/`unitIcon`. |
| `src/game/unitsprites.ts` | Procedural human/mounted unit art and 4-frame poses; `UNIT_FRAMES = 4`, `unitSpriteIndex(dir, frame)`. |
| `src/game/buildingart.ts` | Procedural buildings, wall connector/crenel logic, closed/open gate art, rally flags, construction-site variants. |
| `src/game/ressprites.ts`, `src/game/art.ts` | Resource/environment sprites and shared low-level drawing helpers. |
| `src/game/icons.ts` | Inline SVG icon set for DOM UI (`icon(name)`). |
| `src/game/input.ts` | Unified pointer/keyboard controller: mouse selection/commands, pan/zoom, wall drag, hotkeys, control groups, and the touch gesture state machine. |
| `src/game/ui.ts` | `UIController`: HUD sync, command grid, selection panel, tooltips, modals, save slot rows, continue button, touch-bar sync, idle cycling, army/TC helpers. |
| `src/game/minimap.ts` | Cached minimap base (terrain + fog + markers) and pointer/touch navigation. |
| `src/game/save.ts` | Versioned bundle schema (`SAVE_VERSION = 1`), slot read/write/delete, metadata formatting. |
| `src/game/audio.ts` | Web Audio synthesizer for SFX and ambient music; settings persisted under `aok_audio`. |
| `public/assets/title-bg.jpg`, `public/fonts/` | Bundled title illustration and Cinzel/Alegreya Sans woff2 fonts. |
| `docs/screenshots/` | README imagery only; never imported by the app. |

Ignored/untracked on purpose: `node_modules/`, `dist/`, `vibe_images/` (raw concept art; runtime uses `public/assets/title-bg.jpg`), logs and Playwright artifacts.

## 4. Runtime flow

```text
Title screen → onStart / onLoadLatest → startGame() or startFromBundle() in main.ts
  new Game({ difficulty, seed, onEvent, save? })
  input.attach(game) · ui.attachGame(game, renderer, minimap) · renderer.setGameWorld(game) · minimap.setGame(game)

Each animation frame (main.ts):
  raw dt clamped to 0.0005..0.1 s
  if playing & !ended:
    input.update(raw)                     # arrow-key pan, placement ghost refresh
    acc += raw * speed                    # speed ∈ {1, 1.5, 2}
    while acc >= 1/60 && steps < 6: game.update(1/60); acc -= 1/60
  renderer.render(game, now/1000, raw)    # always runs, including paused and ended states
  minimap.draw(game, renderer)
  ui.update(now)                          # throttled to ~95 ms inside UIController
```

- `main.ts` owns the pause flag, speed multiplier, loading curtain and `startToken` cancellation token for delayed starts/loads.
- `Game` never touches the DOM. It emits `GameEvent`s (`toast`, `banner`, `sound`, `alert`, `ageUp`, `end`); `main.ts` maps them to UI/audio. Keep it that way.
- `UIController` calls simulation methods directly for commands (via `UIActions` back into `main.ts` for start/placement/center/save/load and touch-bar actions); `InputController` calls `Game` methods for selection and commands.
- Pointer events on the canvas never reach the DOM panels; panels are real DOM elements layered above `#game` inside `#hud`. `#hud` itself is `pointer-events: none` except its children.

## 5. Coordinate spaces and math

- **Grid:** `N = 52` tiles, `TW = 64`, `TH = 32`; `OX = N * TW / 2 = 1664`.
- **Tile coordinates:** most entity positions (`unit.x/y`, `building.x/y`, `node.x/y`) are in tile units (floats). Building `sx/sy` are top-left footprint cells.
- **Iso world pixels:** `isoX(x, y) = OX + (x - y) * 32`, `isoY(x, y) = (x + y) * 16`; inverse is `fromIso(wx, wy)`.
- **`Renderer.worldToScreen(wx, wy)` expects iso world pixels, NOT tile coordinates.** When testing or projecting tiles, compute `worldToScreen(isoX(tx + 0.5, ty + 0.5), isoY(tx + 0.5, ty + 0.5))`. This is the most common source of wrong test coordinates.
- `Renderer.screenToWorld(sx, sy)` and `screenToTile(sx, sy)` are the inverse helpers for input and placement. Zoom is clamped to `0.72..1.55` (touch pinch clamps per-step ratio, then `zoomAt` clamps overall). Starting zoom is `0.8` on phone-sized touch screens, `0.92` below 1200 px width, `1.04` on wide desktops, unless a save bundle restores a camera.
- **RNG:** `Game` uses `mulberry32(seed + 1337)` for simulation randomness; the map is a pure function of `seed`. Do not call `Math.random()` in simulation code — it breaks save determinism. (`audio.ts` noise buffers and `randomSeed()` in `main.ts` are the only allowed uses.) Never change `this.grid`/map generation in a way that makes an old save's seed regenerate a different map.
- **Fixed timestep:** simulation runs at exactly `1/60 s` steps; never integrate gameplay with raw frame `dt`. Effects that are purely cosmetic may use raw dt in `renderer`/`ui`.

## 6. Simulation invariants

### Entities and orders

- `Game.units`, `buildings`, `nodes`, `remnants` are `Map<number, T>` keyed by monotonic `nextId`; dead entities are removed or flagged `alive = false` and skipped consistently. Use `getTC(team)` and helper queries rather than ad-hoc scans where helpers exist.
- Unit `order` union: `idle | move | gather | build | attack`. Changing order must clear transient combat animation state (`attackAnim = 0`) and update the unit's target/order fields consistently with what the target-selection code expects.
- Player command entry points: `issueMovePlayer`, `issueAttackMovePlayer`, `issueGatherPlayer`, `issueBuildPlayer`, `issueAttackPlayer`, `setRally`, `playerPlace`, `demolishBuilding`, `cancelQueue`. Prefer extending these over mutating internals from UI/input.
- Units and buildings validate targets every tick. When a target dies, disappears, or becomes unreachable, orders must fail cleanly back to idle (or a sensible fallback) rather than wedging.

### Grid, footprint and pathfinding

- `Grid.terrain` (water), plus occupancy for nodes, buildings and gates. `markFootprint(b, v)` is the single place that registers/clears building footprints: gates write `grid.setGate(cx, cy, b.team + 1)` (0 = none, 1 = team 0, 2 = team 1); other blocking buildings call `grid.setBuilding`.
- **Gate passability is team-aware.** Walls and gates block placement (`isBlockedCell(cx, cy)` without team). For pathing, pass `team` everywhere: `isBlockedCell(cx, cy, team)`, `isFreeAt(..., team)`, `findPath(..., team)`, `closestReachable(..., team)`, etc. Gates are passable only for their owner. Omitting `team` makes gates block everyone and silently breaks gate behavior.
- `findPath` is A* over 4/8-neighbour cells with BFS fallback, closest-reachable fallback and string pulling. If you change costs, blocking rules or gate logic, re-test: (a) owner can walk through own gate, (b) enemy path avoids/attacks gate, (c) destroying a gate reopens the path, (d) large units do not wedge on corners. Separation checks use `team` as well.
- Non-blocking buildings (`farm`) still occupy placement overlap checks but not pathing. Walls/gates are `size = 1`, `instant = true`. Wall rendering masks are computed by `wallMask(b)` and `gateAxisY(b)` / `gateOpen` animation state in `Game.tickBuilding`.

### Economy

- Resource kinds: `food | wood | gold | stone`; `TeamState.resources` holds floats (display floors with epsilon); `Gathered` stats per team. `canAfford`/`missingResources` in `config.ts` are authoritative.
- Gathering loop: move to node → swing timer (`order.work`/related fields) → carry up to `CARRY_CAPACITY` (10) → deliver to nearest valid drop-off (TC or matching `dropoff` building) → return. Node yields: tree 100, berry 140, gold 800, stone 500, farm 300 (`BUILDING_DEFS.farm.food`). Farm is a building with `food` remaining, not a `ResourceNode`; `gatherInfo` handles both.
- Construction: foundations have `constructed = false`, `buildProgress` 0..1; villagers with a `build` order swing and add progress; multiple builders speed it up. Only constructed buildings function (except walls/gates, which are created constructed). Pop cap: TC +10, each house +5 (`POP_PER_HOUSE`), cap `MAX_POP = 80`.
- Starting state: TC at `START_POINTS.player`, 5 villagers assigned 2 berries / 2 trees / 1 gold; resources `PLAYER_START_RES` (300F/250W/120G/80S); enemy gets difficulty bonus on top.

### Combat, aging, AI

- Stats come from `UNIT_DEFS`/`BUILDING_DEFS`, modified at spawn by `ageStatMult(age) = 1 + age * 0.1` for newly trained units. Bonuses use `def.bonus` against target tags. Ranged units spawn projectiles; TC and Watch Tower shoot arrows via building `attack` definitions.
- Combat animation uses `attackAnim`/`attackAnimMax` (seconds remaining/total) set whenever an attack or work swing starts (`swingDur = projectile ? 0.42 : 0.34` for combat; gather/build have their own durations). Renderer maps elapsed time to frame 3 (strike/release, first 44%) then frame 2 (windup/aim). Keep `attackAnim` reset on order transitions.
- Ages: `AGE_DEFS`; `Game` advances via Town Center `aging` timer; costs/time/unlocks are data-driven. Feudal unlocks Archery Range, Stable, Watch Tower, Archer, Scout; Castle unlocks Knight.
- AI lives in `AIController` (`src/game/ai.ts`); it is initialized with `(game, 1, profile)` and must remain fully serializable via `serialize()`/`restore()` for saves. Key state: `nextAttackAt`, `waveThreshold`, `lastDefendAt`, `barracksCounter`, `stableCounter`, `waveCount`, `fortified`, `fortifyCooldown`. AI economy rate scales resource income; wave timing/thresholds come from `DIFFICULTIES`. Feudal fortification builds a 5-cell wall+gate pattern around its base once (`tryFortify`).

### Fog and visibility

- `game.explored` is a per-team explored bitmask (`Uint8Array`); `updateVisibility()` recomputes visible counts from unit/building vision and bumps `visVersion` when visibility changes. Renderer rebuilds the baked fog layer when its cached version differs. Minimap caches its base keyed on `game.visVersion`.
- Never render or target entities hidden by fog for the player. `canTeamSee(team, x, y)` exists for hit-testing/commands; keep it aligned with visibility.

## 7. Input model (desktop + touch)

`InputController` is the only component listening for gameplay pointer/keyboard input.

- **Desktop (mouse / pen):**
  - `pointerdown` button 0: placement (instant for non-wall via `updatePlacementAt` + `playerPlace`), or starts marquee selection; button 1 starts camera pan; button 2 calls `handleCommandAt(clientX, clientY)`.
  - `pointermove`: wall line preview (`updateWallDrag`), pan, ghost follow, marquee.
  - `pointerup`: commits wall line (`finishWallDrag(x, y, keep, pointerId)`), box selection or click selection.
  - `wheel`: `renderer.zoomAt(x, y, factor)`.
  - Keyboard (`onKeyDown`): arrows pan, digits/groups, `Escape` cascade (cancel placement → cancel attack-move → clear selection → open pause), `h`, `.`/`` ` ``, `Space`, then `deps.triggerHotkey(key)` into the UI command grid. UI handles `F1` help and `Delete`/`Backspace` demolition mapping. `F3` toggles debug overlay in `main.ts`.
- **Touch (`ev.pointerType === 'touch'`)** — canvas only, all in `onTouchDown` / `onTouchMove` / `onTouchUp`:
  - Single finger: `pending` → tap selects; after 8 px movement becomes `pan` (or `box` if `boxArmed && !placing && !attackMoveMode && !commandArmed`, or `wall` stroke when placing walls). A pending tap while placing (non-wall) confirms placement; while `commandArmed` runs `handleCommandAt`; with `attackMoveMode` issues attack-move.
  - Two fingers: second finger cancels any wall drag/marquee and enters `multi` session (`touchPts` size ≥ 2, `touchMulti` tracks midpoint, distance, start time and tap eligibility). Moves pan by midpoint delta and zoom via `zoomAt(mid, ratio)` (ratio clamped 0.78..1.28 per event). **Pointer-up events arrive one finger at a time:** keep `touchMulti` alive until `touchPts.size === 0`; a partial lift converts remaining fingers to `pan` and sets `moved` when they pan. Never finalize the tap on the first `pointerup` of two.
  - Two-finger tap: fires when no finger moved beyond thresholds, no pan occurred, total duration `< 700 ms`, and both fingers were down within `300 ms` of the first. It calls `handleCommandAt(midX, midY)` (same context logic as right-click: cancel placement → attack-move cancel → enemy unit/building → unfinished own building → farm → resource node → own units move → selected building rally point). Flags `commandArmedFlag`/`boxArmedFlag` are cleared before invocation.
  - `toggleBoxSelect()`, `toggleCommandSelect()`, `cancelModes()`, `boxArmed`, `commandArmed` are the public surface used by the touch quick bar. `beginPlacement` clears armed modes and starts the ghost at the view center on touch/first placement.
  - `deps.onModesChanged` is called after any mode/placement change so `UIController.syncTouchBar()` updates `.active`/`.tb-armed` states. If you add a mode, wire it through `getTouchModes()` in `main.ts` and `syncTouchBar()`.
  - Touch UI is enabled by `body.is-touch` (set in `UIController` from `(pointer: coarse)` + `(hover: none)` / `maxTouchPoints`), set before static icons/bindings. CSS defaults hide `.touch-bar`, `.start-controls-touch`, `.touch-only-table`, `.help-touch-title`, `.touch-callout`; `body.is-touch` swaps them in and hides their desktop counterparts. `main.ts` also prevents iOS `gesturestart`/`gesturechange` default behavior so pinch belongs to the game.
- Mouse and touch share hit-testing helpers (`unitHit`, `buildingAt`, `nodeAt`, `clickSelect`, `boxSelect`, `handleCommandAt`). Do not fork command semantics between desktop and touch.

## 8. UI model

- `UIController` (src/game/ui.ts) owns all DOM outside the canvas: top bar, objective, toasts, banners, selection panel, command grid, tooltips, start screen, help/pause/end modals, loading curtain.
- `update(now)` is throttled to 95 ms and runs `pruneSelection → refreshCommands → rebuildSelection → updateTopbar → updateSelectionDynamic → updateCommandState → refreshTip → syncTouchBar`.
- Command grid: `refreshCommands()` rebuilds buttons only when `commandKey()` changes (or forced). Command ids are stable strings: `build:<BuildingType>`, `train:<UnitType>`, `attackMove`, `stop`, `age`, `demolish`. `executeCommand(id)` dispatches them. Command buttons are rendered with `data-cmd="<id>"` (also `.cmd`, `.locked`, `.unaffordable`, `.active` classes). `BUILD_ORDER` drives villager build cards in this order: House, Windmill, Lumber Camp, Mining Camp, Farm, Barracks, Archery Range, Stable, Watch Tower, Stone Wall, Gate (6×2 grid, Stop last).
- **Touch command cells are tightly budgeted:** 48 px rows, 19 px icon, 17 px name box (up to 2 lines at 8 px/1.05), 8.5 px cost row. Cells use `flex: 0 0` sizes; do not reintroduce default flex shrinking or multi-line labels clip. Any change to label lengths, costs or icon sizes must be re-measured on 667×375 / 844×390 landscape and 390×844 portrait (scripts should assert `scrollHeight <= clientHeight` and content bottoms within the cell).
- Selection panel content is generated as HTML strings in `ui.ts` (`singleUnitHtml`, `groupUnitsHtml`, `buildingHtml`, empty-state). Clicking `[data-queue-index]` cancels a queued unit. Touch CSS hides descriptions/stat chips to keep the panel compact, leaving name, HP bar, status and queue.
- Tooltips use event delegation on `[data-tipkey]` and are mouse-hover driven; touch relies on labels, sheets, toasts and cards instead. Keep touch targets labelled visually, not only via tooltip.
- Touch quick bar (`#touch-bar`): buttons carry `data-touch="army|box|command|home|idle|cancel"`. `UIActions` provides `onTouchArmy/Box/Command/Home/Cancel` and `getTouchModes`; `main.ts` implements them against `input`/`ui`. Visibility classes: `.active` (armed mode), `.tb-armed` (Cancel is actionable), `.tb-dim` (Army with no soldiers), `.has-idle` + `#tb-idle-count` badge.
- Event wiring lives in `main.ts` (`UIActions`); if a UI button needs new app-level behavior, add an action callback rather than reaching into `main.ts` globals.
- Start/loading flow: `onStart` calls `scheduleStart(diff)` → `startLoading()` → 45 ms + rAF → `startGame()`. `startToken` invalidates stale scheduled starts. Loading failures call `ui.hideLoading()` + toast. Keep this token discipline for any new deferred start/load path.
- Modal keyboard handling (`bindModals`) stops propagation on Escape/F1 so `InputController` doesn't reopen pause while closing help/pause; preserve this ordering.

## 9. Save/load contract

- `SAVE_VERSION = 1` lives in `src/game/save.ts`. `SaveBundle = { format, savedAt, meta, camera: {x,y,zoom}, state: GameSave }`, stored as JSON under `aok_save_v1_<slot>` (`auto`, `1`, `2`, `3`).
- `writeSaveSlot` refuses ended games, returns `null` on storage failure; `readSaveSlot` validates bundle format/version, state version and core arrays (`units`, `buildings`, `nodes`, `teams`, `ai`) and returns `null` on any corruption. UI must handle `null` (toasts, disabled Load).
- `GameSave` (in `game.ts`): `version, seed, difficulty, time, nextId, teams, teamPop, explored (base64), nodes, remnants, buildings, units, selectedIds, lastAlertAt, ai`. Saved units/buildings omit derived fields (`def`, `alive`, `radius`, `size`, `x`, `y`) and are rehydrated in `loadFromData`.
- When loading: construct `new Game({ difficulty, seed, onEvent, save })` — the constructor regenerates the map from `seed`, builds the AI, calls `loadFromData`, re-registers footprints via `markFootprint`, resets transient fields (`attackAnim`, node `shake`), recomputes visibility and bumps `visVersion`. If `seed` mismatches a regenerated map for any reason, the loader regenerates the map; keep map generation pure and seed-stable.
- Changing persisted entity fields or semantics requires a deliberate schema version bump (`SAVE_VERSION`, keys, `readSaveSlot`), a migration or clean-reject strategy, and tests for corrupt/old saves. Never silently break existing saves.
- Autosave lives in `main.ts`: every 25 s while `game && !ended && !paused`, plus `beforeunload` while active. `visibilitychange` opens pause when hidden. Pause modal `refreshSaveSlots()` re-renders slot rows after saves; keep `onSaveSlot`/`onLoadSlot`/`onLoadLatest` paths consistent.

## 10. Rendering and performance rules

- **Never reintroduce per-frame high-cost work:** terrain is rendered once to an offscreen canvas; `groundCanvas` caches terrain + baked low-res fog (`FOG_SCALE = 0.25`); the world blit uses `imageSmoothingQuality = 'low'`; minimap caches its base keyed on `visVersion`. Existing stress baseline: ~60 FPS in an 80-unit fight at balanced resolution.
- Adaptive resolution lives in `Renderer.resize`/FPS logic: quality `high` caps DPR at 2, `balanced` caps at `min(1.35, adaptCap)` (adaptCap drops by 0.12 per slow half-second window down to 1.0), `performance` uses 1. Do not raise caps or remove adaptation without profiling.
- World rendering uses one scaled transform (`rs * zoom`) and draws only visible/camera-culled entities, with fogged entities skipped or alpha-dimmed. Keep per-frame allocations small; avoid creating `Path2D`/gradients/canvas objects inside hot loops. Cache sprites in `SpriteBank` (unit sets are built lazily).
- Camera: `Renderer.camX/camY` are iso world pixels; `centerOn`, `centerOnTile`, `panByScreen`, `zoomAt`, `clampCamera` maintain the invariant, including HUD margins (`clampCamera` reserves top/bottom margins). Changing HUD heights does not require changing camera clamps unless you also change these margins.
- Overlay coordinates (`#marquee`, debug text) use screen/CSS pixels (`renderer.cw/ch` are CSS pixel dimensions; drawing surfaces scale by `rs`). Don't mix device pixels into DOM style values.
- Animation contract: 4 frames per direction (`idle=0, walk=1, windup/aim=2, strike/release=3`), index `dir * UNIT_FRAMES + frame`. Work swings, `node.shake`, farm crop sway, walk bob/tilt, attack trails and particles are part of the visual polish — preserve them when touching renderer/sprites/tick code.
- Touch rendering is identical; only CSS/HUD and flow field differ. Beware extra blur/shadow/filter costs on mobile; test with the mobile stress scenario if you add large effects.

## 11. Audio

- All sound is synthesized in `AudioEngine` (Web Audio); there are no audio assets. `audio.init()` must run synchronously inside a user gesture (`btn-start`, Continue, or first command card click); `play()` resumes a suspended context.
- Sound settings persist under `aok_audio`; UI settings persist under `aok_quality` and `aok_speed`. Keep keys stable.
- `main.ts` maps `GameEvent {type:'sound'}` and explicit UI moments (age-up, victory/defeat, save success) to named sounds. Unknown names are safe no-ops; add new sounds to the engine rather than inlining oscillators in UI code.

## 12. Verification playbook

No test suite is committed; verify with `playwright-core` against an installed Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on this machine) or with manual browser testing.

1. `npm run typecheck` and `npm run build`.
2. Start `npm run dev`; open `http://127.0.0.1:5173/`.
3. **Desktop 1440×900:** title → start; click-select a villager; right-click empty ground (move) and a resource (gather); box-select; drag walls with `C`; `G` gate; train from TC; save to slot I; reload; Continue; pause menu; help modal (desktop key table visible, touch table hidden).
4. **Touch landscape 844×390** (`isMobile: true, hasTouch: true`, `deviceScaleFactor: 2`): body has `is-touch`; touch bar visible, desktop controls hidden. Verify:
   - tap-select; 1-finger drag pans (no selection change); pinch zooms in and out; two-finger drag pans without issuing a command; two-finger tap issues context command (use empty ground for move, a node for gather, building selected for rally, placement armed for cancel);
   - Box armed → drag rectangle selects multiple units and disarms; Command armed → single tap issues move and disarms; Cancel disarms; Keep selects TC; Idle cycles idle villagers; Army selects soldiers; tag token dims when no soldiers;
   - wall build card + one-finger drag places a contiguous wall line without panning; gate tap placement; house tap placement; two-finger tap cancels placement;
   - pause modal, save slot, load, main menu Continue; help modal shows touch table.
   - Use CDP `Input.dispatchTouchEvent` (`touchStart` with 2 points → optional `touchMove` → `touchEnd` with `[]`) for multi-touch. Expect 100–500 ms dispatch latency in headless runs; the two-finger tap window is 700 ms.
5. **Touch portrait 390×844** and small landscape 667×375: no horizontal overflow, no HUD overlap, no clipped command labels (measure `.cmd-name` scrollHeight vs clientHeight and cost bottom inside cell), touch bar above bottom bar, minimap below top bar, toasts right of minimap in portrait.
6. **Combat/economy sanity:** spawn or train units, run a skirmish for a few minutes at speed 2, confirm no `pageerror`/console errors, `renderer.fps` stays near 60 in a ~30-unit battle, and resources/timers/animations progress.
7. **Persistence:** save, reload page, Continue; corrupted save value is rejected cleanly; autosave written by `beforeunload`/interval.
8. **Debug handle:** `window.__aok` exposes `{ game, renderer, minimap, input, ui, audio, bank, startGame(diff, seed) }` for inspection (read-only use in tests where possible). `renderer.fps`, `renderer.rs`, `renderer.zoom` are handy for assertions.

## 13. Pitfalls checklist

- **Wrong projection in tests/scripts:** `worldToScreen` takes iso pixels, not tile units (`isoX = 1664 + (x - y) * 32`, `isoY = (x + y) * 16`). Recompute screen coordinates after any camera pan/zoom, and never rely on stale unit screen positions.
- **Two-finger tap / pointer-up ordering:** finalizing on the first pointer-up breaks two-finger commands; keep the multi-session until the last finger lifts.
- **Gate pathing:** pass `team` to grid queries. A wall/gate line cuts off your own villagers unless a gate is present; walls placed by AI use the same `setGate` semantics.
- **Placement vs. ghost coords:** tap placement uses `updatePlacementAt(rec.x, rec.y)` then `playerPlace(pl.type, pl.sx, pl.sy, builders)`; for multi-tile buildings the ghost snaps top-left (`round(tile - size/2)`), while `canPlace` takes top-left `sx, sy`, not the tap tile. Test scripts must compute free cells accordingly or expect failures near obstacles.
- **Flex shrink in compact HUD:** command button children must keep explicit `flex: 0 0` sizes; default `flex-shrink: 1` silently squashes `.cmd-name`/`.cmd-cost`.
- **Portrait overlays:** minimap is `position: fixed` at top-left in portrait; toasts are offset to its right; keep both clear of the top bar and banner.
- **Browser quirks:** iOS ignores `user-scalable=no` for pinch in some versions, so the app also sets `touch-action: none` on `#app/#hud/#game` and blocks `gesturestart`/`gesturechange`. Don't remove these. Audio needs a user-gesture `init()`.
- **Save schema and determinism:** don't add non-serializable objects to `Game` state, don't call `Math.random()` inside sim, don't mutate map generation without considering existing saves.
- **AI recursion/limits:** the AI must keep producing villagers/army/aging/fortifying; if you change production priorities, verify long-run behavior (resources don't deadlock, waves launch, no idle AI villagers due to blocked spawn cells).
- **Documentation drift:** if you add scripts, controls, storage keys, commands, files or mechanics, update `README.md` and this file (and `skill.md` recipes when workflow changes).

## 14. Known scope boundaries

- Single-player skirmish only; no multiplayer, networking, accounts, cloud sync or backend.
- Saves are browser-origin-local; moving between localhost, LAN IP and another device yields separate saves.
- No committed automated tests, CI pipeline or lint config. TypeScript strict checking plus browser verification is the quality gate.
- Raw concept art in `vibe_images/` is deliberately untracked; runtime assets live under `public/`.
