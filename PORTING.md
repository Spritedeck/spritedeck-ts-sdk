# Porting reference

The readable build is `dist/index.mjs`. It is a single, unminified ES module
with source-region comments that identify the original TypeScript module for
each block. `dist/index.mjs.map` embeds the complete TypeScript sources,
including types and comments. `dist/index.d.mts` is the public data/API schema.

Run `npm run build` to regenerate all three files.

## Suggested porting order

1. Port the plain data shapes from `dist/index.d.mts`.
2. Port hydration: `TileSet`, `Tile`, `ComponentDefinition`, `ObjectType`, and
   then `createDocumentChild` and `SpritedeckDocument`.
3. Port primitive rendering in `Rectangle` and `Stamp`.
4. Port connected adaptive tiling from `RectangleAutotiling`.
5. Port render-plan ordering from `SpritedeckDocument`.
6. Port validation and asset resolution from `buildDocument`.
7. Port the API client and browser live-preview transport last; neither is
   required for loading a local export.

## Core conventions

- Source rectangles and destinations are `[x, y, width, height]` tuples.
- Exported children and layers are front-to-back. Hydration reverses them so
  render plans are back-to-front.
- Render data is grouped by image and source rectangle. Each group contains
  multiple destination rectangles to reduce renderer state changes.
- A tile owns one looping animation. Invalid frame durations become 200 ms.
- Pattern rendering supports stamp, horizontal three-part, vertical
  three-part, nine-slice, and adaptive modes.
- Adaptive neighbor masks use eight bits in clockwise order: north, northeast,
  east, southeast, south, southwest, west, northwest.
- Connected adaptive rectangles are rasterized onto a shared cell grid before
  neighbor masks are resolved.
- Rooms contribute children to document layers, then room frames/stamps render,
  then markers render.
- Asset loading is deliberately separate from document hydration. Render data
  is available only after tile-set images have loaded.

The short tile-slot strings such as `tl`, `h3m`, and `m_nw_ne` are serialized
format keys, not minified identifiers. They mean top-left, horizontal-three
middle, and middle-with-missing-northwest-and-northeast-corners respectively.
