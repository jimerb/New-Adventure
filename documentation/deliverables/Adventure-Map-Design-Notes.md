# Adventure: Continuous Kingdom

Map design 1.1 · 8 September 2026

This is the proposed development map for the modern first-person game with randomized portable items. Version 1.1 preserves all floor, full-wall, gate, half-wall and stair geometry from version 1.0. It replaces fixed item assignments with validated placement rules. It keeps the three castles, the source labyrinth silhouettes, the white castle’s four-part loop, the black castle’s six interior connections, and the chalice’s return to the yellow castle. Screen boundaries become physical passages. Classic Adventure remains a separate main-menu option.

The deliverable is an editable planning map, not a finished level. The SVG is the visual drawing; JSON contains identified geometry, walls, doors, stairs, items and routes; the Python builder is the reproducible authoring source. The standalone HTML atlas is the easiest way to review it. It needs no server or internet connection.

## Reading the drawing

North is up. Coordinates are in metres, with x increasing east and map y increasing south. Game vertical elevation is separate. Surface floor is 0m; underground floor is −5.2m. The lower tunnel drawn across the black castle is beneath the surface passages. Dashed teal means an underground projection, not another surface junction.

Dark blue-gray walls are full barriers. Underground full walls are green-gray. Orange is ladder-crossable, ochre is ordinary hop height, red is a keyed gate, and magenta is the Magic Dot seal. Unmarked solid geometry always counts as a full barrier. Pale colored areas are walkable floor. The rectangular room identifiers are development labels, not screens or player-facing signs.

Castle ceilings are omitted from the plan so their interiors can be read. Every castle gate opens into a roofed gatehouse and enclosed hall. Castle return galleries are also enclosed. The dark labyrinth and the secret chamber are roofed. The blue labyrinth, exterior road and causeways are open to the sky.

## How the source was interpreted

The attachment is the primary visual reference. Its rooms were matched against `data/rooms.json` and the gate behavior in `data/behaviour.json` from `jimerb/New-Adventure`, pinned to commit `39b3ec9d80c71ba7cd134c96b758053336f8b4bd`. This recovered recognizable wall motifs and room identities instead of treating the image as an approximate sketch.

Repeated letters are scoped to their own adjoining-screen connections. A C inside the white castle does not connect to a C in the outside dark labyrinth. The new map uses explicit endpoint room IDs and corridor IDs instead of carrying those ambiguous letters forward. It preserves selected room adjacencies, not every original directional screen-edge transition. Duplicate returns can become one corridor, and routes are now bidirectional physical spaces.

| Source area | Source rooms | Modern IDs | Treatment |
|---|---|---|---|
| Black interior, upper row | 13, 14 | B13, B14 | Original left/right order and wall motifs |
| Black interior, lower row | 15, 16 | B15, B16 | Original left/right order; Dot recess off B15 |
| Black entrance hall | 1B | BH | Connects to B16, then the new gatehouse BG |
| Black exterior | 10 | BG and its southern approach | Screen boundary becomes a roofed gatehouse and approach |
| Blue vertical spine | 04, 07, 06 | L04, L07, L06 | Original north-to-south arrangement |
| Blue side wings | 05, 08 | L05, L08 | Southwest and east wings retained |
| Yellow interior / exterior | 12 / 11 | Y12 / YG | Enclosed return hall and gatehouse |
| White upper row | 17, 18 | W17, W18 | Original quadrant order |
| White lower row | 19, 1A | W19, W1A | Entry stays through 1A |
| White exterior | 0F | WG and southern approach | Gate stays outside the interior loop |
| Outside dark labyrinth | 0A, 09, 0B | D0A, D09, D0B | Three underground sections, north to south |
| Empty road and southern screens | Surface motifs | Named roads and MAG vault | Consolidated into continuous travel space |
| Secret screen and separating line | Image’s eastern extension | SEC and S-DOT | Physical room behind a special full-height wall |

The source’s 40-column by 7-row patterns were expanded to a 40m by 21m planning footprint. Screen-edge openings were sealed and deliberate doorways added. Disconnected lane islands were joined with selected wall cuts; these are visible through the atlas’s “Doorway and lane cuts” overlay. The JSON records 458 cut cells, including new-room doorways. This is a disclosed reinterpretation of the motifs, not an exact trace. Some narrow lanes still need widening in the 3D blockout.

## Regional flow and deliberate changes

### Black castle

Keep the four quadrants and all six unique connections between them:

| Connection | Physical solution |
|---|---|
| B13 ↔ B14 | Upper east-west passage, B01 |
| B13 ↔ B15 | Western north-south passage, B02 |
| B14 ↔ B16 | Eastern north-south passage, B03 |
| B15 ↔ B16 | Lower east-west passage, B04 |
| B14 ↔ B15 | New enclosed return gallery around the north and west, B05 |
| B13 ↔ B16 | Lower tunnel B06, using stairs ST-B1 and ST-B2 |
| B16 ↔ entrance hall | B07, then B08 through BG |

The lower tunnel crosses below the upper circulation. There is a solid ceiling and no door at the crossing. This retains the dense connections without introducing a new four-way intersection. Both tunnel mouths look like ordinary stairs inside the castle. The long outer gallery gets alcoves, bends in its sightline and changes in masonry; those are visual details within its existing footprint.

The chalice may be in any eligible region, including B14, but is not assigned to this room. Rhindle’s main encounter can use a widened B14 pocket with at least two escape routes into the loop. Creature guarding behavior must follow the actual item arrangement when appropriate, rather than assuming the chalice is here. The Magic Dot sits in an optional recess off B15, separated by L-BD. Its hiding place never gates the main objective.

### White castle

Preserve the cycle W17 ↔ W18 ↔ W1A ↔ W19 ↔ W17. The only exterior entrance goes through WG into W1A. The old orange maze becomes pale stone with warm copper or amber accents inside the white castle, keeping it visually distinct from the dark underground labyrinth.

A new general-purpose alcove WK off W17 has one entrance across the 1.8m divider L-WK. Depending on the seed it may contain the yellow key, black key, sword, magnet or chalice, or remain empty. The white key cannot start there because it is inside its own locked castle. The ladder cannot start there because it is needed to enter. A validated seed establishes whether this crossing is essential to that particular playthrough, while the normal walking route around the four-section loop stays intact. L-04 is a separate optional shortcut inside W1A.

### Blue labyrinth

Keep L04 → L07 → L06 as the vertical spine. L05 remains southwest; L08 remains east of L07. Retain 04–05 with a western gallery, 05–06 with their shared connector, 07–08 with the east connector, and 05–08 with the southern return gallery.

The original direct 04–06 connection is intentionally removed: travel between them through 07. Keeping another crossing here made the space harder to read without adding useful play. The southern gallery meets the L06 road exit at an intentional open forecourt. This is a real junction. The east wing has its own physical route back to the road.

The ladder may appear in L06, but its starting position is randomized. Yorgle uses the broader forecourt and maze approaches. Retain blue stone as the recognizable material, with open sky and distant castle silhouettes wherever full walls allow them to be seen.

### Dark labyrinth and the white approach

The dark labyrinth is outside the white castle and is accessible before any castle unlock. It is an eligible region for any of the seven randomized items; the white key is no longer guaranteed to be here. From the road, descend ST-D1 into D0A, continue through D09 to D0B, then ascend ST-D2 to the southern approach. A second eastern passage links D0A and D09, retaining the feeling of local returns.

A new western surface causeway also connects the road to the southern approach. It is an intentional bypass of the darkness. A seed may place the white key on a surface route, underground, or inside another reachable castle. The surface causeway provides a clear alternative for moving items, whether or not the player has explored underground. This avoids making every ladder or key delivery repeat the same dark section.

The permanent left-hand lantern supplies a readable pool of light. It uses no fuel and occupies no gameplay carry slot. It clips to the belt while climbing. Grundle can patrol a widened D09 encounter pocket; do not place its entire body in a compulsory narrow stair throat.

### Yellow castle and exterior road

Yellow is the orientation landmark and home destination. The yellow key is randomized and must be obtainable without opening the yellow gate. It may be inside another castle if that castle can be unlocked first. The gate opens permanently onto the fixed return pedestal in enclosed Y12. The sword also moves between games. The player starts outside, so a locked yellow gate never traps them at the beginning.

The road ties together the blue maze, yellow approach, north catacomb stair, western causeway and eastern secret wall. The road’s west end is a closed overlook, not an unexplained wrap. The small southern vault retains the stable development ID MAG but is now called Southern vault. It is a general item-placement space; the magnet is not guaranteed to be there. Landscape, cliffs and full stone boundaries make the world’s outer limits physical.

### Secret room

Replace the original line and off-screen trick with a single full-height seal at the road’s eastern end. Use slightly different mortar and a hairline crack, with a small dark mineral inclusion that resembles the Dot. Avoid a bright quest icon or a large glowing portal.

Bring the Dot from B15 and interact with S-DOT. The seal fractures locally and opens a permanent doorway into SEC. The Dot is consumed into the seal. The sword cannot break ordinary walls; the ladder cannot cross this wall. Returning the chalice offers “Continue exploring” so the secret remains available afterward.

## Wall and traversal contract

| Class | Planning height | Behavior | Visual cue |
|---|---:|---|---|
| F: full barrier | 3.6m outside; 4.2m to indoor ceiling | No jump, ladder or creature-item bypass | Continuous masonry, substantial cap or ceiling connection |
| L: ladder wall | 1.8m | No ordinary jump; deploy the folding wall ladder | Orange on plan; worn narrow saddle stones in the game |
| H: low ledge | 0.45m | Ordinary hop or walk around | Broken rubble and irregular edge |
| G: castle gate | 4.2m | Matching key only; stays open after unlock | Portcullis in a complete stone gatehouse |
| S: Dot seal | 4.2m | Dot interaction only; permanently opens | Subtle distinctive mortar and hairline crack |

Castle exterior silhouettes should rise at least 6.5m, with roofs and higher towers. This shell height is separate from the 4.2m indoor collision walls. The gate aperture is 5m wide, with full-height stone returns on both sides. No low strip runs around a gatehouse, major region boundary, stair enclosure or secret chamber.

Exactly eight marked sections accept the ladder: general loot-access L-WK, fixed secret-access L-BD, and six dividers L-01 through L-06. The main room routes remain intact. Three of those dividers also border small isolated floor pockets, which the randomizer treats as ladder-dependent whenever an item is placed there. Whether a crossing matters to the main objective therefore depends on the seed. Every other wall is full height unless explicitly marked H-01. A half wall is approximately chest/head height and requires the ladder; it is not an ordinary jump target.

The folding ladder has rails on both sides of a 1m-thick wall with a saddle over the top. Its deployed shape forms one continuous crossing. Align to authored sockets, show a placement preview, climb, step down on the far side, and allow retrieval from either side when empty-handed. Do not let the player walk along wall tops. The valid crossing occupies at least a 3m-wide strip, with clear landing floor on both sides.

A 4.2m ceiling above a 1.8m wall leaves 0.65m clearance over a 1.75m standing player. The ladder’s animation and hand positions must fit this volume. Stair flights descend 5.2m over an 8m run, approximately 33 degrees, using about 29 risers. Underground rooms have 4.2m clear height and 1m of structure between their ceiling and surface level. Cut a real stairwell opening with at least 2.1m moving headroom; do not simply connect two overlapping flat floors.

## Randomized placement is the main game

Seven objects shuffle: the yellow, white and black keys, sword, magnet, folding ladder and chalice. The Magic Dot starts at its fixed B15 recess. Player start, the yellow return pedestal, castle gates, the special seal and the permanent lantern are also fixed. The Dot remains portable once picked up, and is consumed when it opens the seal.

There is no fixed yellow → white → black order. The yellow key may be in white or black castle if a chain of obtainable keys leads to it. The chalice may even start in yellow castle, sufficiently far from the pedestal; the player must pick it up and deliberately return it to win. We can later apply difficulty preferences to avoid very short games, but those preferences are separate from solvability.

“Anywhere” means a clear, reachable floor placement in the map. It does not mean in solid masonry, on a roof, inside a gate, across an unapproved full wall, or blocking a ladder landing. The prototype provides 375 candidate positions across castle rooms, their connecting passages, the blue labyrinth, outside roads and the dark labyrinth. These have a clear 3-by-3 planning-grid neighborhood and avoid gates, stair footprints, the starting position and return pedestal. Final asset-size and collision clearance still require 3D checks.

The creator chamber behind the Dot seal and the tiny fixed Dot recess are excluded from ordinary randomization. This keeps the secret optional and prevents a required key from depending on finding an Easter egg. Other ladder-access pockets may contain important items when the ladder can be obtained first.

### Placement rules

| Situation | Decision |
|---|---|
| Yellow key inside yellow, white key inside white, or black key inside black | Reject |
| White key in black and black key in white | Reject the circular dependency |
| Three castles each contain the key needed for the next, with no accessible entry key | Reject |
| Ladder inside a pocket that can only be entered with the ladder | Reject |
| Ladder inside white while the white key needs that ladder | Reject |
| A key inside a different castle whose key is obtainable first | Allow |
| Sword, magnet or chalice behind a half wall | Allow if the ladder and any required castle key can be obtained first |
| A useful item on the far side of a full wall with a normal route around | Allow if the full route and its prerequisites are reachable |
| An isolated space with no legitimate route | No spawn position; reject any future proposed placement there |
| Required item inside the Dot-sealed chamber | Reject |

The generator proposes distinct item positions and simulates progressive access until no new key or tool can be reached. It accepts only arrangements in which all seven objects can be recovered, the yellow return destination is reachable, and the fixed Dot and optional creator chamber can eventually be reached. A failed proposal is discarded. After 512 failed proposals for one seed, report generation failure rather than launch a broken game. The tested sample needed at most seven proposals.

This is a dependency check on actual floor regions, not just a list of prohibited rooms. It accounts for all marked half walls and all three locked gates. The fixed-point discovery groups in the atlas indicate which objects become accessible after earlier discoveries; they do not grant a multi-item inventory.

### One-item transport still works

Keys seat in their locks, and gates stay open. The lantern uses no carry slot. To retrieve an object across a half wall, carry and deploy the ladder, cross empty-handed, pick up the object, and cross back with it while the ladder stays deployed. Deliver or safely set down the object, then return empty-handed to recover the ladder from either side. During climbing the carried object is secured to the body while retaining its carry slot.

The ladder-dependent regions in this map are terminal pockets, not long chains of compulsory ladder crossings. That means an item can be brought out over one deployed ladder and then delivered along walking routes. The solver may reason about eventual access using the ladder, but it does not require multiple ladders deployed simultaneously. The optional Dot uses the same transport pattern as randomized loot.

### Preserve solvability after the start

The bat can steal loose objects, but its drop must be on clear floor reachable from the player through currently open gates without requiring a ladder crossing. This conservative rule prevents a theft from putting the only ladder behind itself or placing a key behind its locked gate. It applies to the bat even when an initial randomized placement behind a ladder wall was legal. The fixed Dot is excluded from bat theft, and deployed ladders cannot be stolen.

Ordinary player drops stay on the reachable side of the collision surface. Do not throw or magnet-pull items through full walls, shut gates or the secret seal. If physics sends an item out of bounds, restore its last valid resting position. Capture and reload preserve opened gates and item recovery state. Save the seed, actual object positions, deployed ladder and permanent unlocks; loading must not reroll the world.

The sword and magnet are useful but are not prerequisites for traversing the map. Dragon encounters must allow escape and avoidance, so a sword behind a castle does not become an undocumented key to that castle. Creature collision, camping and bat recovery need their own runtime tests. Never rely on a random bat event to make an otherwise impossible seed completable.

## What was checked, and what still needs a blockout

The original validation report retains 27 passing checks against the version 1.0 illustrative item arrangement. Those positions are now explicitly labeled as a test fixture, not live-game spawn assignments. All 17,217 authored floor cells still join the complete kingdom once requirements are met.

The new randomization report covers 1,000 seeded games, all accepted only after dependency validation. It rejected 585 invalid candidate arrangements, with at most seven proposals needed for any tested seed. Sixteen new checks cover own-castle key locks, mutual key cycles, mixed key/ladder cycles, the ladder trapping itself, unique clear-floor positions, the fixed secret exclusion, varied key-discovery order, and unchanged floor, wall and stair geometry. The former black-key alcove was shown to support five different objects in valid arrangements, while correctly rejecting the white key and ladder.

These checks operate on floor connectivity and gate states. They do not prove 3D stair headroom, camera comfort, collision clearance, creature movement or the timing of theft and capture. Source motif lanes can narrow below the intended 3m main-route target; widen them in place during greyboxing, preserving their turns. Use narrower lanes only as deliberate player refuges, with a broader route for dragons. Full-width stairs and ladder recovery volumes need capsule sweeps in the engine.

In the old illustrative placement, the chalice return is roughly 460m, or about two minutes of uninterrupted walking at 4m/s. Random placements change that distance, and item shuttling adds meaningful travel. Test the complete loop before decorating it. If travel drags, shorten the long approach galleries and causeways first while preserving the adjacency graph; do not add teleports. The main decisions are ready for a blockout, while exact metre dimensions remain adjustable.

## Editing and handoff

- Open `Adventure-Map-Atlas.html` in a browser. Zoom, choose a region, inspect a wall, toggle the source cuts or candidate item positions, and choose among twelve validated example seeds. The reference button shows the supplied original image.
- Edit `adventure-map.svg` in a vector editor for review annotations or presentation changes. Its wall IDs match JSON. SVG edits alone do not update the connectivity model.
- For authoritative layout changes, edit `build_map.py`, then run `python build_map.py`, `python randomize_map.py` and `python package_map.py` from the source directory. The first builds geometry and checks the original fixture; the second derives spawn positions, tests random seeds and removes fixed gameplay assignments; the third builds the standalone atlas and notes. Python requires NumPy and SciPy. The generated JSON is the interchange format for a future blockout importer.
- Keep `rooms.json`, `behaviour.json`, `layouts.json` and `Original-Reference.png` as source references. They are bundled with the package. This work does not modify the GitHub repository.
- After a geometry or traversal change, rerun the checks and review the affected region in 3D. The included SVG and atlas are review outputs; the source script and versioned JSON make subsequent changes explicit.

The next development milestone is a graybox that can play several validated seeds, including one with the yellow key in a different castle and one with the chalice behind a ladder wall. Then test the full black-castle loop. Use the existing castle, creature, lantern and tool sheets as art direction after this route feels good in first person.

Artifact review: the map SVG was rendered and visually inspected, and the atlas JavaScript passed syntax validation. An interactive browser smoke test could not run in this environment because its browser executable was unavailable.


Historical reference: Atari’s own [Adventure instructions](https://atari.com/pages/adventure) explicitly prevent the original bridge from bypassing a locked castle gate or crossing into the next area through a boundary. Keeping protected castle and region walls is therefore consistent with that original constraint. Our complete-dependency validation, permanently open gates and conservative bat-drop rules are deliberate modern design choices, not a claim to reproduce the original randomizer byte for byte.
