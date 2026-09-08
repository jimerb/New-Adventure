# Milestone 1 · Movement review

8 September 2026. Baseline: `39b3ec9` (`Step 3: camera and scale spike`).

The project now has a runnable continuous first-person blockout and a separate Classic menu entry. This is the first useful review boundary: judge walking, proportions and darkness before the ladder circuit, full kingdom, creatures or Blender production. Milestone 0 is implemented; Milestone 1 is implemented **pending direct mouse/comfort and normal foreground performance review**. This is not a complete Adventure game.

Launch with `./Start-Adventure.ps1`, then open [the local game](http://127.0.0.1:5173/) in desktop Chrome or Edge. See [README](../../README.md) for fresh-checkout installation and build commands. [Watch the captured walkthrough](index.html), or select the live guided walk from the main menu.

## What changed

- Added a Vite application shell with New Adventure, Continue when a valid movement save exists, Classic Adventure and Settings.
- Added a modern world/simulation independent of the Classic room engine. Positions are continuous metre coordinates; ordinary walking has no screen boundaries or teleports.
- Imported all five blue-maze rooms, their in-slice galleries, yellow gatehouse and hall, the yellow approach and the connecting road directly from map 1.1. Selected bounds are X 15–258, Z 145–275. Full castle interiors elsewhere are not loaded yet.
- Added a 1.75 m standing capsule, 0.60 m width, 1.65 m eyes, 3.5 m/s walk and 5.5 m/s run. The 60 Hz simulation has gravity, wall sliding, autostepping, floor snapping, ceiling collision and a limited hop. Display positions interpolate between fixed simulation steps. Stair eye smoothing is separate from body collision; bob and roll are off.
- Added independent mouse look, arrow-key look as an alternative, aimed surface inspection, pause and held-input clearing on focus/capture loss.
- Added a visible permanent lantern, a physically roofed gatehouse/hall and a small lighting test bay. There is no inventory or fuel cost.
- Added an overhead map with source room IDs, collision outlines and named review entries. Entry jumps are developer tools, explicitly separate from ordinary continuous traversal.
- Added versioned saves for supported, unobstructed player footing and camera direction. These are movement-fixture saves, not final game saves. Corrupt/incompatible saves are ignored; unavailable storage does not prevent exploration.
- Preserved the original `debug.html`, `spike-camera.html` and Classic source files. Classic is hosted in an iframe that is removed on exit; the modern animation loop stops during Classic. No legacy code was rewritten.

## Geometry and art decisions

| Area | Actual implementation / limitation |
|---|---|
| Source map | Original JSON and Python authoring source retained. No source cells moved or widened in this checkpoint. Renderer, collision and overhead derive from the same imported geometry. |
| Yellow | Real 4.2 m ceiling over YG, Y12 and Y01. Yellow shell masses reach 6.5 m; coarse tower masses sit above the roof. These are blockout shapes, not finished castle assets. |
| Gate G-Y | Held raised as a movement fixture, with more than standing headroom. Matching keys and permanent unlocking belong to Milestone 2. |
| Blue | L04/L07/L06 spine, L05 west wing and L08 east wing retain their source motifs. Narrow one-metre lanes remain for direct review; dragon clearance is not yet validated. |
| Slice boundaries | Visible full-height caps seal exits into omitted regions and otherwise exposed floor edges. They are marked as review geometry and must be removed as those regions are imported. |
| Stair fixture | Six actual cuboid risers, each 0.18 m high with 0.50 m treads; 1.08 m upper landing inside YG. This short, gentler stair tests stepping and descent. Full 5.2 m descent / 8 m-run stairwells still require their own later headroom test. |
| Ledge | Source H-01 retains its 0.45 m height and 1 m thickness. Walking is blocked; a deliberate hop or walking around works. |
| Ladder walls | Existing blue sections retain 1.8 m height. They are barriers in this build. Ladder deployment and recovery have not been implemented. |
| Lighting bay | Temporary partitions in the west of Y12, with a small dark visibility probe. This is not the real black key, Magic Dot, or outside underground labyrinth. |
| Floors | Coplanar source cells are welded into a triangle collision surface to reduce false edge contacts between planning rectangles. Rendered floors retain their original footprints. |
| Physics coordinates | Physics uses an internal X/Z origin offset of (150, 220) for numerical conditioning; public state and map inspection remain original map metres. |

All **20 supplied concept PNGs** were hashed and matched against `Adventure-Art-Assets.zip`. Their original dimensions and SHA-256 values are in [asset-manifest.json](../Adventure-Art-Assets/asset-manifest.json). Both superseded open-courtyard images remain clearly classified. The corrected enclosed yellow castle and outdoor blue labyrinth guided this first blockout's silhouettes and palette. Original images were not edited or substituted for runtime 3D geometry.

The plan's map/art links now point to local files. The two older first-person assessment/design documents were not supplied locally; their obsolete temporary links are explicitly marked unavailable. Current direction was checked against the retrieved **Adventure Redesign** conversation, including continuous topology, randomized placement as the eventual normal mode, enclosed castles and the permanent lantern. No missing attachment contents were assumed.

Archive discrepancy: the supplied `Adventure-Map-Package-v1.zip` contains map **1.0**, while the unpacked `documentation/deliverables/adventure-map.json` is **1.1** and includes the randomization layer. The runtime uses that unpacked 1.1 file. The older ZIP is preserved and labeled historical rather than replacing the newer source with its contents.

## Validation and evidence

`node --test tests/*.test.js`: **12 passed, 0 failed**.

The checks exercise actual Rapier collision, not only a planning graph: all named entries are clear and grounded; walk/run speeds and normalized diagonal travel; approach → raised gate → return hall; full-wall stop and slide; continuous road travel into L06; stair ascent/descent; hop versus ledge; full-wall jump rejection; ceiling clearance; obstruction-aware aiming; movement-save roundtrip/corrupt-save rejection; and Classic startup/advancement in game variants 1, 2 and 3.

A small default contact separation caused repeat floor hits at running speed. A 0.01 m normal nudge, welded floor seams and the local physics origin passed the resulting movement regressions. Autostep remains 0.22 m, below the 0.45 m hop ledge. The collision foundation is **Rapier 0.20.0**, following its [character-controller contract](https://rapier.rs/docs/user_guides/javascript/character_controller/); rendering uses **Three.js 0.185.1** and its [WebGL renderer](https://threejs.org/docs/pages/WebGLRenderer.html). Vite is pinned at **8.2.2**, with a dependency lockfile.

`node node_modules/vite/bin/vite.js build`: **passed**. The approximately 3.50 MB / 1.25 MB gzip initial JavaScript bundle produces a size advisory. It includes the locally bundled physics WebAssembly; code splitting/loading optimization is still pending. All copied Classic/spike production files were compared byte-for-byte against their sources and matched.

Browser checks were performed in the in-app browser and desktop Chrome on this computer, including the built site on port 4174. The modern scene, roofed hall, blue-maze view, overhead outlines and guided controller walk render. The production Classic iframe starts, accepts the game-1 reset, is absent after exiting, and returns as exactly one iframe on re-entry. FOV changes persist through reload and were reset to their default after verification. Continue appears after a valid saved position.

**Browser-test limitations:** programmatic attempts to capture the mouse were declined (`WrongDocumentError` in the automated Chrome session); the keyboard-look path was exercised. Direct user mouse capture, continuous held-input feel, physical focus switching and subjective comfort still need hands-on review. The recorded walkthrough reported roughly 2 frames per second; an unrecorded comparison sampled CPU render submission at approximately 0.5–1.1 ms. Those observations do not establish normal foreground frame rate or GPU rendering time. The 1080p/60 fps target is **not verified**. The recording preserves this slow automated capture and should be used for geometry review, not as a performance benchmark.

The delivered WebM contains 278 captured frames at 1335 × 614 and lasts 146.032 seconds. `tools/finalize-review-video.mjs` added the missing WebM duration without re-encoding image frames; the original MediaRecorder output remains alongside it as `milestone-1-capture.webm`. Browser playback verified the dimensions, finite duration and absence of a media error. The guided route covers 27.5 seconds of simulation; its longer captured playback reflects the automated session's slow frame delivery.

The original map SHA-256 at this checkpoint is `27ddbe1ac0243b73818836aedef05fd5aa6c9abaeca110b5109791edf9119891`.

## What to review before the next milestone

1. Click New Adventure directly in desktop Chrome/Edge. Check mouse capture, comfortable turning and responsiveness; use Escape to release the mouse.
2. Walk into yellow's roofed gatehouse and up/down the stair on the left. Judge eye height, turning space and the steady camera.
3. Walk south to the road, then west to the blue entrance. The two road junctions are about 140 m apart: roughly 40 seconds at the configured walking speed before the approaches. Decide whether that travel and the narrow enclosed approach feel appropriate.
4. Use M → review entries to compare blue-maze scale, the hop ledge and lantern bay. Toggle L to compare illumination, and look down for the dark visibility probe.

After those checks, the next bounded assignment is **Milestone 2's full two-sided ladder/item/gate circuit**, including save/reload during its states. Confirm the steeper map stair geometry during that work. Expand the entire kingdom only after traversal feels right. Blender can supply a rough articulated ladder if it helps test the crossing; polished asset production remains later.
