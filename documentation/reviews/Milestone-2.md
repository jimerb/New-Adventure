# Milestone 2 · Carry, climb and return

## Shorter road and accepted ladder review

Jim confirmed that climbing and recovery work from both sides, and previously confirmed unlocking yellow castle and returning the chalice. His remaining layout feedback was to bring the yellow section closer to L08 while retaining perpendicular approaches.

Yellow castle and its approach now sit 25 m farther west: Y12 begins at X 185, and the gate/approach centreline is X 205.5. Room dimensions and north–south positions are unchanged. The lower road's blue-exit-to-yellow-approach distance is now 115 m instead of 140 m, saving about 7.1 seconds walking each way. Junctions remain at 90 degrees.

The adjustment is authored once in `src/modern/layout.js`, applied to this runtime slice's collision geometry, floor cells, room outlines, fixtures and rendering. The original full map 1.1 atlas remains a pre-adjustment reference. When assembling the complete kingdom, incorporate this accepted yellow placement into its authoring builder; do not apply the slice's horizontal gap removal to unrelated southern regions. Existing Milestone 2 saves migrate player and loose-item coordinates before validation; item ownership, gate state and chalice progress are retained.

23 tests and the build pass. The complete walking route, gates, ladder crossings and save migration are covered. Chrome screenshots confirm the shortened overhead layout and relocated gatehouse rendering.

## 9 September correction after review

Walking toward either foot of a deployed ladder with W now starts the climb automatically. E remains an optional attach control. The previous implementation required E first, which did not match the expected walking interaction. The lantern light was also moved inside the player collider so it cannot enter a wall and darken the view when standing close. A blocked climb step can no longer falsely complete traversal.

22 regression tests pass, including W-only crossings on both sides of all four included ladder walls with per-step masonry clearance checks. Chrome testing confirmed W-only attachment and arrival on the far side; a mid-climb screenshot remained correctly lit. Existing key, chalice, persistence and full-route tests still pass.

8 September 2026 · Ready for Jim's review after his approval of Milestone 1.

## What to review

Open the [game](../../index.html) and select **New Adventure**. Start with the ladder in view. Press E to pick it up, turn right to the low orange wall, and deploy on its green preview. Walk toward the deployed ladder with W to climb and cross automatically. Stop partway and use S to reverse. The key and chalice are on the other side.

Carry the yellow key back over the deployed ladder. Try carrying the sword too: one item means putting down the current item with Q first. Bring the key to the yellow gate, seat it with E, then bring the chalice to the return pedestal. Return and recover the ladder with R and an empty hand. Test recovery from both sides. Pause during a crossing, reload, and Continue: you should resume at the starting foot with exactly one carried item.

For a quicker indoor check, recover the ladder and use M → **Indoor ladder clearance · test divider**. Deploy on the half wall under the gatehouse roof. These entry jumps retain the actual equipment state; they are shortcuts for review only.

Judge pickup targeting, the single-item flow, climb speed, independent look, reversing, and whether recovering the ladder from either side feels understandable. Also judge the amount of walking between the maze and castle. This is the next natural review point because changing these interactions after expanding the map would create rework.

## Implemented

- One authoritative item state for six fixed placeholder objects: ladder, sword, three colored keys and chalice. An object is loose, held, deployed, seated or returned, never owned twice.
- Aimed, obstruction-checked pickup; deliberate Q drop onto open floor; no item stacking, masonry drops, airborne drops or drops into deployed ladder landings.
- A yellow gate that starts locked, rejects the wrong key, opens its actual collider with the matching key, and keeps that key seated for the run.
- Explicit chalice placement at the return pedestal and continued exploration after victory.
- A deployment preview and approved-wall check; continuous capsule sweeps up, across and down a 1.8 m wall; stopping and reversing; occupied-ladder recovery rejection; recovery with an empty hand from either side.
- Item and gate persistence, deployed-ladder persistence, coherent interrupted-climb recovery, and rejection of malformed/inconsistent saves.
- First-person placeholder equipment, deployed ladder rails/rungs, gate bars and seated/returned objects. Held equipment is hidden while climbing and the HUD identifies it as secured.

## Geometry and art decisions

The map remains map 1.1. The three blue dividers L-01, L-02 and L-03 use their authored positions. A temporary, visibly orange **L-review-indoor** divider occupies X 235–236 / Z 217–220 under the gatehouse's 4.2 m roof. It is a removable review fixture, not a change to map topology. Its headroom supports the 1.75 m body at 1.85 m top footing, with 0.6 m remaining. The movement tests still cover the original stair, road, gatehouse, ledge and wall-slide behavior.

The ladder uses a controlled vertical/up-over-down path, independent of look, at 1.35 m/s. Its endpoints sit 0.65 m out from each wall face. The full capsule path is checked before deployment and recovery; that envelope also clears the smaller folded bundle. Deployment/folding and gate raising snap between placeholder poses. Hinged animation, hands and production textures remain later visual work; no Blender work was needed to prove this interaction.

New Adventure starts in the blue ladder fixture, with the key and chalice across L-02. This fixed arrangement is intentionally not the future randomizer. White/black keys have no corresponding gates in this slice. The sword has no combat. No creatures, magnet or Magic Dot are implemented yet.

## Verification

- `pnpm test`: **20 passed**, including a full completion route using normal movement and ladder traversal with no review entry jumps after initial spawn. That test returns for the chalice and subsequently recovers the ladder.
- Every included ladder wall passes crossings from both directions and recovery at the far foot, including the indoor roof fixture. Tests also reverse mid-climb, prohibit lateral/top jumping, reject occupied landings and a deliberately obstructed ceiling, and check wrong-key rejection and solid closed-gate collision.
- Save tests cover carrying, deployment, interrupted climbing, seated keys, gate state, returned chalice, pausing during a hop, and corrupt/inconsistent ownership. The earlier movement save uses a separate namespace and is not silently migrated.
- Chrome browser automation exercises actual E pickup/deploy/climb/unlock/return controls and R recovery, with reloads between stages. Named fixture positions are used to shorten browser travel; the separate simulation test proves continuous travel. No uncaught page errors were observed. Screenshots show the deployed ladder and returned chalice.
- Production build passes. The existing bundle-size advisory remains. Foreground mouse comfort and sustained hardware performance are for user review; headless browser timings are not a performance claim.

## Continuation checkpoint

Milestone 2 is implemented locally on main and ready for review. Do not expand to Milestone 3 until the interaction review is accepted or its feedback addressed. Next, generate the remaining kingdom from map 1.1, replace the temporary indoor fixture with authored interiors, and prove the black underpass and castle shells while preserving these interaction tests. Blender remains deferred to the relevant prototype/production needs in the plan.
