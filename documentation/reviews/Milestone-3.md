# Milestone 3 — the complete kingdom

September 11: [Blue maze consolidation](Blue-Maze-Consolidation.md) joins the five outdoor rooms, removes the dedicated L05-to-L04 corridor, and adds fixed walking and ladder trails. The updated review page shows the current layout. All 61 tests pass.

9 September 2026. Milestone 2 was accepted by Jim. Milestone 3 is now the next review checkpoint: assess the full kingdom's travel distances, stairs, enclosure and navigation before randomized placement adds dependencies.

## 10 September review feedback

**Latest: ROM-based gold-maze accuracy audit.** This supersedes the earlier three-separated-room and central-exit description below. Room cores now match 2,880/2,880 ROM wall/floor cells with 40×24 m proportions and direct seams. ST-D2 and ST-D3 leave through the sides; the solid bottom wall is restored. A–F original ports are labeled, but their shared physical return galleries add junction choices. Read [the complete audit and limitations](Lower-Region-Accuracy-Audit.md) before accepting the lower layout as final. There are now five physical stair flights. New collision tests independently decode the ROM.

Jim confirmed yellow-key unlocking and chalice return again. The requested magnet behavior, compass and equipment shortcut are implemented:

- Holding the magnet automatically draws loose objects in the forward view, nearest eligible object first. Objects settle on clear nearby floor, leaving the magnet in your hand. Put it down with Q before picking up the retrieved object. Every portable type is eligible, including the folded ladder and Magic Dot.
- Full walls, shut gates, the secret seal and ceilings block the whole moving object. Half walls and hop ledges may be crossed with a visible lift, travel over the obstacle and descent, when clearance permits. No pull passes through masonry. A deployed ladder, seated key or returned chalice stays anchored during normal magnet use.
- Dropping the magnet during a pull animates the object back along its safe route. Pause freezes a flight; a reload restores its original safe resting position and can start a fresh pull. Named review jumps cancel the transient pull. This avoids saving an object suspended inside a wall or losing it.
- A small compass stays on the play screen. N stays at the top, with E on the right; the red arrow indicates your heading.
- Press G, or choose Give item from pause/the review map. This moves the existing object into your hand and places your previously held item on clear floor. It folds a remote deployed ladder without duplicating it. Used keys can be retrieved while their gates stay open; retrieving the returned chalice clears victory so its return can be tested again. Unsafe hand swaps and occupied climbs are rejected without changing ownership.

51 automated tests pass, including magnetic motion/clearance, underground pulls, anchored objects, cancellation/reload, compass axes and testing-tool ownership. Browser checks cover Give item, magnetic pulls, trail toggling, saved destination settings and the north-up compass. The production build passes with the existing bundle-size advisory.

### White castle, road enclosure and navigation feedback

**Lower-region completeness and western dead end:** The west road now ends at x=59, about 20 m beyond the L06 junction. Old saves in the removed section relocate player/equipment onto the surviving road. M is handled before the map dropdown's focus filter, so it returns correctly after changing views or entries.

The source adaptation had omitted the purple and orange simple rooms and compressed the green and blue passages into a narrow causeway. Added those two rooms and broadened both connecting passages as playable geometry; the existing southern magnet room is the blue room. These four named areas bring the review total to 29. The underground maze remains three connected dark rooms with physical stairs at both ends. No new surface connection bypasses that crossing.

Select **Lower region · maze, castle and adjoining rooms** for a combined, color-coded drawing of the actual two levels. It excludes white-castle interiors and includes both stair connections. Gold marks the underground maze at −5.2 m; white/green/blue/purple/orange mark surface spaces. The reviewed screenshot is [lower-region.png](lower-region.png). Physical walking tests visit every added area; browser checks exercise M with both dropdowns focused and render the new rooms. This is a continuous 3D interpretation of the reference, not a reproduction of screen-edge wrapping.

**Map readability and travel follow-up:** Removed 50 m of empty east/west road by moving the dark labyrinth, both ST-D stairs and the secret chamber west together. Internal maze dimensions remain intact. The yellow-to-ST-D1 approach is 50 m shorter; the complete journey to white castle also saves 50 m after the southern exit. Existing eastern player/item saves migrate with the geometry. The required underground crossing remains verified; the short north/south section after ST-D2 is the final castle approach, not a surface bypass.

Maps now use almost the full window. The default **Above ground · blue maze and yellow castle** view excludes black castle interiors. Wheel zooms, dragging pans, and double-click fits the selected region again. Separate castle and underground close-ups remain available. Browser checks cover these controls and the production build.

**Follow-up correction:** Comparing the original lower-region reference confirmed that the gold exterior labyrinth must provide the approach to white castle. Removed the long western north/south surface bypass and its dead western spur. The route now runs from the main road down ST-D1, through D0A/D09/D0B, up ST-D2 and west to the white gate. The orange castle interior remains separate. The modern blockout retains continuous corridors rather than reproducing the original screen boundaries.

The **White castle entrance** and **White castle labyrinth** breadcrumbs are now fixed, complete trails starting at ST-D1. They do not start at the player's current position or disappear behind the player: encounter the dots anywhere along the route and follow them. B toggles visibility; lantern lighting still applies. Other destinations retain their current-position guidance. New **White castle · close up**, **Black castle · close up**, and **Dark labyrinth · white castle route** map views make inspection easier. Saves in the removed corridor move the player and loose equipment to safe surviving junctions.

- The four white maze rooms already contained the reference patterns. Their broad central entrance passage now has staggered full-height dividers, requiring turns before reaching the loop. A new 1.8 m half wall provides an optional ladder shortcut; ordinary walking still reaches all four rooms. Existing alcove and interior ladder walls remain.
- Sealed the gaps at the former yellow approach on the main road's northern wall, above W18. The accepted shorter yellow approach remains open.
- Press **B** to toggle small floor dots. The default trail leads to **White castle entrance**. Settings also offers **White castle labyrinth**, **Yellow castle entrance**, and **Nearest surface exit**. The labyrinth trail stops at the white gate until it is unlocked. Dots follow walkable corridors and actual stair treads, respect closed gates, and use ordinary lighting so they are mostly invisible underground with the lantern off.
- An automated movement test followed the lower-maze trail continuously up the southern stairs and to white castle without review jumps. Browser screenshots verified lit stair dots and darkness with the lantern off. Saves with a player or loose item on the new dividers relocate them to nearby clear footing while retaining ownership.

## Implemented

- The original 25 areas plus four restored southern areas, the blue spine and wings, the white four-room loop, black return galleries and lower crossing, outdoor causeway, dark labyrinth, magnet vault and creator chamber.
- Two continuous floor levels, 0 m and −5.2 m. Five physical flights have 29 treads each, with 5.2 m total descent and 8 m run. No gameplay teleport or screen boundary.
- Indoor rooms and connecting galleries have 4.2 m clear ceilings. Castle walls reach 6.5 m. The lower black tunnel has a solid ceiling and separate stairs; upper crossings have no junction with it.
- Matching locks for all three keys. Keys seat permanently during normal play. The Magic Dot opens the secret masonry while remaining portable. Magnet attraction was added in the 10 September feedback pass above.
- All eight original authored ladder dividers, the new white entrance shortcut, and the accepted indoor review divider. The original interaction circuit and yellow castle's accepted 25 m westward move remain intact.
- Map views for the complete surface, northern and southern regions, underground and black crossing. Named entries for every room and both ends of each stair.
- Older Milestone 2 saves migrate into the full world, retaining item ownership, ladder placement, yellow-gate state and chalice return. New gates start locked.

## Authoring and validation

`src/modern/kingdom.js` is the full-map adapter over the preserved map 1.1 data. It generates collision boxes, floors, ceilings, stair openings and map outlines together. `world.js` retains the earlier accepted review fixtures. The old atlas is a historical planning drawing; the current generated drawing is [kingdom-overhead.svg](kingdom-overhead.svg).

The yellow move is scoped to yellow rooms and their approach. Southern white rooms are not compressed. A three-metre connector at B13's eastern lane prevents the new ST-B1 stair enclosure from stranding a pocket. Stair end landings expand by one cell where needed for continuous floor support.

Run `node scripts/review-kingdom.mjs` to regenerate the drawing and [validation report](kingdom-validation.json). The report rechecks all 375 spawn candidates against the built geometry and assigns fresh components with locks closed and ladder crossings excluded. 307 remain valid; 68 no longer fit the corrected layout and are rejected. Only validated candidates may be used by the future placement system. Runtime randomized placement and dependency solving are still Milestone 4; the old planning component numbers must not be reused.

The 51 automated tests include the accepted interaction circuit, both directions of all four stairs, all ladder walls, all gates and secret opening, save migration, underground drops, locked-region isolation, and a physical walking visit to every room. With gates open and ladder crossings available, all 20,793 navigable floor cells connect; no isolated floor pockets remain. The traversal test uses the actual movement controller, not just a graph flood fill.

Browser checks on this computer rendered the review map, black stairwell, underground stairs and white castle without page errors. Screenshots are in this folder. A separate production-browser check held W down the black stairs, verified the saved lower-floor elevation (−5.185 m with collision clearance), reloaded Continue, and opened the review guide successfully. The production build passes; its main bundle still carries the existing size advisory (about 1.27 MB compressed).

## Scale and pacing to review

A conservative 1.4 m wide, 2.4 m tall dragon-body clearance proxy fits 12,555 sampled floor cells. Another 8,238 are only clear for the player at those sample centers; this includes wall-adjacent cells as well as narrow lanes. The original narrow lanes are retained as player refuges, with larger halls and junctions available for encounters. This is a body-clearance check, not proof of creature turning or pursuit: those require the actual Milestone 5 creature controller and later asset dimensions.

Approximate shortest-route travel from L-02, with relevant locks open and the ladder available:

| Destination | Distance | Walk at 3.5 m/s | Run at 5.5 m/s |
|---|---:|---:|---:|
| Yellow gate | 233 m | 67 s | 42 s |
| Black gate | 90 m | 26 s | 16 s |
| White gate | 449 m | 128 s | 82 s |
| North catacomb entrance | 276 m | 79 s | 50 s |
| Magnet vault | 499 m | 143 s | 91 s |

These are distance/speed estimates, excluding stops, object handling and slower stair/ladder movement. Review whether the southern journey feels purposeful before adding randomized retrieval and enemies.

## Suggested review

Start with the [illustrated guide](index.html?milestone=3). Try ST-B1 from top to bottom, follow the lower passage to ST-B2 and climb back up. Walk the catacombs from ST-D1 to ST-D2 and return through the labyrinth. Inspect the white loop, black castle and their indoor ladder sections. Turn the lantern off briefly underground, then back on with L. Continue and New Adventure retain the familiar fixed interaction circuit.

This remains a geometric blockout. Blender production, creatures, sound and runtime randomization are deliberately later. Review feedback on distances, stair feel and confusing junctions is the next input before Milestone 4.


### September 10 lower-region correction

All lower rooms, passages and white castle are now underground at −5.2 m. Removed ST-D2/ST-D3; only ST-D1 connects this region to the road. The five colored spaces use 40 × 24 m source proportions, including equally sized purple room and blue passage. Rooms have 3.2 m ceilings; white castle has 6.5 m ceilings. Floors and ceilings are checked for every walkable lower-room cell. Updated maps, saved-position migration and fixed breadcrumb destinations. Validation: 52 automated tests, six inspected room views, production browser navigation and production build. See [accuracy audit](Lower-Region-Accuracy-Audit.md) in documentation/reviews for the remaining screen-wrap adaptation.


### Passage and ceiling integrity follow-up

The southern green-to-blue bypass is removed. Both passage doorways are centered; crossing between the passages requires the gold labyrinth. Ceiling joins now include solid vertical closures and roofs over boundary masonry. Regression checks cover centered doorways, mandatory maze routing, upward sight lines, and migration of saves on the removed link. Review entries are grouped by region, stairways and testing tools. All 55 tests pass.
