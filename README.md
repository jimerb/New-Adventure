# Adventure · The Continuous Kingdom

[Play locally](http://127.0.0.1:5173/) · [Illustrated guide](documentation/reviews/wayfarer.html) · [Implementation plan](documentation/ImplementationPlan.md)

Three gates, one free hand and a chalice that belongs in Yellow Castle. The first-person game runs in a desktop browser. The same menu leads to the separate Classic engine, the field atlas and the illustrated guide. Choose **Guided walk** for a 28-second tour of the castles, a lantern star and a dragon encounter. It runs separately from your saved game. The development server can record the walk to `test-results/guided-walk.webm`.

## Play

Choose **New adventure**, leave **Show a trail to the next objective** checked, and select **Enter the kingdom**. Seed **1** is a good introduction. Leave the seed blank for a new arrangement. Try **Gentle** to practice, **Adventure** for the standard pace, or **Brave** to test a well-timed dodge. Starting a journey replaces the previous save in this browser.

| Keyboard and mouse | Standard controller | Action |
| --- | --- | --- |
| WASD, mouse or arrows | Left and right sticks | Walk and look |
| Shift, Space | LB, A | Run, hop |
| E or right click | X | Pick up or swap, unlock, deploy, return the chalice |
| F or left click | RT | Strike with the sword or drive off an approaching bat |
| Q or middle click | B | Set down the held object on clear floor |
| W or S on a ladder | Left stick | Cross or reverse |
| R | Y | Fold and take the ladder from either side, dropping the item you carry nearby |
| L | RB | Toggle the lantern |
| B | D-pad up | Toggle the floor trail |
| M | View | Open and close the atlas |
| Esc | Menu | Pause, release the mouse, resume |
| F10 | Pause → Full screen | Enter or exit full screen |
| G | — | Open the Give item practice tool |

**Drop** appears beside the item in your hand. Use **Q**, middle click, or **B** on Xbox. You can also open Pause and choose **Drop … and resume**. Picking up a loose item or folding the ladder automatically leaves your previous item on clear ground nearby. The message tells you where it landed.

To use an Xbox controller, focus the game and press a controller button. Look for **Controller connected** on the title screen. The HUD follows your last input. In menus use the D-pad up and down to highlight options, left and right to adjust values, **A** to select and **B** to return. In the atlas use the right stick to pan, **LB / RB** to zoom, **Y** to recenter and **B** or **View** to go back. The game pauses if the active controller disconnects.

Turn or slow down to thread corners. A sustained straight sprint gets faster on clear ground. Face the marked low wall to set the ladder, then walk forward into it. A held magnet pulls nearby visible objects onto free ground. A valid arc can carry them over a low wall. Full walls and closed gates stop the pull.

Press **M** to open the map centered on your blue heading arrow. North stays up. Light corridors are reachable on foot, dark gray areas are cut off, red gates are locked, teal stripes mark stairs and amber stripes mark ladder walls. Choose a castle under **Walking directions** for a blue route to its entrance. **Show full route** frames the entire walk. Scroll to zoom, drag to pan, and use **Recenter** to return to your position. **Fit area** shows the region. Press **M** again to return.

Castle direction signs are on by default. You can turn them off in **Settings → Castle direction signs**. Both Black and White gates can be reached from Yellow without the ladder. A gate still needs its key. Some treasures in side rooms may require climbing.

**Floor trail → Current quest** guides you to the next objective. The Blue Maze walk, its ladder shortcut and the White Castle trails stay in place so you can pick them up along the way. Castle directions take priority on the map and leave the trail in the world alone. Clear the castle selection to see the floor trail again. The three optional lantern stars are in the Blue, Purple and Orange rooms below ground.

Choose **Dragon practice** on the title screen to face any dragon with the sword. Pause for a rematch or switch opponents. Practice leaves your saved quest alone.

During a fight, hearts are yours and diamonds belong to the dragon. **Sidestep a bite** when the jaws open, or strike just before the snap to parry. **Jump a stomp** as the red bar fills, or back out of the ring. A missed attack leaves a green opening. Face the dragon and use **F**, **left click** or **RT** to deal double damage. You can also run past. Blue sparks mean the scales blocked your swing.

Each hit costs one heart. After six seconds out of combat you start to heal. Losing the last heart returns you to the Yellow forecourt with your item at your feet. Open gates and damage to dragons persist. A slain dragon stays on the ground and you can walk over it.

The bat warns before it takes a loose item. Press F to repel it, or follow the violet sparks to the drop. It leaves your hand, deployed ladder and Magic Dot alone.

**Settings → Xbox layout, mouse & keyboard controls** shows a live controller diagram and lets you remap keys. Move the sticks and try the buttons here without changing your game. Press **B** to leave the diagram. **Mouse sensitivity** and **Right stick turn speed** save independently. The right stick starts at 105° per second at full tilt, with finer movement near the center. Adjust **Invert vertical look** for both devices.

If the browser declines mouse capture, moving the mouse still turns the view. Move to an edge to keep turning, then pull back to stop. Hold **Alt** to move the free pointer without turning. The arrow keys also work. Choose **Resume without mouse capture** on Pause to keep the cursor free.

Select **Full screen** from the title, Pause or Settings. Press **F10** again or pause and choose **Exit full screen**. Some embedded browsers restrict full screen, mouse capture or controllers. In that case open the [game in a desktop browser](http://127.0.0.1:5173/). A click or keypress may be needed to start browser audio.

## Saves and practice

The game saves locally about every three seconds, on interactions and at pause. Use the same browser profile and address to continue. An interrupted ladder climb reloads at the starting foot. **Step back to safety** on pause uses recent clear ground without removing your items. A blocked browser save falls back to this tab's memory until storage works again. Closing or refreshing the tab then loses unsaved progress.

**Settings → Teleport to a castle** puts you outside the selected gate with your current gear and locks intact. Like **Visit** and **Give item**, this starts a separate practice session during a seeded quest. Return to **Main menu → Continue** to restore the quest. Giving equipment relocates the original. Practice finishes do not earn records. The best finish is kept for up to 50 seed, generator and challenge combinations. Choose **Keep exploring** after victory for a final discovery. The clock stops and surviving dragons leave the roads.

## Run and verify

Use Node.js 22.12+ or 24, pnpm and a WebGL 2 desktop browser. In a fresh checkout run `pnpm install --frozen-lockfile` first. The Windows launcher can also use the local Codex Node runtime when dependencies are present.

```powershell
.\Start-Adventure.ps1
```

Open [the game](http://127.0.0.1:5173/) or [the guide](http://127.0.0.1:5173/documentation/reviews/wayfarer.html). Ctrl+C stops the server. The equivalent development command is `pnpm dev`.

```powershell
pnpm test
node scripts/review-kingdom.mjs
pnpm build
.\Start-Adventure.ps1 -Mode preview
```

The review script regenerates [geometry, placement and travel checks](documentation/reviews/kingdom-validation.json) and the [current overhead drawing](documentation/reviews/kingdom-overhead.svg). It runs seven straight approaches from rest in Adventure seed 1, including the road past the dragon. Each must finish within eight seconds. The separate route estimates include turns through the mazes.

Preview serves [dist](http://127.0.0.1:4174/) over HTTP with local models, Classic and documentation. Production builds may show a size warning because the physics library includes WebAssembly. Building does not publish anything.

## Source notes

- `src/main.js` handles the screens and input loop. `src/modern/` holds the game, Three.js renderer and Rapier simulation. Classic stays in its own iframe and uses the earlier engine files.
- [Map 1.1](documentation/deliverables/adventure-map.json) provides the source rooms and item sockets. `surface-spacing.js` and `kingdom.js` apply the latest spacing and `gallery-12` migration. The surface road spans 108 m. The gold labyrinth and its side rooms share a floor at −5.2 m. ST-D1 is the only stair down to that region.
- `quests.js` uses generator `wayfarer-1`. It checks connected floor regions with every gate closed, adds gate and ladder dependencies, verifies clear item placements and rejects cycles. The seed identifies a placement within this generator. Earlier Python planning fixtures use a different sequence.
- [Artwork](documentation/Adventure-Art-Assets/README.md) supplied the visual direction and the title background. The browser renders fitted architecture, props, lighting, stonework and animated creatures. The two GLB exports in `public/models` are sufficient to play. [Blender source](tools/creatures.blend) and [rebuild script](tools/forge-creatures.py) accompany them. Running `blender --background --factory-startup --python tools/forge-creatures.py` with Blender 5.3 rebuilds both exports and the source scene. Preserve any hand edits before regenerating.
- [Milestone 3](documentation/reviews/index.html?milestone=3), [Blue Maze audit](documentation/reviews/Blue-Maze-Consolidation.md) and [lower-region audit](documentation/reviews/Lower-Region-Accuracy-Audit.md) document earlier geometry. The original root analysis documents describe the earlier engine study.
