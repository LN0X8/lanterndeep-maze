[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/LN0X8/lanterndeep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/LN0X8/lanterndeep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/bounty?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lanterndeep

An original top-down maze adventure for the make.fun bounty. You are a lantern-bearer descending into a sunken stone labyrinth. Each depth is a procedurally generated maze where your lantern reveals the halls around you and maps your journey onto parchment.

## Story
Deep beneath the forgotten ruins lies Lanterndeep, a sprawling sunken labyrinth of ancient stone and creeping shadow wisps. Armed only with a flickering lantern, you must descend through three increasingly complex subterranean depths. Collect the 3 Sun Relics hidden within dead ends to unseal the glowing exit portal, survive the patrolling shadow wisps, and escape the depths.

## Features
- **Procedural Mazes**: Seeded PRNG (`?seed=N`), recursive backtracker with loop knockout, deterministic across 3 expanding depths.
- **Dynamic Lighting & Fog**: Lantern glow reveals surrounding halls; explored areas remain dimly visible on parchment.
- **Parchment Minimap**: Real-time map filling as you explore, marking discovered relics and exit portal.
- **Auto-Walk Pathfinding**: Click any reachable floor tile to trigger A* shortest path navigation along corridors.
- **Shadow Wisps**: Corridors patrolled by floating wisps that inflict damage and knockback upon contact.
- **Procedural WebAudio**: Immersive synthesized sound effects (footsteps, pickup chimes, portal activation, hurt grunts, win fanfare) with a mute toggle.
- **Demo Modes**: Instant rendering modes (`?demo=start`, `?demo=play`, `?demo=win` with `&seed=1`) for automated screenshots and previewing.

## Controls
- **WASD / Arrow Keys**: Smooth movement through corridors.
- **Shift**: Sprint.
- **Mouse Click**: Auto-walk to any explored floor tile.
- **P / Esc**: Pause / Resume.
- **R**: Restart run.
- **M**: Mute / Unmute audio.
- **Enter / Space**: Start game or restart from end screens.

## How to Run Locally
1. Install Node.js (version 22+ recommended).
2. Start the local development server:
   ```bash
   node serve.ts
   ```
3. Open your browser at `http://localhost:8080`.
4. Test dossier generation and package bundling:
   ```bash
   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
   ```

## Demo Modes
- `http://localhost:8080/?demo=start&seed=1` — Start screen
- `http://localhost:8080/?demo=play&seed=1` — Mid-game play view with 2/3 relics collected and active wisp
- `http://localhost:8080/?demo=win&seed=1` — Win summary screen with stats
