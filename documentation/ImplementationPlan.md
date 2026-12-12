# Adventure: Implementation Plan

Version 1.0 · 8 September 2026 · Based on Continuous Kingdom map 1.1

## Playable update · 12 December 2026

The **3D-Work** version now runs from a randomized start through the return of the chalice and an optional hidden dedication. Open the [illustrated play guide](reviews/wayfarer.html) or [current project notes](../README.md). The September milestones and review adjustments below preserve the design history.

Milestones 4–6 now have a playable implementation. The runtime generator `wayfarer-1` checks physical floor connections and item clearance after the map adjustments in `gallery-12`. The new placement order is deterministic within that generator. The earlier Python examples use a different sequence. The road is now 108 m long. Black Castle has a short return gallery over the existing tunnel.

The art and presentation work from milestones 7–8 includes Blender creatures, fitted 3D architecture, stone and metal finishes, animated props, directional audio, a field atlas, optional lantern stars, remapping and controller input. The next review is a full browser playthrough. Physical controller feel, performance on a second lower-spec computer and public hosting remain unverified.

## Goal and approach

**Accepted review adjustment:** Jim confirmed the Milestone 2 ladder crossing/recovery, key unlocking and chalice return. Yellow castle and its approach have moved 25 m west toward L08, keeping right-angle junctions and room sizes. The full kingdom applies this adjustment through [kingdom.js](../src/modern/kingdom.js), without compressing the southern regions. The original map 1.1 atlas shows the earlier placement; the [current drawing](reviews/kingdom-overhead.svg) reflects the running game. See the [review log](reviews/Milestone-2.md).

Build a browser-based, true first-person Adventure that feels like walking inside the familiar kingdom. Keep three colored castles, recognizable labyrinth walls, one-item carrying, dragons, the thief bat and the chalice’s return to yellow. Use the existing artwork for the visual direction: simple, readable environments with believable creatures and tactile objects.

Start with a playable blockout made from plain geometry. Prove movement, physical connections, ladder use, item recovery and randomized completion before producing the finished world. Use Blender to author reusable models and animation, while the game assembles and controls the kingdom from map data.

This document is the primary implementation plan. **9 September 2026 status:** Jim approved Milestones 1 and 2. Milestone 3 is implemented as the complete connected blockout and is the next review checkpoint. Milestones 4–8 remain pending. See [Milestone 3 notes and validation](reviews/Milestone-3.md). See [Milestone 2 review and development log](reviews/Milestone-2.md), [launch instructions](../README.md), and the [illustrated review guide](reviews/index.html). The earlier [Milestone 1 log](reviews/Milestone-1.md) and [recording](reviews/milestone-1.html) remain available.

## 1. Which documents govern implementation

The latest user decisions and map 1.1 take precedence over earlier assessments. Use this plan for build order, the map design notes for current topology and placement rules, and the first-person design plan for compatible behavior and atmosphere. Artwork controls appearance, not collision dimensions or game rules.

| Reference | What it provides |
|---|---|
| [Adventure-Map-Design-Notes.md](deliverables/Adventure-Map-Design-Notes.md) | Current map, walls, randomized items, ladder transport and recovery rules |
| [Adventure-Map-Atlas.html](deliverables/Adventure-Map-Atlas.html) | Visual review, original reference, candidate positions and twelve sample arrangements |
| [adventure-map.json](deliverables/adventure-map.json) | Identified geometry, floor levels, obstacles, fixed landmarks, spawn candidates and dependency data |
| [adventure-map.svg](deliverables/adventure-map.svg) | Editable drawing; not the source of runtime collision |
| [Adventure-Map-Package-v1.zip](Adventure-Map-Package-v1.zip) | Historical supplied archive: inspection found map version 1.0 inside. Use the unpacked local 1.1 files above for current implementation. |
| Adventure-First-Person-Design-Plan.md — not supplied locally | Earlier experience and behavior document; its former temporary ChatGPT file link is unavailable. Current plan and the retrieved Adventure Redesign discussion govern this checkpoint. |
| Adventure-First-Person-Assessment.md — not supplied locally | Historical assessment; its former temporary ChatGPT file link is unavailable. The actual repository baseline was re-inspected instead. |

The repository previously reviewed was [jimerb/New-Adventure](https://github.com/jimerb/New-Adventure), at commit `39b3ec9d80c71ba7cd134c96b758053336f8b4bd`. That is a historical inspection point, not a claim about the current branch head. Recheck the repository before implementation.

### Explicit overrides to older plans

| Earlier assumption | Current decision |
|---|---|
| Fixed adventure first, shuffled play as a later optional feature | Randomized items are the normal modern game. Fixed arrangements are development fixtures only. |
| White key in one particular maze, black key in white, chalice in black | Seven portable items randomize among eligible positions. There is no mandatory castle-unlock order. |
| Most maze walls are ladder-scalable | Only the eight marked ladder sections accept the ladder. Full walls protect normal routes and castle boundaries. |
| Ladder works on approximately 2.6m walls | Start with the map’s 1.8m half walls and 1m thickness. Prove the two-sided climb and recovery. |
| Used keys remain loose world objects | Keys seat in their matching locks and gates stay open for the run. |
| Castle interior might resemble an open courtyard | Gates lead into enclosed, roofed buildings. Use the corrected yellow-castle mockup. |
| Secret object is loosely defined | Magic Dot starts in the fixed B15 recess, is portable after pickup, and opens the fixed eastern seal. It is excluded from bat theft. |
| Bridge could serve several traversal purposes | Modern game uses the folding wall ladder. Classic retains its original bridge. |

## 2. What already exists, and what still must be built

We have design documents, a continuous map, identified wall classes, a planning randomizer, and visual reference sheets. The map has 27 legacy fixture checks and 16 randomization checks. Its generator accepted 1,000 validated seeds after rejecting invalid proposals. These are useful starting evidence, not completed game tests.

The reference images are concept art. They are not rigged dragons, animated bats, textured game meshes or finished collision models. Existing 3D code was a work in progress and can be reused, replaced or discarded after inspection. No Blender source models are established by this handoff.

The modern simulation, representative blockout, core item/ladder interactions and fixture persistence are implemented. The complete kingdom is now built and awaiting review. Remaining work includes randomized runtime placement, creatures, expanded persistence, production assets and release qualification.

## 3. Technical direction

Keep the agreed browser and Three.js direction. Use a modern simulation with continuous positions, separate from the classic room-based engine. Start with the whole small kingdom loaded; optimize rendering before adding region streaming. Do not introduce screen transitions to solve performance issues.

Use one authoritative world state for player position, item ownership, gates, ladder, creatures and saves. Rendering and animation show that state. Keep controlled movement and deliberate object placement; a free-form physics sandbox is unnecessary.

Use a fixed simulation step, initially 60 steps per second, with speeds and delays expressed in real units. Build a controlled player collider with grounded movement, gravity, wall sliding, steps, slopes, ceilings and limited hopping. Mouse look alone is not a movement system. Choose and pin the collision implementation during the first movement milestone after testing it on the representative stair and ladder scene.

Load reusable models through glTF/GLB. Three.js documents model-scene and animation loading through [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html). Preserve editable Blender files alongside exported game assets. Keep the map layout in data so changing a corridor does not require rebuilding a giant Blender scene.

Coordinate contract: map x becomes game X, map y becomes game Z, and floor elevation becomes game Y. One planning unit represents one metre. The current floors are 0m and −5.2m. Verify orientation with a labeled test scene before importing the whole map.

## 4. Implementation milestones

Work in this order. Each milestone ends with a runnable result and its stated completion checks. Capture findings in a short development log and keep this plan updated when a design decision changes.

### Milestone 0: Establish the repository baseline

Inspect the current repository and its local instructions. Run the existing game before changing it. Identify what still works in Classic, the room data and the 3D experiment. Keep useful item identities and source motifs; do not force modern movement through room-local integer coordinates.

Stage this plan, map 1.1 and the referenced concept images into descriptive project folders. Preserve the exact original images and record their chosen production filenames in an asset manifest. The links in this document locate the existing work; copy those references into the repository during implementation so the handoff remains portable beyond this workspace.

Create the application shell with New Adventure, Continue when a save exists, Classic Adventure and Settings. Isolate mode lifecycles and save namespaces. Establish a repeatable local development command and production build command, using the repository’s existing tooling where suitable. If no build tooling exists, introduce a small standard development setup and lock its dependency versions.

**Complete when:** the existing Classic mode still runs, the modern mode opens an empty scene, and switching between them leaves no duplicate update loops, input listeners or audio.

### Milestone 1: Walk inside a representative piece of the map

Import the yellow approach and a representative blue-maze section as plain geometry. Include a gatehouse with a real roof, a full wall, a low hop ledge and a short test stair. Build movement, independent look, collision, interaction aiming and pause behavior. Add a simple lantern immediately so darkness is tested as gameplay rather than a late lighting effect.

Start near the earlier human scale: about 1.65m eye height, 1.75m standing body, roughly 0.6m body width, walking around 3.5m/s and running around 5.5m/s. These are tuning values. Keep camera bob and automatic roll off by default. Losing focus or mouse capture pauses play safely.

Show a developer overhead view with source room IDs and collision outlines. Support named test entry points so a developer can revisit the same corner or stair quickly.

**Complete when:** the player can walk and turn comfortably, slide along walls without snagging, enter an enclosed gatehouse, climb the test stair without clipping, and recognize the blue-maze geometry from above and inside. Test the actual browser on Jim’s computer before expanding the world.

### Milestone 2: Prove one-item carrying, gates and the folding ladder

Use simple placeholder models for the sword, keys, chalice and ladder. Implement aimed pickup, deliberate drop, single ownership, gate unlocking and explicit chalice placement. Define item states such as loose, player-held, bat-held, deployed and seated in a lock; an object must never occupy two states at once.

Implement the complete ladder sequence: carry, preview, snap to an approved wall, deploy, climb, reverse direction, descend and recover from either side. The ladder stays deployed while the player carries another object across. The carried object is temporarily secured to the body during climbing, without adding another inventory slot.

Use Blender here only if a rough hinged ladder and simple hand pose help test the motion. Do not finish its textures yet. Validate actual clearance above the half wall and a physical recovery path for the folded bundle. Reject recovery while occupied. Reject placement on full walls, gates and the secret seal. Prevent wall-top walking and item stacking exploits.

Build save/load for these few states now, rather than postponing state correctness until the end.

**Complete when:** a player can put down a sword, carry and deploy the ladder, bring a key across, leave the ladder behind, unlock a gate, then return and recover the ladder. Repeat from both sides, indoors, and after saving and reloading. No object duplicates, passes through a solid wall or becomes irretrievable.

### Milestone 3: Assemble the complete kingdom as a blockout

**Accuracy-audit update:** For the gold exterior maze, original ROM room data now takes precedence over map 1.1's sealed/repaired templates. Three 40×24 m cores match all source wall footprints; two side ascents replace the invented center exit. Preserve the documented A–F screen-wrap limitation: shared physical return galleries differ from exact original pairing. See [Lower-Region-Accuracy-Audit.md](reviews/Lower-Region-Accuracy-Audit.md). Do not treat core bitmap agreement as complete topology equivalence.

**Lower-region completeness:** Added the missing purple/orange rooms and broad green/blue passages around the existing blue magnet room. A combined lower-region map now shows these surface spaces together with the full underground maze and stair links, excluding castle interiors. The western road dead end is trimmed and M works with focused map dropdowns. These corrections remain within the Milestone 3 review.

**Travel and map readability follow-up:** The eastern labyrinth/stair complex moved 50 m west to shorten empty travel while preserving internal geometry. Maps now fill the window, offer zoom/pan, and default to a blue-maze surface view without black interiors. Save migration, full walking connectivity and fixed trail traversal remain covered by tests.

**Lower-region topology correction:** The gold exterior labyrinth is now the required white-castle approach. Removed the western surface bypass, made white-castle breadcrumbs a fixed complete trail, and added castle close-up map views. See the updated review log and regenerated geometry validation; placement must reject candidates left on the removed corridor.

**10 September navigation review:** The white entrance now has staggered dividers and an optional half-wall shortcut. The road-wall gap above W18 is sealed. B toggles lantern-lit floor breadcrumbs with selectable destinations; the compass keeps north at the top. The lower-maze exit route is verified with continuous physical movement. See [the review log](reviews/Milestone-3.md) for checks and controls.

Generate the remaining floor and wall geometry from map 1.1. Preserve the white four-section loop, black six-connection structure, blue spine and side wings, outside dark labyrinth, surface causeway and secret chamber. Implement the black crossing as a real lower tunnel, with stairwells and a solid separation from the surface route.

Create floors, ceilings, full-height castle shells, door apertures and stair flights explicitly. Do not treat the plan’s stairs as teleports or assume that ceilingless overview geometry is the finished architecture. Start with 3.6m exterior barriers, 4.2m indoor clearance, 1.8m ladder walls, 0.45m hop ledges and castle exterior silhouettes at least 6.5m high, following the map notes.

Measure narrow source lanes with the player collider. Widen locally where necessary while retaining the turns and recognizable patterns. Test a representative dragon-sized placeholder in the same passages before finalizing widths. Establish intentional player refuges and larger encounter pockets.

Keep a single authoring source. If the map changes, update its builder/data, re-derive spawn sites and dependency checks, and regenerate the review drawing. Do not maintain unrelated hand-edited maps in Blender, SVG and runtime code.

**Complete when:** every region is physically reachable under the appropriate gate and ladder conditions, all three castles are enclosed, the black tunnel cannot accidentally join the route above it, and a full traversal reveals no collision traps. Record travel times before adding decorative detail.

### Milestone 4: Make randomized Adventure fully completable

Port or adapt the planning randomizer into the game’s build/runtime workflow. Use map 1.1’s randomization data, not the old `example_items` or `example_routes`, as the source of gameplay placement. The twelve atlas examples are regression cases, not the complete selection of possible games.

Preserve deterministic seeds, stable item IDs and a generator version. If the runtime uses a different random-number implementation from Python, record the new version and validate exported placement fixtures; do not assume that matching seed numbers automatically produce matching worlds.

Validate every proposed arrangement against actual approved spawn positions and access requirements. Reject self-locked keys, circular key chains, ladder self-locks, blocked return paths and inaccessible optional equipment. Keep the Dot fixed and exclude ordinary objects from its tiny recess and the sealed creator chamber. A valid floor location still needs an object-sized clearance check in 3D.

Keep fixed arrangements available only as developer fixtures. New Adventure starts a validated random game. An exhausted generation attempt must give a clear retry option rather than begin an impossible run. Winning requires the player to pick up and deliberately return the chalice, even if it initially appears inside yellow castle.

**Complete when:** several materially different seeds can be completed without debug help, including a yellow key inside another castle and important loot behind a ladder wall. Reproduce the invalid dependency tests and verify that save/load preserves the exact arrangement. Repeat the seeded batch checks using the game’s final access model, not only the planning graph.

### Milestone 5: Add a representative dragon, combat and capture

Add one rough ground dragon before completing creature art. Give it realistic enough proportions to test body width, tail clearance, turning and bite reach. Blender may supply a simple rig and a few rough animations here. Use the existing dragon sheet as the silhouette reference.

Implement patrol, notice, pursuit, attack preparation, bite, recovery, search and slain states. Gate openings and walls affect movement, perception and attack reach. The player must be able to evade a dragon without possessing the sword, because the sword can start elsewhere. Keep larger ground routes available and narrow refuges deliberate.

Use the earlier simple sword design: a raised guard and short thrust, with one clean hit slaying a dragon for the run. Validate hit timing and obstruction. Add capture, a stable presentation and return to a safe location outside yellow castle. Returning outside matters when its gate is still locked. Preserve world progress and put the carried object at a recoverable location.

**Complete when:** warning and attack timing are readable, dodging works, walls block attacks, the dragon can navigate its intended space, and capture never traps the player behind a locked yellow gate. A player can still recover a dropped quest object.

### Milestone 6: Add the bat, magnet and complete persistence

**10 September review adjustment:** Magnet attraction was brought forward at Jim's request during Milestone 3 review. It draws loose objects ahead, visibly lifts them over half walls when clearance permits, and blocks full walls/gates/seals. Safe interrupted-pull persistence is implemented. A play-screen compass and G / Give item testing tool were also added. Milestone 6 still needs integration with bat ownership and the remaining full-game persistence work. See [the feedback log](reviews/Milestone-3.md).

Add the thief bat with visible cargo, readable approach and theft cooldown. Choose a safe destination before completing a theft and recheck it when necessary. Bat drops must be on clear floor reachable through currently open gates without requiring a ladder crossing. Never steal the Magic Dot, a deployed ladder or an item during committed climbing.

Implement the magnet along clear valid paths. It cannot pull objects through full walls, locked gates or the Dot seal. Add safe player drops, last-valid-position recovery and ownership checks around bat/player interactions.

Complete saves for seed and generator version, player state, actual item positions and ownership, seated keys, open gates, deployed ladder, bat cargo, creature states and the opened secret. Resume interrupted climbing on safe footing. Preserve progress across focus loss and browser reload, with an understandable response to unavailable or incompatible saves.

**Complete when:** theft of each eligible object remains recoverable; the only ladder never ends up behind itself; and saving during carrying, deployment, bat transport or capture restores one coherent world. None of these systems silently rerolls items.

### Milestone 7: Use Blender for production assets and one finished area

Once movement, ladder scale and dragon encounters work, build the finished asset pipeline. Start with a small visual slice: yellow gatehouse, a blue-maze corner, an underground corner, the lantern, ladder and one dragon. Compare screenshots with the approved references before applying the style everywhere.

Author modular wall runs, corners, arches, gate returns, ceiling pieces, stairs and castle facade parts. Create variations in yellow, pale white and charcoal black stone. The finished wall pieces must fit the approved collision boundaries. Castle facade depth and rooflines must match their real interiors.

Make one production dragon rig, then derive yellow, green and red variants with distinct proportions, surface details and behavior. Make the bat separately with a cargo attachment. Finish held items and hands at first-person viewing distance. Models should feel coherent together, rather than placing a highly detailed creature in an unrelated visual style.

**Complete when:** the finished slice works in the browser at the intended scale, materials and animations survive export, held items leave the view clear, and its measured performance supports extending that art treatment.

### Milestone 8: Finish presentation, comfort and browser release

Apply the proven modular kit across the kingdom. Add the remaining dragon variants, bat art, sound, restrained environmental details and regional lighting. Keep underground footing readable with the lantern. Use distinctive landmarks at useful junctions without giving every maze turn an obvious answer.

Finish gamepad support, remappable controls, sensitivity, optional camera effects, readable prompts, volume controls and non-color-only key/gate cues. Give important threats both visible and audible warnings. Complete Classic’s direct menu entry and isolated saves. Offer continued exploration after victory for the optional secret.

Measure on Jim’s desktop and an agreed lower-spec machine. The initial target is steady 60 frames per second at 1080p on the primary test machine, with adjustable quality and render resolution. This is a target to verify, not an existing benchmark. Test load time, memory, long-session stability, tab switching and browser save behavior. Start with supported desktop browsers; touch controls and a packaged Windows application can follow a successful browser release.

**Complete when:** complete randomized runs, item recovery, saves, controls and Classic all pass on the supported browsers; no serious collision or progression problems remain; and the production build can be deployed reproducibly with its asset paths intact.

## 5. Blender production contract

Blender is an asset-authoring tool in this project. It is not the authoritative map editor and is not required to run the game. Its presence on Jim’s computer does not imply that a remote development session can control it. When needed, provide reproducible Blender scripts or clear local steps, and inspect the exported result in the browser.

Use metre scale, agreed object origins and consistent export orientation. Gate origins belong at their moving pivot or slide axis, hand-held props need grip attachments, the ladder needs hinge and ground-contact markers, and creatures need foot, mouth and cargo references as appropriate. Keep decorative meshes separate from simplified collision definitions.

Keep `.blend` source files and export `.glb` deliverables. Begin with a single test prop and an animated test creature. Bake material details that do not transfer reliably into a small, compatible texture set. Reimport exports into the actual game before expanding production. Specify initial texture and geometry budgets after measuring the finished slice; do not choose high-detail budgets solely from the concept images.

Production order is architecture and ladder fit, held props and lantern, one dragon, remaining dragon variants, bat, then decorative environment detail. Required creature clips include idle, locomotion, turning, attack preparation, bite, recovery and death; bat clips include flight, grab, cargo flight and release. The ladder needs deploy and recovery motion that obeys the tested mechanic.

## 6. Existing artwork and where it is used

These are the existing reference sheets and mockups. Use them as visual targets, not as promises that every pictured detail has already been modeled. Preserve the corrected enclosed-castle treatment. The table also supplies descriptive filenames for the repository’s future reference folder.

| Existing reference | Suggested reference filename | Implementation use |
|---|---|---|
| [Dragon character sheet](Adventure-Art-Assets/Characters/dragon-reference.png) | `dragon-reference.png` | Milestones 3, 5, 7: ground proportions, encounter scale, final variants |
| [Bat character sheet](Adventure-Art-Assets/Characters/bat-reference.png) | `bat-reference.png` | Milestones 6–7: flight silhouette and visible cargo |
| [Sword sheet](Adventure-Art-Assets/Items/sword-reference.png) | `sword-reference.png` | Milestones 2, 5, 7: grip, reach and final model |
| [Magnet sheet](Adventure-Art-Assets/Items/magnet-reference.png) | `magnet-reference.png` | Milestones 6–7: held appearance and readable pull direction |
| [Folding ladder sheet](Adventure-Art-Assets/Items/ladder-reference.png) | `ladder-reference.png` | Milestones 2 and 7: hinges, saddle and both climbing sides |
| [Three keys sheet](Adventure-Art-Assets/Items/keys-reference.png) | `keys-reference.png` | Milestones 2 and 7: distinguish keys through color and shape |
| [Chalice sheet](Adventure-Art-Assets/Items/chalice-reference.png) | `chalice-reference.png` | Milestones 2, 4, 7: carrying and return-pedestal fit |
| [Magic Dot sheet](Adventure-Art-Assets/Items/magic-dot-reference.png) | `magic-dot-reference.png` | Milestones 4 and 7: subtle discovery and seal interaction |
| [Corrected yellow castle](Adventure-Art-Assets/Castles/yellow-castle-enclosed-reference.png) | `yellow-castle-enclosed-reference.png` | Milestones 1, 3, 7: enclosed entrance and visual benchmark |
| [Black castle front](Adventure-Art-Assets/Castles/black-castle-reference.png) | `black-castle-reference.png` | Milestones 3 and 7: facade and regional character |
| [White castle front](Adventure-Art-Assets/Castles/white-castle-reference.png) | `white-castle-reference.png` | Milestones 3 and 7: pale facade variation |
| [Lantern sheet](Adventure-Art-Assets/Items/lantern-reference.png) | `lantern-reference.png` | Milestones 1, 2, 7: left hand and belt placement |
| [Environment kit sheet](Adventure-Art-Assets/Environments/environment-kit-reference.png) | `environment-kit-reference.png` | Milestones 3 and 7: modular materials and architecture |
| [Outdoor blue labyrinth](Adventure-Art-Assets/Environments/blue-labyrinth-reference.png) | `blue-labyrinth-reference.png` | Milestones 1 and 7: open-sky maze mood |
| [White interior labyrinth](Adventure-Art-Assets/Environments/white-interior-reference.png) | `white-interior-reference.png` | Milestones 3 and 7: enclosed maze identity |
| [Dark underground labyrinth](Adventure-Art-Assets/Environments/dark-labyrinth-reference.png) | `dark-labyrinth-reference.png` | Milestones 1, 3, 7: lantern visibility and ceiling treatment |
| [Ladder interaction sequence](Adventure-Art-Assets/Interactions/ladder-sequence-reference.png) | `ladder-sequence-reference.png` | Milestones 2 and 7: crossing animation reference |
| [Underground dragon encounter](Adventure-Art-Assets/Environments/dragon-encounter-reference.png) | `dragon-encounter-reference.png` | Milestones 5 and 7: creature/environment scale and light |

Still to produce during implementation: editable Blender models, game-ready meshes and materials, rigs and animation clips, collision proxies, first-person hand animation, sound effects, music if used, and final UI artwork. Request additional concept sheets only for a concrete unresolved design issue, such as a ladder recovery pose or a castle interior detail that cannot be inferred consistently from the current references.

## 7. Suggested project organization

The supplied project organization is retained: this primary file stays at `documentation/ImplementationPlan.md`; map authoring scripts remain in `documentation/`, interchange data in `documentation/deliverables/`, and the unchanged concept PNGs plus `asset-manifest.json` in `documentation/Adventure-Art-Assets/`. The runtime imports the map JSON directly, avoiding a second independently edited map. Modern code is in `src/modern/`. Create Blender sources and exported models when their milestones begin.

Keep Classic, the modern simulation and presentation clearly separated. Version generated map data together with the scripts that produced it. Record dependency versions, asset provenance and generator versions so another developer can reproduce a build. A finished game must load its own bundled assets and never depend on the workspace links in this planning document.

## 8. First implementation assignment

Milestones 0–1 have been implemented and Milestone 1 approved. Milestone 2 is now the review checkpoint: one-item handling, deliberate gate and chalice interactions, and the reversible two-sided ladder circuit with save/load.

Review Milestone 2 before expanding the kingdom in Milestone 3. Keep the current collision scale unless review identifies a concrete comfort or clearance problem. Remove or relocate the temporary indoor test divider when the full authored interiors are assembled. Production Blender art still waits for the later asset milestone.


### September 10 lower-region correction

September 11 follow-up: the blue outdoor rooms now directly adjoin, the dedicated L05-to-L04 route is removed, and fixed walking/ladder breadcrumb trails are available. The current review checkpoint is [Blue maze consolidation](reviews/Blue-Maze-Consolidation.md). Original 40 × 24 wall patterns are restored with documented local doorways for screen-wrap pockets; approaches are shortened. Validation: 61 tests and production build.

All lower rooms, passages and white castle are now underground at −5.2 m. Removed ST-D2/ST-D3; only ST-D1 connects this region to the road. The five colored spaces use 40 × 24 m source proportions, including equally sized purple room and blue passage. Rooms have 3.2 m ceilings; white castle has 6.5 m ceilings. Floors and ceilings are checked for every walkable lower-room cell. Updated maps, saved-position migration and fixed breadcrumb destinations. Validation: 52 automated tests, six inspected room views, production browser navigation and production build. See [accuracy audit](reviews/Lower-Region-Accuracy-Audit.md) in documentation/reviews for the remaining screen-wrap adaptation.
