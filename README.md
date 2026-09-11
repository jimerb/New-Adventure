# Current checkpoint: Milestone 3

Gold-maze accuracy audit: the three room cores now match all 2,880 ROM wall/floor cells with correct row proportions, direct room seams, and side exits instead of the invented bottom exit. Original A–F wraps use shared physical galleries and remain a topology compromise. Read [the full audit](documentation/reviews/Lower-Region-Accuracy-Audit.md); run `node scripts/audit-lower-region.mjs` to regenerate its measurements and comparison.

Latest feedback: shortened the western dead end, repaired M after map dropdown use, and added the missing purple/orange rooms and broad green/blue passages. Choose **Lower region · maze, castle and adjoining rooms** for the combined reference-style view of both levels.

Latest review: the approach from yellow castle to ST-D1 is 50 m shorter. Maps use the available window, start with the blue-maze surface view (excluding black interiors), and support wheel zoom, drag to pan, and double-click to fit.

Latest layout correction: white castle is reached through the underground labyrinth, with the western surface bypass removed. B shows a fixed full trail from ST-D1 through the maze to the castle, independent of player position. The map selector includes close-up views of both white and black castles.

Jim approved Milestone 2. The kingdom with 29 named areas is ready for world-layout review: three castles, five physical stair flights, underground routes and the surface causeway. Open [the Milestone 3 guide](documentation/reviews/index.html?milestone=3) or [development notes](documentation/reviews/Milestone-3.md). Existing Milestone 2 saves and the accepted interaction circuit remain supported.

Run `pnpm test` (51 tests), `pnpm build`, and `node scripts/review-kingdom.mjs` to regenerate the current drawing and geometry/candidate validation report. Randomization and creatures follow after this review.

10 September feedback: hold the magnet to draw loose objects ahead onto clear floor. Objects visibly lift over half walls when clearance permits; full walls and shut gates block them. The compass keeps N at the top; its red arrow shows your heading. Press **G** for **Give item**, which relocates existing equipment into your hand without making copies. Press **B** to toggle floor breadcrumbs toward white castle; choose another destination in Settings. Underground dots need lantern light. The white entrance now has staggered maze dividers and an optional ladder shortcut, and the road-wall gap east of yellow castle is sealed.

---

# Adventure · The Continuous Kingdom

A continuous first-person browser Adventure. **Milestones 1 and 2 are approved; Milestone 3 is ready for world review.** Carry one object, deploy and cross the folding ladder, unlock yellow castle, and deliberately return the chalice. Classic Adventure remains available from the menu.

The governing document is [ImplementationPlan.md](documentation/ImplementationPlan.md). See [Milestone 2 review notes](documentation/reviews/Milestone-2.md) and the [illustrated review guide](documentation/reviews/index.html).

## Run

From PowerShell in this project:

```powershell
.\Start-Adventure.ps1
```

Open **http://127.0.0.1:5173/** in Chrome or Edge. Click **New Adventure** in the browser to capture the mouse. Escape releases it and pauses. If capture is declined, choose **Play with keyboard look**; WASD moves and the arrow keys look around. The in-app preview supports this fallback.

The launcher uses Node on PATH or the installed Codex runtime. For a fresh checkout, install Node 22.12+ or Node 24 and pnpm, then:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Stop the server with Ctrl+C. Running locally does not publish the site.

## Controls

| Control | Action |
|---|---|
| WASD / Shift | Walk / run |
| Mouse / arrows | Independent look |
| Space | Limited hop |
| E | Pick up, deploy, climb, unlock, or place the chalice at the aimed target |
| Q | Put the carried object on clear floor ahead |
| R | Fold and recover the deployed ladder from either foot, with an empty hand |
| W / S during climbing | Advance / reverse along the ladder; release to stop |
| L | Toggle the permanent lantern |
| M | Pause and open the review map and named entries |
| G | Testing tools: move an existing item into your hand |
| Escape | Pause and save |

## Milestone 2 route

Following review, yellow castle is 25 m closer to the blue maze. The lower-road leg is now 115 m, with perpendicular junctions. Existing Milestone 2 saves migrate to the new layout automatically when you Continue.

New Adventure starts looking at the folded ladder at **L-02**. The sword is behind you. Pick up the ladder with E, turn right toward the low orange wall, aim for the green deployment preview, and press E again. Walk toward the deployed ladder with W to automatically go up, over and down. S reverses the same path. Look remains independent, so forward climbing does not require facing the direction of travel.

The yellow key and chalice are across the wall. Bring the key back while leaving the ladder deployed. Walk through the blue labyrinth to its south exit, follow the kingdom road east and turn north to yellow castle. E seats the matching key in the lock; the gate remains open. Return for the chalice and place it on the pedestal in the yellow return hall. You can then continue exploring and recover the ladder.

The review map includes **Outdoor ladder circuit · L-02** and **Indoor ladder clearance · test divider**. Entry jumps retain item ownership and are explicit review tools. To test indoors quickly, recover the ladder, visit the indoor entry, and deploy it on the marked divider under the roof. New Adventure resets the whole fixture; visits do not create additional equipment.

## Scope and saves

This is the complete kingdom with a fixed review arrangement. It contains all three castles, underground routes, eight authored ladder walls, the retained indoor test divider, eight portable objects and the secret seal. The white and black keys now open their castles. Runtime item randomization remains Milestone 4. The sword has no combat yet. Deployment, folding and gate raising currently snap between placeholder poses; polished hinge/hand animations and production Blender assets come later.

The player follows a continuous collision-checked climb path. Its sweep also checks clearance for the smaller folded bundle and both landings before deployment/recovery. No lateral movement or jumping off the wall top is allowed. Objects can only be dropped on clear floor; stacking and drops into masonry or ladder landings are rejected.

Continue preserves the player, camera, every item owner/position, deployed ladder, seated keys, all gates, the secret opening and chalice return. An interrupted climb loads at its original safe foot with the carried item still held and the ladder still deployed. This fixture uses **adventure.modern.interactions.v2**; the earlier movement save is preserved under its original key but is not loaded into the new interaction state. Settings retain their separate **adventure.modern.settings.v1** key. Saves are local to the exact browser origin. Classic keeps its original reset behavior and has no save feature here.

## Verify and build

```powershell
.\Start-Adventure.ps1 -Mode test
.\Start-Adventure.ps1 -Mode build
.\Start-Adventure.ps1 -Mode preview
```

Equivalent commands: `pnpm test`, `pnpm build`, `pnpm preview --port 4174`. Preview serves `dist/` at **http://127.0.0.1:4174/**. The build bundles Three.js and Rapier locally and copies Classic and the review pages. Serve it through HTTP, not `file://`. The approximately 3.64 MB JavaScript bundle produces an expected size advisory.

Fifty-one automated tests cover movement, Classic, complete walking progression without entry jumps, ladder reversal and both-sided recovery, magnetic pulls and obstructions, compass heading, Give item ownership, gates, deliberate victory, save migration, road enclosure and breadcrumb routes. Browser checks also exercise the visible controls; see the review log for scope and limitations.

## Project layout

- `src/modern/`: world geometry, capsule simulation, item/ladder state, renderer, map and saves.
- `src/main.js`, `index.html`: application lifecycle, input, menu, pause and review controls.
- `src/core/`, `src/debug/`, `src/spike/`: preserved Classic engine and historical camera experiment.
- `documentation/deliverables/adventure-map.json`: map 1.1, imported directly from its authoring output.
- `documentation/Adventure-Art-Assets/`: 20 unchanged reference PNGs and SHA-256 manifest; no production Blender models yet.
- `tests/`: repeatable simulation and persistence checks.
- `documentation/reviews/`: milestone notes, screenshots and the original movement recording.

The older root DECISIONS.md, ANALYSIS.md and MAPS.md describe the original investigation. The current implementation plan and map 1.1 govern the first-person direction.


### September 10 lower-region correction

All lower rooms, passages and white castle are now underground at −5.2 m. Removed ST-D2/ST-D3; only ST-D1 connects this region to the road. The five colored spaces use 40 × 24 m source proportions, including equally sized purple room and blue passage. Rooms have 3.2 m ceilings; white castle has 6.5 m ceilings. Floors and ceilings are checked for every walkable lower-room cell. Updated maps, saved-position migration and fixed breadcrumb destinations. Validation: 52 automated tests, six inspected room views, production browser navigation and production build. See [accuracy audit](documentation/reviews/Lower-Region-Accuracy-Audit.md) in documentation/reviews for the remaining screen-wrap adaptation.
