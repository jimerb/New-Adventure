# Blue outdoor maze accuracy audit

The five adjoining outdoor rooms now use the original 40 × 24 proportions and wall bitmaps, replacing the earlier 40 × 21 repaired patterns. Sources are the local ROM, data/rooms.json, and adventure_referenceMap2.png.

L04, L07 and L06 stack directly; L05 joins L06 on the left and L08 joins L07 on the right. Enter south of L08 and leave north of L04. The dedicated L05-to-L04 corridor and exterior loop are gone. L06's southern border has no false doorway. Obsolete road mouths are sealed with visible, collidable masonry.

## Shorter approaches and larger maps

An empty 23 m travel band was removed between the maze/castle and road, and another 27 m between L04 and black castle. Resulting approaches are approximately 34 m from L08 to the road, 12 m from yellow gatehouse to the road, and 11 m between L04 and black gatehouse. Rooms and stair flights retain their dimensions. The accepted lower region shifts together by 23 m, preserving its internal geometry.

The default above-ground map fits the blue maze, yellow castle and black entrance. The black interior has a separate view. **Blue maze · close up** fills the map with the five rooms. Wheel zoom, drag pan and double-click fit remain available.

## Walking and ladder trails

Settings offers fixed **Blue maze · walking route** and **Blue maze · ladder shortcut** trails. Both run from the L08 approach to the L04 exit and appear on the floor and overhead map.

The principal shortcut is the original divider near the bottom of **L04**, at local coordinates (22,18), with a 2 × 4 m footprint lowered to 1.8 m. The previous invented L07 shortcut is removed. The reviewed L07 item fixture and optional L08 crossing remain. The L04 ladder supports climbing and recovery from either side; its trail is shorter than the ordinary walk.

## Explicit continuous-world adaptations

Original screen-edge returns cannot all coexist in this flat arrangement: 04 right leads to 05, 05 right to 06, and 06 right returns to 04. This build preserves the composite arrangement rather than introducing portals.

Unused exterior openings are sealed flush. Eleven small local doorways connect pockets that originally depended on screen returns, including the ordinary L06 route. These remove 48 original wall cells; exterior closures add 80 wall cells. Each room records these as auditPatches and auditSeals. The three low walls retain original wall footprints.

| Room | Original cells checked | Exterior cells sealed | Doorways | Original wall cells removed |
|---|---:|---:|---:|---:|
| L04 | 960 | 16 | 3 | 12 |
| L07 | 960 | 12 | 1 | 4 |
| L06 | 960 | 8 | 2 | 12 |
| L05 | 960 | 20 | 2 | 8 |
| L08 | 960 | 24 | 3 | 12 |

This does not reproduce every screen-wrap pairing. Every other core wall cell matches an independent ROM decode in the collision audit.

## Verification

The 61-test suite checks all 4,800 blue core cells, joined doorways, sealed exterior boundaries, physical walking along the full trail, L04 ladder traversal and recovery, relocated saves and objects, whole-world reachability, and lower-region enclosure. Browser checks cover both breadcrumb choices, map rendering, M return, first-person rendering and settings persistence. The production build passes.

![Above-ground overview](blue-maze-overview.png)

![Walking trail](blue-maze-walking.png)

![Ladder shortcut trail](blue-maze-ladder.png)
