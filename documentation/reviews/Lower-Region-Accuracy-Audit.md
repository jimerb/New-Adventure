# Lower-region accuracy audit

The earlier gold-maze blockout was substantially different from the original. This audit replaces its repaired room patterns with ROM-derived geometry. The three room cores now match all 2,880 original wall/floor cells at their correct proportions. **The six screen-wrap links are adapted, not reproduced exactly.**

## Underground room correction — September 10

The complete lower region now shares the −5.2 m floor: gold maze, purple room, blue passage, orange room, blue room, green passage, white gatehouse and white castle interior. Removed the two unnecessary side stair flights; ST-D1 remains the surface entrance. The five colored spaces use original room bitmaps at 40 × 24 m, following the relative proportions in adventure_referenceMap2.png. Blue passage formerly occupied 35 × 68 m; green passage occupied 35 × 38 m.

Floors, visible meshes and ceilings for rebuilt spaces are generated from the same cell grid. Standard rooms have 3.2 m ceilings; white castle retains 6.5 m ceilings. All lower room floor cells have automated visible-floor and roof coverage checks. Six room views were inspected in the browser, and physical navigation tests visit every room. Previous saves migrate to the new underground layout. Shared screen-return galleries remain the documented continuous-world adaptation.

## Connection and ceiling integrity follow-up

The southern green-to-blue bypass is removed. Both passage doorways are centered; crossing between the passages requires the gold labyrinth. Ceiling joins now include solid vertical closures and roofs over boundary masonry. Regression checks cover centered doorways, mandatory maze routing, upward sight lines, and migration of saves on the removed link. Review entries are grouped by region, stairways and testing tools. All 55 tests pass.

The earlier floor/roof coverage check did not detect vertical openings between unequal ceiling heights. The new sight-line audit explicitly exercises those joints.

## Evidence and baseline

- `Adventure (1978).bin`: SHA-256 `b0326b45e5cab066b2d03f1e683708d82de3ffe60b2e968bf88c5494237f0a96`.
- `data/rooms.json`: original room bitmaps and exit tables, independently checked against the ROM by `scripts/audit-lower-region.mjs`.
- `src/core/engine.js`, `rowOf` and `applyEdges`: unequal visible row bands and opposite-screen-edge arrival behavior.
- `data/behaviour.json` and `ANALYSIS.md`: Games 2/3 routing. Game 1 uses a different lower-region entry.
- The supplied reference depicts gold rooms 0A, 09, 0B from north to south. The orange rooms inside white castle are outside this audit.

The old `documentation/build_map.py` deliberately sealed source edges, joined disconnected lanes by cutting walls, and added central doors. Its “repair” operation was a redesign, not an accurate conversion. The new runtime bypasses that operation for the gold maze and directly consumes the original room data. Historical source/planning files remain preserved.

## Measured differences and corrections

| Room | Old added wall cells | Old removed wall cells | Corrected wall/floor footprint |
|---|---:|---:|---:|
| 0A | 26 | 13 | 960/960 match |
| 09 | 37 | 34 | 960/960 match |
| 0B | 44 | 34 | 960/960 match |

The 188 changes above compare the old 40×21 repaired templates with the source expanded using the old three-unit row scale. They exclude external corridors and do not hide the separate proportion error: the original visible bands are 8/16/16/16/16/16/8 units. At four original units per metre, each room is **40×24 m**, with bands **2/4/4/4/4/4/2 m**.

The three rooms now touch directly. All naturally aligned openings between 0A/09 and 09/0B survive, instead of one central connector. The source wall footprint includes the center spine, side channels and bottom chamber. No interior “repair” cuts remain.

Room 0B's south boundary is solid in the bitmap. Its exit-table byte points down to 1C, but that does not create a normal walkable doorway through the wall. The invented bottom-center exit is removed. Its real left and right edges now lead to the green and blue passages through level underground connectors. ST-D1 remains the northern descent from the road. There are now three stair flights in the kingdom, including the two black-castle flights.

## Every labeled return

Side transitions retain the player's vertical coordinate and arrive on the opposite horizontal edge of the target room. Labels are scoped to the gold maze.

| Label | Original pair, bidirectional | Band |
|---|---|---|
| A | 0A west ↔ 09 east | upper side opening |
| B | 0A west ↔ 09 east | middle side opening |
| C | 0A west ↔ 09 east | lower side opening |
| D | 0A east ↔ 09 west | upper side opening |
| E | 0A east ↔ 09 west | middle side opening |
| F | 0A east ↔ 09 west | lower side opening |

**Remaining topology adaptation:** all twelve openings are present and labeled on the game map, but two shared external return galleries connect them. These galleries introduce extra junction choices and do not enforce the original one-to-one A–F pairing. The letters identify the original ports; they are not promises of paired teleport doors.

The original opposite-edge wraps cannot be laid out as these three unique, adjacent rectangles with the same connections on one flat floor. Exact pairings would require non-Euclidean transitions, duplicated room space, or a larger network of grade-separated crossing passages. The current choice keeps continuous walking and a compact single-level maze core. This is a deliberate, disclosed compromise; 100% core footprint agreement does **not** mean 100% route/puzzle equivalence. Do not describe this map as fully identical to the original.

## Adjoining lower rooms

| Original | Modern area | Normal doorway relationships |
|---|---|---|
| 0D | Green passage | White castle to north; blue room to south; gold maze on the right; no direct blue-passage bypass |
| 0C | Blue passage | Purple room to north; orange room to south; gold maze on the left; no direct green-passage bypass |
| 0E | Blue magnet room | North doorway to green passage |
| 1C | Purple room | South doorway to blue passage in Games 2/3 |
| 1D | Orange room | North doorway to blue passage in Games 2/3 |
| 0F | White castle entrance | Gated castle entry and southern approach to green passage |

The five colored rooms and passages now use the source 40 × 24 room footprints, with enclosed boundary extensions where screen returns cannot be represented continuously. Castle machinery and item fixtures remain. All these areas share the underground floor; there are no side-room stairways. Inaccessible exit-table entries through solid walls are not fabricated as doorways.

The original bridge can cross a wall. The modern folding ladder has one explicit crossing on the four-metre central spine near the bottom of 0B: a 4×4 m section is lowered to 1.8 m. Its footprint stays solid and unchanged. Other source walls remain full height. This is a movement adaptation, not a source door.

## Verification and review

Run `node scripts/audit-lower-region.mjs`, `pnpm test`, `node scripts/review-kingdom.mjs`, and `pnpm build`.

- ROM bitmaps and exit bytes are verified independently of the generated modern map.
- A separate test decodes ROM bits and samples the actual collision controller at every maze cell.
- Movement tests visit every area and traverse all stairs and ladder crossings in both directions.
- Fixed breadcrumbs lead from ST-D1 through the maze and the western side ascent to white castle.
- Saves stranded by changed gold walls or the old central ascent relocate to valid nearby footing, preserving equipment.
- Browser checks cover map labels, combined lower map, M, zoom/pan, breadcrumbs and production rendering.

See [measured results](lower-accuracy.json), [source/core comparison](lower-accuracy.svg), and [combined playable map](lower-region.png). Review the restored maze and the disclosed return-gallery compromise before Milestone 4 randomization.
