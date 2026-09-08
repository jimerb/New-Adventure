# Adventure map package, version 1.1

Start with `deliverables/Adventure-Map-Atlas.html`. Open it in a modern browser; all map data and the original reference are embedded, with no network requests.

Read `deliverables/Adventure-Map-Design-Notes.md` for source interpretation, deliberate topology changes, wall heights, progression, one-item carrying rules and blockout requirements.

- `deliverables/adventure-map.svg`: editable vector master drawing.
- `deliverables/adventure-map.json`: geometry and traversal data, with stable IDs.
- `deliverables/Adventure-Map-Preview.png`: high-resolution overview.
- `deliverables/validation.json`: 27 passing planning-grid checks and their scope.
- `randomize_map.py`: candidate positions, seeded generator and dependency validation.
- `deliverables/randomization-validation.json`: 1,000 accepted seeds and 16 randomization checks.
- `v1-geometry-baseline.json`: previous geometry for preservation checks.
- `build_map.py`: geometry authoring, source adaptation and connectivity tests.
- `package_map.py`: builds the standalone atlas and copies the design notes.
- `Design-Notes.md`: editable design-note source.
- `Original-Reference.png`: the supplied source image, unchanged.
- `rooms.json`, `behaviour.json`, `layouts.json`: repository reference data at the commit recorded in the design notes and map JSON.

To rebuild after editing the Python geometry source:

```sh
python build_map.py
python randomize_map.py
python package_map.py
```

Requires Python 3, NumPy and SciPy. Preview PNG is a rendered convenience export; regenerate it from the SVG with a vector image tool. The scripts do not automatically update the prose notes or preview raster after geometry changes.

This package designs the level. It does not change the game repository and is not yet a 3D collision mesh. Preserve map connectivity when refining corridor widths, stairs, ceilings and creature encounter spaces during the first-person blockout.

Version 1.1 keeps all original geometry and replaces permanent item positions with a validated randomization layer. The atlas defaults to fixed landmarks only; choose a sample seed to display randomized objects. The original fixture routes are retained in JSON for regression checks, not as the prescribed game order.
