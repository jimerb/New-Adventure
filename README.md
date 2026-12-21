# Adventure · The Continuous Kingdom

[Play locally](http://127.0.0.1:5173/) · [Illustrated guide](documentation/reviews/wayfarer.html) · [Implementation plan](documentation/ImplementationPlan.md)

Three gates, one free hand and a chalice that belongs in Yellow Castle. The first-person game runs in a desktop browser. The same menu leads to the separate Classic engine, the field atlas and the illustrated guide. Choose **Guided walk** for a 28-second tour of the castles, a lantern star and a dragon encounter. It runs separately from your saved game. The development server can record the walk to `test-results/guided-walk.webm`.

## Play

Choose **New adventure** to roll a six-digit seed. Keep it, clear it to roll again on entry, or type a number or phrase to replay a journey. Seed **1** is a good introduction. Leave **Show a trail to the next objective** checked and select **Enter the kingdom**. Try **Gentle** to practice, **Adventure** for the standard pace, or **Brave** to test a well-timed dodge. Starting a journey replaces the previous save in this browser.

The roads, castles and mazes stay put. The seed changes where you find keys, equipment and the chalice, which dragon you meet and how the bat hunts. Try **2** for a choice of all three castles from the start, **14** for a journey across two ladder vaults or **109** for a trip to the eastern rooms.

| Keyboard and mouse | Standard controller | Action |
| --- | --- | --- |
| WASD, mouse or arrows | Left and right sticks | Walk and look |
| Shift, Space | LB, A | Run, hop |
| E or right click | X | Pick up or swap, unlock, deploy, return the chalice |
| F or left click | RT | Strike with the sword or drive off an approaching bat |
| Q or middle click | B | Set down the held object on clear floor |
| W or S on a ladder | Left stick | Cross or reverse |
| 1–4 (top row or keypad), scroll wheel | D-pad left or right | Select a slot or cycle through equipment |
| R | Y | Fold and take the ladder from either side |
| L | RB | Toggle the lantern |
| B | D-pad up | Toggle the floor trail |
| M | View | Open and close the atlas |
| Esc | Menu | Pause, release the mouse, resume |
| F10 | Pause → Full screen | Enter or exit full screen |
| G | — | Open the Give item practice tool |

**Settings → Carry up to four items** starts on. Your newest pickup goes into the first free slot and becomes active. The gold border marks the item in your hand. Select the sword to strike, the ladder to deploy it or the magnet to attract loose gear. Keys, the Magic Dot and the chalice work from any slot when you press Use. The wheel skips empty slots during play and zooms when the map is open.

**Drop** sets down only the selected item. Use **Q**, middle click or **B** on Xbox. When all slots are full, pickups and ladder recovery swap out your selected item on clear ground nearby. Turn off four-item carry for the original one-item rule. Existing extras stay available until you use or drop them.

To use an Xbox controller, focus the game and press a controller button. Look for **Controller connected** on the title screen. The HUD follows your last input. In menus use the D-pad up and down to highlight options, left and right to adjust values, **A** to select and **B** to return. In the atlas use the right stick to pan, **LB / RB** to zoom, **Y** to recenter and **B** or **View** to go back. The game pauses if the active controller disconnects.

Turn or slow down to thread corners. A sustained straight sprint gets faster on clear ground. Face the marked low wall to set the ladder, then walk forward into it. A held magnet pulls nearby visible objects onto free ground. A valid arc can carry them over a low wall. Full walls and closed gates stop the pull.

Press **M** to open the map centered on your blue heading arrow. North stays up. Light corridors are reachable on foot, dark gray areas are cut off, red gates are locked, teal stripes mark stairs and amber stripes mark ladder walls. Choose a castle under **Walking directions** for a blue route to its entrance. **Show full route** frames the entire walk. Scroll to zoom, drag to pan, and use **Recenter** to return to your position. **Fit area** shows the region. Press **M** again to return.

Castle direction signs are on by default. You can turn them off in **Settings → Castle direction signs**. Both Black and White gates can be reached from Yellow without the ladder. A gate still needs its key. Some treasures in side rooms may require climbing.

**Floor trail → Current quest** guides you to the next objective. To choose your own route, select **Unlock Black Castle**, **Unlock White Castle** or **Unlock Yellow Castle**. The trail leads you to any keys or ladder you need, then returns to the quest once the gate opens. Walking directions to a castle take priority on the map and leave the trail in the world alone. Clear the castle selection to see the floor trail again.

**Settings → General → Only show the next few steps** limits the floor trail to eight dots. The map still shows the full route. Press **B** to toggle the trail.

**Floor trail → Optional · lantern stars** leads to the Blue, Purple and Orange rooms underground. Walk near a floating star to collect it without using an item slot. Each star adds three metres of light, bringing the reach from 13 to 16, 19 and finally 22 metres.

Choose **Dragon practice** on the title screen to face any dragon with the sword. Practice leaves your saved quest alone.

Open **Give item** from Pause, the map or **G**. Select a picture to equip the original item. You can choose several before resuming. The gold border marks the item in your hand. With a full belt, a new item drops the one in your hand. Use the arrow keys and **Enter** or the D-pad and **A** to choose. **G** or the controller **Menu** button resumes play. **Esc** or **B** goes back.

During a fight, hearts are yours and diamonds belong to the dragon. **Sidestep a bite** when the jaws open, or strike just before the snap to parry. **Jump a stomp** as the red bar fills, or back out of the ring. A missed attack leaves a green opening. Face the dragon and use **F**, **left click** or **RT** to deal double damage. You can also run past. Blue sparks mean the scales blocked your swing.

Listen for breathing nearby and a rising growl before the jaws snap. In the lower passages, a small ring in a puddle means a drip. Wider ripples warn of a dragon’s footsteps. A double thump means you lost a heart. A slain dragon stays on the ground and you can walk over it.

**Settings → Gameplay → Health recovery** restores one heart every 20 seconds outside combat by default. Choose 0 for instant full health after combat or set 1–240 seconds per heart. The countdown beside your hearts stops while paused and restarts if you fight again. Losing the last heart still triggers capture.

**Settings → Gameplay** lets you choose a temperament for each dragon. Yorgle, Grundle and Rhindle trade places between the road, the lower passages and Black Castle. Each keeps its own attacks and temperament. A hunter searches around corners near your last sighting. Locked gates stop pursuit. Take the stairs to break a chase. The challenge chosen at the start controls health and attack timing.

**Chalice Hunt** starts on. Picking up the chalice makes guards patrol, patrols hunt and hunters search longer. Switching to the sword keeps the hunt going. Dropping the cup can draw a nearby dragon to the spot. Follow the glowing sun and torches home to Yellow Castle. Choose **All guards · Hunt off** for a quieter journey.

Losing your last heart normally returns you to Yellow with the selected item at your feet. On Adventure and Brave, if the chalice is in your hand or on your belt, you recover nearby with your gear and six seconds of protection. Gentle keeps the return to Yellow. Open gates, deployed ladders and damage to dragons persist.

The chalice rises in a golden sunburst for eight seconds before the results appear. **Esc** or **Menu** skips it. Choose **Watch the celebration again** to replay it without affecting your time. For a quick test, open **Map → Review entry → Chalice pedestal · Yellow Castle → Visit**, use **Give item** for the chalice, resume and press **E**.

The bat hunts above ground, below ground or on both levels. Its reach, warning time, rest between raids and flight path depend on the seed. Press **F** to repel it, or follow the violet sparks to the drop. It leaves carried items, the deployed ladder and the Magic Dot alone.

**Settings → Xbox layout, mouse & keyboard controls** shows a live controller diagram and lets you remap keys. Move the sticks and try the buttons here without changing your game. Press **B** to leave the diagram. **Mouse sensitivity** and **Right stick turn speed** save independently. The right stick starts at 105° per second at full tilt, with finer movement near the center. Adjust **Invert vertical look** for both devices.

If the browser declines mouse capture, moving the mouse still turns the view. Move to an edge to keep turning, then pull back to stop. Hold **Alt** to move the free pointer without turning. The arrow keys also work.

During play, the button beside **Pause** shows **Full screen** or **Exit full screen**. Press **F10** to switch between them. You can also toggle full screen from the title, Pause or Settings. Some embedded browsers restrict full screen, mouse capture or controllers. In that case open the [game in a desktop browser](http://127.0.0.1:5173/). A click or keypress may be needed to start browser audio.

## Saves and practice

The game saves locally about every three seconds, on interactions and at pause. Use the same browser profile and address to continue. An interrupted ladder climb reloads at the starting foot. A blocked browser save falls back to this tab's memory until storage works again. Closing or refreshing the tab then loses unsaved progress.

Press **Esc** or **Menu** to see your hearts, castle locks, dragons and lantern stars. A red X marks each slain dragon. Select a castle picture to visit its gate, or choose **Teleport to a castle** on the title screen. You keep your gear and each lock stays as you left it. Like **Visit** and **Give item**, teleporting starts a separate practice session during a seeded quest. Return to **Main menu → Continue** to restore the quest. Giving equipment relocates the original. Practice finishes do not earn records. The best finish is kept for up to 50 seed, generator and challenge combinations. Choose **Keep exploring** after victory for a final discovery. The clock stops and surviving dragons leave the roads.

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
- `quests.js` uses `wayfarer-2`. It checks connected floor regions with every gate closed, adds reversible gate and ladder crossings, and rejects placements unless all items and the return pedestal are reachable. Dragon posts and bat habits use separate random sequences. The guide seeds **1**, **4** and **5** and replays from older saves retain `wayfarer-1`. Other seeds entered manually use the new generator.
- [Artwork](documentation/Adventure-Art-Assets/README.md) supplied the visual direction and the title background. The browser renders fitted architecture, props, lighting, stonework and animated creatures. The two GLB exports in `public/models` are sufficient to play. [Blender source](tools/creatures.blend) and [rebuild script](tools/forge-creatures.py) accompany them. Running `blender --background --factory-startup --python tools/forge-creatures.py` with Blender 5.3 rebuilds both exports and the source scene. Preserve any hand edits before regenerating.
- [Milestone 3](documentation/reviews/index.html?milestone=3), [Blue Maze audit](documentation/reviews/Blue-Maze-Consolidation.md) and [lower-region audit](documentation/reviews/Lower-Region-Accuracy-Audit.md) document earlier geometry. The original root analysis documents describe the earlier engine study.
