---
name: age-of-kingdoms-dev
description: Work on the Age of Kingdoms browser RTS — change simulation, balance, AI, procedural art, HUD, saves, rendering, or desktop/touch input, then verify in desktop and mobile Chromium. Use alongside agent.md for any feature, bug-fix, or polish task in this repository.
---

# Age of Kingdoms — Development Skill

This is the operational playbook for AI assistants making changes to this repository. [`agent.md`](agent.md) explains the architecture and invariants; this file is the repeatable workflow. [`README.md`](README.md) is the human guide.

## When to use

Use this skill whenever a request touches:

- gameplay balance, units, buildings, ages, resources, AI or map generation;
- HUD, command cards, selection panel, tooltips, title/help/pause/end screens, CSS;
- procedural unit/building/resource art, animations, particles, rendering or performance;
- mouse, keyboard, touch gestures, or the mobile quick bar;
- saving, loading, autosave, or browser storage;
- docs, build scripts, metadata or repository hygiene.

## Ground rules

1. **Read `agent.md` first.** It is the source of truth for invariants, coordinates, save format and input semantics.
2. **No runtime dependencies and no framework.** TypeScript + Vite + Canvas 2D + DOM/CSS + Web Audio only.
3. **Desktop and touch are both first-class.** Every command must be reachable without hover, right-click or a keyboard.
4. **Keep simulation deterministic and serializable.** Use the seeded RNG; never put non-serializable state on `Game` without handling `toSave()`/`loadFromData` and an AI save field if relevant.
5. **Do not break saves.** If persisted shape/semantics change, bump `SAVE_VERSION`, update keys/validation/UI, and test old/corrupt data rejection.
6. **Keep the 60 FPS budget.** Reuse cached canvases/sprites; measure with the built-in `renderer.fps` after visual changes.
7. **Finish with typecheck + build + a real browser check.** Do not claim UI work is verified without exercising it in Chromium (desktop and mobile contexts for HUD/input changes).
8. **Do not commit `dist/`, `node_modules/`, `vibe_images/` or ad-hoc test scripts.** Only commit source, docs, config and intentional assets.

## Fast start

```bash
npm install
npm run dev          # http://localhost:5173 and http://<lan-ip>:5173 (0.0.0.0)
npm run typecheck
npm run build
```

If the dev server is already running, reuse it. Don't leave stray servers or background processes when finished unless the user needs the server running.

## Browser verification harness

`playwright-core` is a dev dependency; drive an installed Chrome:

```js
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
```

Wait for the title animation (~0.7 s), tap/click `#btn-start`, then wait ~1.3 s for the loading curtain, world generation and first update. Record `pageerror` and console errors and fail the check if any appear.

**Projecting tile coordinates for clicks and assertions** (`worldToScreen` takes iso pixels, not tiles):

```js
const scr = (x, y) => page.evaluate(([x, y]) => {
  const r = window.__aok.renderer;
  const p = r.worldToScreen(1664 + (x - y) * 32, (x + y) * 16); // tile -> iso px -> screen
  return { x: Math.round(p.x), y: Math.round(p.y) };
}, [x, y]);
```

Recompute unit/tile screen positions after any pan/zoom, and pick free ground with `game.canPlace(type, 0, tx, ty)` rather than fixed pixels. `window.__aok` exposes `{ game, renderer, minimap, input, ui, audio, bank, startGame }` for inspection.

**Mobile context and multi-touch (CDP):**

```js
const mctx = await browser.newContext({
  viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
});
const mpage = await mctx.newPage();
const cdp = await mctx.newCDPSession(mpage);
const tp = (pts) => pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 }));

// two-finger tap at (x, y)
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp([{ x: x - 26, y }, { x: x + 26, y }]) });
await new Promise((r) => setTimeout(r, 45));
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
```

- Verify `document.body.classList.contains('is-touch')` and that `#touch-bar` is visible.
- Headless CDP dispatch can take 100–500 ms under load; the two-finger tap window is 700 ms. Keep waits ≥150 ms after gestures.
- Dispatch one-finger drags as `touchStart` → several `touchMove` → `touchEnd`; pinch/pan as two points moved together or apart. Multi-touch `touchEnd` uses an empty `touchPoints` array.
- Test both **844×390 landscape** and **390×844 portrait** (plus 667×375 and 360×640 if HUD CSS changed). Assert: no horizontal overflow, minimap below top bar, touch bar above bottom bar, command labels not clipped (`cmd-name.scrollHeight <= clientHeight`, cost bottom within cell).
- Screenshot and visually inspect at least one mobile and one desktop state when changing layout or art.

**Built-in scenario shortcuts (via `page.evaluate` after starting):**

- Spawn test soldiers: `game.spawnUnit(0, 'swordsman', x, y, true)`; issue orders via `game.setSelection(ids)` + `game.issueAttackMovePlayer(x, y)`.
- Select a villager programmatically for UI checks: `g.setSelection([id]); __aok.ui.selKey = ''; __aok.ui.refreshCommands(true); __aok.ui.rebuildSelection(true)`.
- FPS: read `__aok.renderer.fps` / `.rs` after a ~30–80 unit brawl; expect ~60 FPS at balanced quality on desktop-class headless Chrome.

## Recipes

### 1. Balance or data change

1. Edit `src/game/config.ts` (`UNIT_DEFS`, `BUILDING_DEFS`, `AGE_DEFS`, `NODE_DEFS`, `DIFFICULTIES`, `BUILD_ORDER`, start resources).
2. Check dependent logic in `game.ts`/`ai.ts` if a new field, cost kind, resource kind, tag or building capability is introduced.
3. Update the tables in `README.md` if stats/controls/costs changed; update `agent.md` if invariants changed.
4. Verify: start, train, one skirmish at 2× for a couple of minutes, check resources/production/waves; run `typecheck` and `build`.

### 2. Add or change a unit / building

1. `config.ts`: extend union type (`UnitType`/`BuildingType`), add def (costs, age, tags, bonuses, projectile/mounted, hotkey/hotkey-less), add to `BUILD_ORDER` or `trains`.
2. Sprites/icons: unit art in `unitsprites.ts` + `SpriteBank` lazy set; building art in `buildingart.ts` + `makeBuildingArtSet`/`buildingIcon`; verify both teams and construction variants render.
3. `game.ts`: training/spawn/pathing/combat/building tick paths should already be data-driven; handle any new special behavior explicitly (orders, abilities, pop, drop-off).
4. `ai.ts`: ensure the AI can consider/produce the new unit or building if it belongs to its tech tree; avoid deadlocks if costs are unaffordable.
5. UI: command cards, hotkeys, tooltip text, selection stats/role lines are generated from defs — confirm labels fit the 6×2 grid (and 48 px touch cells).
6. Update README tables and any `agent.md` invariants. Verify saves round-trip only if saved fields changed.

### 3. Add or change a UI command

1. Add a `UiCommand` in `refreshCommands()` (`src/game/ui.ts`) with stable `id`, label, role, desc, hotkey (avoid collisions), icon/iconUrl, cost, reqAge/active flags.
2. Handle the id in `executeCommand()`; route simulation actions through `Game` methods; route app-level actions through `UIActions` in `main.ts`.
3. Keep `commandKey()` correct so the grid rebuilds when relevant selection/age/affordability state changes. Add `data-tipkey` automatically via the existing render loop.
4. Test with mouse click and touch tap (`button.cmd[data-cmd="..."]`), verify locked/unaffordable/active styles, and check the touch cell measurements if label length changes.

### 4. Touch or input change

1. Read §7 of `agent.md`; keep mouse and touch sharing `handleCommandAt`, `clickSelect`, `boxSelect`, `updatePlacementAt`, `finishWallDrag`.
2. Single-finger modes: `pending`, `pan`, `box`, `wall`; multi session lives in `touchMulti` until all fingers lift. Never finalize a two-finger tap on the first `pointerup`.
3. Any new mode must be cleared/armed consistently by `beginPlacement`, `toggleBoxSelect`, `toggleCommandSelect`, `cancelModes`, `handleCommandAt`, and reported via `onModesChanged` → `syncTouchBar` / `getTouchModes()`.
4. Touch bar actions go through `UIActions` (`onTouchArmy/Box/Command/Home/Cancel`); don't reach into `main.ts` globals from `ui.ts`.
5. Verify desktop regression (click select, right-click command, drag box, wheel zoom, `H`, `C` wall drag, Esc) **and** mobile gestures (tap, 1-finger pan, pinch, 2-finger pan without command, 2-finger tap contexts, Box, Command, Keep, Idle, Cancel, wall drag, gate/house tap placement, placement cancel). Re-run mobile after CSS changes because hit targets move.

### 5. Animation, art or rendering change

1. Respect `UNIT_FRAMES = 4` and `unitSpriteIndex(dir, frame)`; frames mean idle / walk / windup / strike. `attackAnim` drives combat and work swings; keep reset semantics on order change.
2. Procedural sprites are cached in `SpriteBank`; add caches rather than recomputing per frame. Avoid gradients/Path2D/new canvases in hot loops.
3. Preserve `groundCanvas`/fog batching, minimap base caching and adaptive resolution. Measure `renderer.fps` and `renderer.rs` in a battle before/after.
4. Visually inspect desktop and mobile screenshots; verify fogged entities, selection rings, ghosts, wall masks and open/closed gates.

### 6. Save/load or schema change

1. `src/game/save.ts` owns the bundle format and `SAVE_VERSION`; `game.ts` owns `GameSave`, `toSave()`, `loadFromData()`; `ai.ts` owns `AISaveData`.
2. Bump version and storage keys for breaking changes; validate early in `readSaveSlot`; keep `null` failure paths handled by UI (`refreshSaveSlots`, `refreshContinue`, toasts, loading curtain hide).
3. In tests: save to slot I and autosave, inspect localStorage, reload, Continue; corrupt a slot and confirm it is rejected; confirm `toSave()` has no derived/non-serializable fields and load resets transient fields.
4. Update README save-system bullets and `agent.md` §9.

## Quality gates

Before reporting completion, confirm:

- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] Browser verification ran with zero `pageerror`/console errors.
- [ ] Desktop flow still works (title → start → select/command → pause/help).
- [ ] For HUD/input changes: touch landscape + portrait flows pass, no clipped labels, no overflow.
- [ ] Save/load round-trip still works if touched entities/storage/UI changed.
- [ ] Performance sanity checked if rendering/sim hot paths changed.
- [ ] Docs (`README.md`, `agent.md`, `skill.md`) updated when behavior, commands, controls, files or storage keys change.
- [ ] Git status contains only intentional files (no `dist/`, `node_modules/`, scratch test scripts, screenshots beyond `docs/screenshots/`).

## Handoff note

In the final message, state what changed, which checks ran and their results, and any known limitations that were not verified (for example, real-device Safari behavior). Keep it short and evidence-based.
