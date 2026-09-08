# Adventure · The Continuous Kingdom

A browser-based first-person Adventure, currently at the **Milestone 1 movement review**. The yellow approach, enclosed gatehouse and return hall, five blue-maze rooms and connecting road are one continuous physical space. The original Classic engine remains available from the menu.

The governing plan is [documentation/ImplementationPlan.md](documentation/ImplementationPlan.md). Read [the review notes](documentation/reviews/Milestone-1.md) before planning the next stage.

## Run on this computer

From PowerShell in this project:

```powershell
.\Start-Adventure.ps1
```

Open **http://127.0.0.1:5173/** in desktop Chrome or Edge. Click **New Adventure** directly in the browser to capture the mouse. Escape releases it and pauses. If the browser declines capture, the pause menu offers **Play with keyboard look**; WASD moves and the arrow keys turn/look. The in-app preview can be used this way too.

The launcher uses Node on PATH or the installed Codex runtime. Dependencies are already installed in this working copy. On a fresh checkout, install Node 22.12+ or Node 24 and pnpm, then:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

To stop the local server, press Ctrl+C in its terminal. Nothing is published by running these commands.

## Controls and review route

| Control | Action |
|---|---|
| WASD | Walk at 3.5 m/s |
| Mouse / arrow keys | Independent look |
| Shift | Run at 5.5 m/s |
| Space | Limited hop; clears the 0.45 m ledge |
| E | Inspect the aimed surface within 3 m |
| L | Toggle the permanent lantern for lighting comparisons |
| M | Pause and open source-room IDs / collision outlines |
| Escape | Pause and release the mouse |

Start at yellow, enter the open gate, inspect the roof and try the stairs on the left. Return outside, turn south to the main road, then west to the blue-maze entrance. The road is intentionally still at the plan's full scale. Use **Review map & entry points** to revisit the stair, ledge, blue rooms or lantern bay quickly. These entry jumps are explicit development tools; ordinary traversal has no loading screens or teleports. **Watch a short guided walk** demonstrates the same movement controller through several fixtures, with cuts between named entries.

Settings include sensitivity, FOV and inverted vertical look. The camera has no head bob or automatic roll. Losing window focus, hiding the tab or releasing mouse capture pauses movement and clears held keys.

## What this build does and does not contain

This is a blockout for judging scale, movement and lighting. The yellow gate is raised for the review. The lantern uses no inventory slot. The small black object in the lighting bay is a visibility probe, not a puzzle item. Keys, carrying, ladder deployment, creatures, randomization and the complete kingdom are the next milestones. Blender production starts after the relevant dimensions and interactions are proven.

Continue restores the last supported, unobstructed player position and camera direction in this **movement fixture only**. It does not promise a compatible future gameplay save. Settings and progress use separate `adventure.modern.*` browser-storage keys. Browser storage is local to the exact site origin. Classic retains its existing reset behavior and has no save feature in this baseline.

## Build and verify

```powershell
.\Start-Adventure.ps1 -Mode test
.\Start-Adventure.ps1 -Mode build
.\Start-Adventure.ps1 -Mode preview
```

The preview runs the `dist/` build at **http://127.0.0.1:4174/**. Equivalent commands are `pnpm test`, `pnpm build` and `pnpm preview --port 4174`. Serve `dist/` through HTTP; the modern game does not run via `file://`. Classic and its assets are copied into the build unchanged. The Three.js renderer and Rapier WebAssembly are bundled locally; play makes no CDN requests.

The initial JavaScript bundle includes the collision engine and is approximately 3.5 MB uncompressed / 1.25 MB gzip. Vite reports a bundle-size advisory; this is a successful build, not a failed check. Loading optimization and browser-wide performance qualification remain later work.

## Project layout

- `src/modern/`: continuous map importer, Rapier capsule simulation, Three.js presentation, overhead view and versioned movement saves.
- `src/main.js`, `index.html`: application lifecycle, menu, input, pause and review controls.
- `src/core/`, `src/debug/`, `src/spike/`: preserved Classic engine and historical camera experiment.
- `documentation/deliverables/adventure-map.json`: authoritative map 1.1 interchange; imported directly. `documentation/build_map.py` remains the map authoring source.
- `documentation/Adventure-Art-Assets/`: all 20 original reference PNGs and a SHA-256 asset manifest. No production Blender models yet.
- `tests/`: repeatable movement and persistence regression checks.
- `documentation/reviews/`: implementation findings and review recording.

The older root `DECISIONS.md`, `ANALYSIS.md`, `MAPS.md` and camera spike describe the original investigation. Current first-person direction and map 1.1 take precedence.
