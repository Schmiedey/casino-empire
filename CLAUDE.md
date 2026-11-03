# Casino Empire - 2D Isometric Tycoon Specification

## 1. Tech Stack & Architecture
- **Rendering:** HTML5 `<canvas>` using 2:1 Isometric projection (`TILE_WIDTH = 64`, `TILE_HEIGHT = 32`).
- **UI Overlay:** Vanilla HTML/CSS (`style.css`, no framework) positioned absolutely over the canvas (top rail, bottom chip dock, modal office).
- **Code Structure:** Modular ES6 JavaScript (`main.js`, `state.js`, `iso.js`, `pathfinding.js`, `entities.js`, `economy.js`, `ui.js`).
- **Game Loop:** `requestAnimationFrame` for smooth 60fps rendering/movement, paired with a decoupled simulation tick (`1 tick = 500ms` at 1x speed, adjustable to 0x, 1x, 2x, 4x).

## 2. Core Coordinate & Depth Math (`iso.js`)
- `gridToScreen(gx, gy)`:
  - `screenX = (gx - gy) * (TILE_WIDTH / 2) + camera.x`
  - `screenY = (gx + gy) * (TILE_HEIGHT / 2) + camera.y`
- `screenToGrid(sx, sy)`: Inverse matrix math accounting for `camera.x`, `camera.y`, and `camera.zoom`.
- **Painter's Algorithm (Depth Sorting):** Every renderable object (tiles, furniture, walls, NPCs, staff) must be sorted each frame by `(gridX + gridY)` ascending before drawing so foreground objects overlap background objects cleanly.

## 3. Data Models (`state.js`)
- **GameState:** `cash` (starts at $50,000), `reputation` (0.0 to 5.0 stars), `tickSpeed` (0, 1, 2, 4), `day`, `timeOfDay`, `gridSize` (24x24 default), `selectedTool`.
- **Placeable Catalog:**
  - `slot_machine`: 1x1 footprint, Cost: $1,000, Upkeep: $20/hr, Capacity: 1, Bet: $15, HouseEdge: 0.12, PlayDuration: 4 ticks.
  - `blackjack_table`: 2x2 footprint, Cost: $5,000, Upkeep: $100/hr, Capacity: 4, RequiresDealer: true, Bet: $100, HouseEdge: 0.04, PlayDuration: 8 ticks.
  - `roulette_table`: 2x3 footprint, Cost: $8,000, Upkeep: $150/hr, Capacity: 6, RequiresDealer: true, Bet: $150, HouseEdge: 0.06, PlayDuration: 10 ticks.
  - `drink_bar`: 2x1 footprint, Cost: $3,000, Upkeep: $60/hr, Capacity: 3, Price: $25, Restores: `thirst = 0`, Boosts: `riskTolerance +0.05`.
  - `cashier_cage`: 2x2 footprint, Cost: $4,000, Upkeep: $80/hr, Capacity: 2.
  - `atm`: 1x1 footprint, Cost: $1,500, Fee: $10, Restores: `npc.cash += $200` (once per visit).
  - `restroom`: 2x2 footprint, Cost: $2,500, Upkeep: $40/hr, Restores: `bladder = 0`.
  - `decor_plant` / `lounge_sofa`: 1x1 / 2x1 footprints, boosts local tile `appeal` radius.

## 4. Autonomous NPC State Machine (`entities.js`)
- **Attributes:** `id`, `x`, `y`, `targetX`, `targetY`, `path[]`, `cash` ($100–$2,500), `initialCash`, `thirst` (0–100), `bladder` (0–100), `happiness` (0–100), `tilt` (0–100), `thoughtBubble` (`{text, icon, timer}`).
- **States:**
  1. `ENTERING`: Spawns at doorway tile `(0, 12)`, selects an open game weighted by game appeal and distance.
  2. `WALKING`: Follows A* path array tile-by-tile (`pathfinding.js`).
  3. `GAMBLING`: Occupies a slot at target furniture. Every `PlayDuration` ticks, resolves bet:
     - Roll `Math.random()`. If `< (0.5 - HouseEdge / 2)`, NPC wins (`cash += bet`, casino loses `bet`, happiness +10, bubble `"Win!"`).
     - Else casino wins (`GameState.cash += bet`, `npc.cash -= bet`, floating green `+$` text spawns on canvas).
  4. `SEEKING_AMENITY`: Triggered when `thirst > 75` (bubble `"Thirsty"`, routes to `drink_bar`), `bladder > 80` (routes to `restroom`), or `cash < minBet` (routes to `atm` once; if already used ATM, bubble `"I'm broke"` and transition to `LEAVING`).
  5. `LEAVING`: Routes back to entrance tile, updates casino `reputation` based on final `happiness`, despawns.

## 5. Staff & Alert System
- **Dealers:** Assigned to table games; tables without dealers cannot accept guests and trigger a top-right `"! Staffing Alert"`.
- **Security Guards:** Patrol random floor waypoints; reduce guest `tilt` buildup and intercept cheaters (rare NPC spawn type that flips HouseEdge negative until caught).
- **Janitors:** Clean floor trash/spills spawned by high-thirst guests to prevent reputation penalties.

## Build phases
1. Isometric engine, camera, HUD, dock, placement ghost (`index.html`, `iso.js`, `state.js`, `main.js`).
2. A* pathfinding + guest AI loop (`pathfinding.js`, `entities.js`).
3. Staff, house-edge tuning, finance dashboard (`economy.js`, `ui.js`).

Keep files under 400 lines; split rendering helpers into `renderer.js` if needed. Art is modeled and pre-rendered in Blender by the scripts in `tools/art`, never hand-placed binaries: change the script and re-render.

## Implementation notes (all three phases are built)
Run: `python3 tools/serve.py`, then open http://localhost:5173 (ES modules need http; this server also disables caching so edited modules always reload). Fonts load from Google Fonts.

Files: `state.js` (catalog, GameState, ledger via `earn()`), `iso.js`, `assets.js` (atlas loading, drawing, alpha hit tests), `art.js` (object layers, picking), `sprites.js` (people, bubbles, trash), `renderer.js`, `sound.js` (synthesized effects, ambience, music), `pathfinding.js` (A*), `entities.js` (guest AI), `staff.js`, `economy.js`, `events.js` (hourly crowd curve, random events), `goals.js` (license track, win condition), `ui.js` (inspector + Finance/Research/Goals/How to play pages), `hud.js` (rail, chip dock, tray, toasts), `save.js` (localStorage autosave each in-game hour), `main.js` (loop, input, title screen).

Art pipeline (`tools/art`): `build_all.sh people props icons room hero` renders with Blender (finished frames are skipped, so delete a PNG in `tools/art/out` to redo it), then `python3 tools/art/pack.py` builds `assets/`. Sprites use a true 2:1 ortho camera (30 degree elevation) at 3x the base tile size. Each prop has body, shadow, glow and bloom layers; people have 5 rendered facings (3 mirrored) with idle, 6 walk and 2 play frames.

Shipping: `sh tools/package.sh` zips the playable files to `dist/` (git-ignored); `.github/workflows/pages.yml` deploys to GitHub Pages from `main`. `favicon.svg` is a hand-written vector, the one asset not made in Blender. There is no `og:image` because social cards need an absolute URL; add one once there is a domain.

Balance test: `node tools/balance.mjs <bot|slots|slots-cage|tables> [days]` runs the real simulation headlessly.

Art direction: Las Vegas 1962. Walnut, brass, baize, oxblood fan carpet, ledger paper. Limelight for display type, Barlow Semi Condensed for the interface. The bulb-lit bankroll marquee is the one showy UI element; keep everything around it quiet. No emoji in the interface.

Deviations from the spec above, made for balance:
- 1 tick = 1 game minute (60 ticks per hour), so games resolve enough rounds per hour to pay for upkeep.
- Upkeep per hour: slot $8, blackjack $45, roulette $80, bar $25, cage $30, restroom $15. Wages: dealer $20, guard $15, janitor $10.
- Added research-gated games (Diamond Slot, High Roller Poker, VIP Baccarat) and perks (Ad Campaign, Staff Training); decor costs $250 / $600.
- Cashier Cage: capacity 4. Guests up $40+ stop there on the way out (+12 happiness, 3% tip); guests up $500+ who can't reach one lose 12 happiness.
- Guest cap and arrivals follow the hour of day (x0.35 dead hours to x1.75 evening rush). About one random event a day.
- Reputation: each departing guest moves it 2.5% toward (happiness + 15) / 20. Stars also set guest wealth (cash x (0.6 + 0.2 x stars)) and whale odds (4% per star, from 3 stars).
- Bankruptcy at -($5,000 + 40% of asset resale value), with a warning each hour while overdrawn.
- Goals complete at most once per in-game hour, so each gets its moment.
- Win: $1M net worth and 3.5 stars at the same time, after the earlier goals. The game continues after winning, with three post-win goals (75 guests at once, 4.0 stars, $10M).
- Settings tab (in the office modal): separate sound-effects and music volume sliders (stored in `casino-empire-audio` with the mute switches), plus save export (copies the autosave JSON) and import (validated, needs a second click to confirm, then reloads). The modal tab row scrolls sideways on narrow screens.
- Threats (`events.js`): a 3-hour "Card sharps in town" wave raises the cheater spawn rate from 4% to 30% (guards counter it); a rival casino can poach one staff member (60% fail with Staff Training researched, needs 2+ staff); health inspector fines scale to 1% of net worth (min $1,000). Event chance per hour is 5%, rising to 8% once the third goal is done. The balance bot rehires poached staff.
- Floor wings: the room is baked at 24x24, but play starts on the first 12 columns (x < 12). Wings of +4 columns cost $30k / $75k / $150k (`FLOOR_STEPS` in `state.js`), bought from the left column or the top of the Build tray. Locked tiles are dimmed behind a brass rope, not walkable, and not buildable. Saves from before wings open whatever columns their objects already use.
- Trash costs reputation every tick (up to 10 pieces count), so janitors are the cheapest way to raise stars; a HUD alert shows at 8+ pieces. The Finance page reports why guests left (exit reasons fade by half each night) with a one-line fix.
- Controls: WASD/drag pan, wheel zoom, R rotate, Esc cancel, Space pause, 1/2/3 speed, M mute, click a placed object to inspect (bet + house edge sliders).
- Difficulty (`DIFFICULTY` in `state.js`, picked on the title screen, saved with the game): Easygoing $75k / 50% credit / 0.7x events / 0.9x costs; Standard is the intended game; High Stakes $40k / 30% credit / 1.4x events / 1.15x costs. Standard must stay winnable by the bot; High Stakes is where losing happens.
- Novelty fade (`appealOf`): each extra copy of the same game costs 3% appeal, down to 70%. A mild nudge toward a varied floor, not a hard cap.
- Balance sweeps: `node tools/sweep.mjs [seeds=12] [days=120] [easy|standard|hard]` runs the bot on seeds 1..N in parallel; `node tools/balance.mjs bot 120 <seed> [difficulty]` replays one seed exactly (it replaces `Math.random`). Compare builds on the same seeds. Reference, 16 seeds: before this work 16/16 won, median day 49; now Standard 16/16 won, median day 51; High Stakes 7 won, 4 bankrupt, 5 unfinished at day 120.
- Money sinks (`upgrades.js`): three research perks (Plush Carpet, Neon Marquee, Valet Parking), timed promotions (Radio Spot, Billboard, Headline Act, bought on the Research tab, saved as `promo`), and per-game renovations (3 levels, +10% appeal each, saved as `level`). The balance bot does not use them, so the sweep numbers above are unchanged.
- `tutorial.js` is a four-step opening checklist derived from the floor (no saved state). `finale.js` builds the win/bankrupt stats card and the "Copy results" text. Touch: pinch zoom and two-finger pan in `main.js`, and a Rotate button shown on coarse pointers while a build tool is held.
