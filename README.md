# Spritedeck TypeScript/JavaScript SDK

![Spritedeck mascot](https://res.cloudinary.com/dzfwb0xu5/image/upload/v1794956715/spritedeck.com/ts-sdk-github/TheGuy128_dfhogy.png)

Client SDK for fetching, building, and hydrating Spritedeck documents.

Install with NPM:

```
npm install spritedeck@latest
```

## Simple Quick Start usage

Draw the content of a Room to an HTML `canvas` element.

[Demo on CodePen](https://codepen.io/editor/punkydrewster713/pen/01a1fa3d-a959-739a-8fcd-30e380340448/4672d32ab2ad3f5079da8be101644758)

```ts
import { buildDocument, Room } from "spritedeck";
import documentJson from "./content.export.json"; /* Your code export content here */

const initSpritedeckDrawing = async () => {
  /* Create a Spritedeck document from the exported JSON */
  const spritedeckDocument = buildDocument({
    documentJson,
    resolveAsset: ({ originalSource }) => originalSource,
  });

  /* Load tile set images (required before drawing) */
  await spritedeckDocument.loadAssets();

  /* Size the canvas to the first room in the document */
  const room = spritedeckDocument.children.find(
    (child) => child instanceof Room,
  );
  const canvas = document.querySelector("#some-canvas-element");
  canvas.width = room.width;
  canvas.height = room.height;
  const context = canvas.getContext("2d");

  /* Draw everything, back to front */
  for (const item of spritedeckDocument.getRenderPlan()) {
    for (const group of item.renderData) {
      for (const dest of group.dests) {
        if ("color" in group) {
          context.fillStyle = group.color;
          context.fillRect(...dest);
        } else {
          context.drawImage(group.image, ...group.source, ...dest);
        }
      }
    }
  }
};

initSpritedeckDrawing().catch(console.error);
```

## Live documents

Fetch a document from Spritedeck while developing so content changes are
available without rebuilding your application:

```ts
import { createClient } from "spritedeck";

const client = createClient({
  projectId: "colorful-coffee-x9rh5e",
  publicToken: "pubtoken_...",
});

const document = await client.fetchDocument({
  documentId: "doc_ewj4vuye4sbegwb",
});
```

`document` is a hydrated `SpritedeckDocument` instance. It exposes document
metadata plus hydrated tile sets, tiles, Object Types, markers, and child
objects:

```ts
import { ObjectPlacement, Rectangle, Room } from "spritedeck";

console.log(document.id, document.name);

await document.loadAssets();

for (const child of document.children) {
  if (child instanceof Room) {
    console.log(child.name, child.children.length);
  }

  if (child instanceof Rectangle) {
    const renderData = child.getRenderData();
  }

  if (child instanceof ObjectPlacement) {
    console.log(child.objectType?.name, child.variant?.name);
    const renderData = child.getRenderData();
  }
}
```

### Rendering a document

`getRenderPlan()` returns the document's entities in back-to-front draw order.
It applies document layers, layer visibility, Room traversal, stamps, and marker
placement so renderers do not need to reproduce Spritedeck's ordering rules:

```ts
await document.loadAssets();

for (const item of document.getRenderPlan()) {
  for (const group of item.renderData) {
    for (const destination of group.dests) {
      if ("color" in group) {
        context.fillStyle = group.color;
        context.fillRect(...destination);
      } else {
        context.drawImage(group.image, ...group.source, ...destination);
      }
    }
  }

  if (item.phase === "layer" && item.renderData.length === 0) {
    // Render semantic entities without SDK render data, such as Paths.
    renderGameEntity(item.entity);
  }

  if (item.phase === "marker") {
    renderMarker(item.entity);
  }
}
```

The exported `layers` and `children` arrays are ordered front-to-back, so the
SDK reverses them into back-to-front draw order. This applies to both document
children and children nested inside Rooms. Within each layer, direct document
children render first, followed by each Room's children.
Hidden layers are omitted. Missing or invalid layer IDs resolve to the layer
named `Default Layer`, or to the first layer when no named default exists.

Room frames and Room stamps render after all document layers. Markers render
after Rooms. Guides, selection UI, and collaboration cursors are editor-owned
overlays and are not currently included in document snapshots.

Rectangle stamps render after the Rectangle's base tile. Stamp positions are
relative to their owning Rectangle or Room and are converted to document-space
destinations by the SDK.

The SDK exposes `Rectangle.background` only for rectangles without an assigned
tile. Clients that draw tileless rectangle backgrounds can read that property
from the render-plan entity.

### Rendering tile animations

Layer render-plan items include every animation frame already laid out for the
entity. Each frame has the same grouped `RenderData[]` shape as `renderData`, so
renderers only need to select a frame by time:

```ts
import { getFrameIndexAt } from "spritedeck";

const plan = document.getRenderPlan();

function draw(timeMs: number) {
  context.clearRect(0, 0, canvas.width, canvas.height);

  for (const item of plan) {
    const frameIndex =
      item.phase === "layer" ? getFrameIndexAt(item.frames, timeMs) : -1;
    const renderData =
      item.phase === "layer" && frameIndex >= 0
        ? item.frames[frameIndex].renderData
        : item.renderData;

    for (const group of renderData) {
      for (const destination of group.dests) {
        if ("color" in group) {
          context.fillStyle = group.color;
          context.fillRect(...destination);
        } else {
          context.drawImage(group.image, ...group.source, ...destination);
        }
      }
    }
  }

  requestAnimationFrame(draw);
}

requestAnimationFrame(draw);
```

Animations currently loop. A missing or invalid frame duration defaults to the
exported `DEFAULT_TILE_FRAME_DURATION` value of 200 milliseconds. Static tiles
have one render frame. `renderData` is the same array as
`frames[0].renderData`, preserving the original static rendering API.

`Rectangle#getRenderFrames()` and `ObjectPlacement#getRenderFrames()` expose
the same data directly. For engine-native sprite animation, `Tile#animation`
provides normalized frame layers, durations, total duration, and playback mode.
One tile represents one animation; use separate tiles and Object Type variants
for states such as idle and run.

`fetchDocumentPreview` and `DocumentPreview` remain available as deprecated
aliases for compatibility.

### Iframe live preview

When a game is loaded inside an iframe with
`?sd_sdk_livepreview=true`, `fetchDocument` automatically waits for its
document to be posted by the parent page instead of calling the Spritedeck API.
The game does not need API credentials or special message-handling code:

```ts
import { createClient } from "spritedeck";

const document = await createClient().fetchDocument();
```

The client registers its message listener and then posts this readiness message
to the parent:

```ts
{
  type: "Spritedeck_PreviewReady";
}
```

The parent can respond with the exported document object directly:

```ts
gameIframe.contentWindow?.postMessage(documentExport, gameOrigin);
```

It can also use a typed envelope:

```ts
gameIframe.contentWindow?.postMessage(
  {
    type: "Spritedeck_PreviewContent",
    data: documentExport,
  },
  gameOrigin,
);
```

Messages must come from the parent window and a trusted origin. By default, the
client trusts `http://localhost:3000`, `https://spritedeck.com`, and the
Spritedeck desktop app at `spritedeck://app`. Configure a custom preview host
when necessary:

```ts
const client = createClient({
  livePreviewOrigins: ["https://preview.example.com"],
});
```

Without the URL flag, `fetchDocument` uses the API as usual and requires
`projectId`, `publicToken`, and `documentId`.

### Starting in the selected preview Room

In iframe Preview mode, the editor includes the Room that was selected when
Preview opened or was reloaded. Use the hydrated Room directly when choosing
where to start the game:

```ts
const document = await createClient().fetchDocument();

const startingRoom =
  document.getPreviewSelectedRoom() ?? getNormalStartingRoom(document);

startGame(startingRoom);
```

`getPreviewContext()` returns `{ selectedRoomId: string | null }` in Preview
mode. A `null` ID means no exported Room was selected. Outside Preview mode,
`getPreviewContext()` returns `null`. `getPreviewSelectedRoom()` returns the
matching top-level `Room`, or `null` in either fallback case.

## Exported documents

Use `buildDocument` with an exported document snapshot for a deterministic,
local-only production build. Pass the exported document object directly:

```json
{
  "name": "Forest",
  "tileSets": {
    "terrain": "https://images.spritedeck.com/terrain.png"
  }
}
```

Map each tile-set ID to an imported local asset. `buildDocument` never falls
back to the exported remote source when a mapping is missing.

```ts
import { buildDocument } from "spritedeck";
import documentJson from "./static/forest.spritedeck.json";
import terrainImage from "./static/terrain.png";

const document = buildDocument({
  documentJson,
  assets: {
    terrain: terrainImage,
  },
});

await document.loadAssets();
```

For dynamic naming or asset registries, pass a resolver instead of a map:

```ts
const document = buildDocument({
  documentJson,
  resolveAsset: ({ id, type, originalSource }) => {
    const source = localAssets[id];
    if (!source) throw new Error(`Missing local ${type} asset: ${id}`);
    return source;
  },
});
```

The resolver receives the stable tile-set ID and the original Spritedeck image
source as metadata. It must return a browser-compatible image source string.
Pass either `assets` or `resolveAsset`, not both.

Invalid exports throw `SpritedeckExportError`. Missing or invalid local asset
mappings throw `SpritedeckAssetResolutionError` and expose the relevant
`assetId`.

If your runtime does not expose `globalThis.fetch`, pass a compatible `fetch`
implementation to `createClient`.

```ts
import { createClient, SpritedeckRequestError } from "spritedeck";

const client = createClient({
  projectId: "colorful-coffee-x9rh5e",
  publicToken: "pubtoken_...",
  fetch: customFetch,
});

try {
  await client.fetchDocumentPreview({ documentId: "doc_ewj4vuye4sbegwb" });
} catch (error) {
  if (error instanceof SpritedeckRequestError) {
    console.error(error.status, error.statusText);
  }
}
```

## Types

The package exports the hydrated model classes, their raw API data interfaces,
and client helper types from the root module.

### Client

```ts
type FetchLike = typeof fetch;

interface CreateClientOptions {
  projectId?: string;
  publicToken?: string;
  apiBaseUrl?: string;
  fetch?: FetchLike;
  livePreviewOrigins?: readonly string[];
}

interface FetchDocumentOptions {
  documentId?: string;
}

interface SpritedeckClient {
  fetchDocument(options?: FetchDocumentOptions): Promise<SpritedeckDocument>;

  /** @deprecated Use fetchDocument. */
  fetchDocumentPreview<TResponse = SpritedeckDocument>(
    options?: FetchDocumentOptions,
  ): Promise<TResponse>;
}
```

`SpritedeckRequestError` is thrown for non-2xx responses and includes
`status` and `statusText`.

### Spritedeck Document

```ts
interface GameVariableData {
  readonly type: string;
  readonly defaultValue: unknown;
}

interface SpritedeckDocumentData {
  id?: string;
  name: string;
  gameVariables?: Record<string, GameVariableData>;
  tileSets?: Record<string, string>;
  tiles?: Record<string, TileData>;
  objectTypes?: Record<string, ObjectTypeData>;
  componentDefinitions?: Record<string, ComponentDefinitionData>;
  layerOrder?: "top-to-bottom";
  layers?: DocumentLayerData[];
  markers?: unknown[];
  children?: DocumentChildData[];
  userData?: Record<string, unknown>;
}

class SpritedeckDocument {
  readonly id?: string;
  readonly name: string;
  readonly gameVariables: Readonly<Record<string, GameVariableData>>;
  readonly tileSets: Record<string, TileSet>;
  readonly tiles: Record<string, Tile>;
  readonly objectTypes: Record<string, ObjectType>;
  readonly componentDefinitions: Record<string, ComponentDefinition>;
  readonly layerOrder: "top-to-bottom";
  readonly layers: DocumentLayer[];
  readonly markers: unknown[];
  readonly children: DocumentChild[];
  readonly userData: Record<string, unknown>;

  loadAssets(): Promise<void>;
  getRenderPlan(): RenderPlanItem[];
}
```

`document.gameVariables` exposes the document's Game Variable definitions by
name. For example, `document.gameVariables.hp?.defaultValue` returns `10` for
an `hp` definition of `{ type: "number", defaultValue: 10 }`. The SDK preserves
the exported values as-is. Documents without definitions expose an empty object.

`userData` is preserved without interpretation by the SDK and is the safe
extension point for game-specific document metadata.

`DocumentChild` is a union of `Room | Rectangle | ObjectPlacement | Path`.
The matching raw API union is `DocumentChildData`.

### Child Models

```ts
interface RoomData {
  id: string;
  type: "Room";
  name?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  customProperties?: Record<string, unknown>;
  children?: DocumentChildData[];
}

class Room {
  readonly id: string;
  readonly type: "Room";
  readonly name?: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly customProperties: Record<string, unknown>;
  readonly children: DocumentChild[];
}

interface RectangleData {
  id: string;
  type: "Rectangle";
  x: number;
  y: number;
  w: number;
  h: number;
  tile?: string | null;
  background?: string;
  customProperties?: Record<string, unknown>;
}

class Rectangle {
  readonly id: string;
  readonly type: "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly tile?: Tile;
  readonly background?: string;
  readonly customProperties: Record<string, unknown>;

  getRenderData(): RenderImageData[];
  getRenderFrames(): RenderFrame<RenderImageData>[];
}

interface ObjectPlacementData {
  id: string;
  type: "Object";
  objectType: string;
  variant?: string | null;
  x: number;
  y: number;
  w?: number;
  h?: number;
  events?: SpritedeckEvent[];
  customProperties?: Record<string, unknown>;
}

class ObjectPlacement {
  readonly id: string;
  readonly type: "Object";
  readonly objectTypeId: string;
  readonly variantId: string | null;
  readonly objectType?: ObjectType;
  readonly variant?: ObjectTypeVariant;
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
  readonly events: SpritedeckEvent[];
  readonly customProperties: Record<string, unknown>;

  getRenderData(): RenderData[];
  getRenderFrames(): RenderFrame[];
}

interface PathData {
  id: string;
  type: "Path";
}

class Path {
  readonly id: string;
  readonly type: "Path";
}
```

### Object Types

Object Type and variant IDs are the export keys from Spritedeck. Variants hold
hydrated `Tile` references, and Object placements hold hydrated references back
to their Object Type and selected variant. `ObjectPlacement#getRenderData()`
uses the placement size (or the Object Type's default size), the variant's tile,
and its tile origin to produce the same render instructions as Rectangles.

```ts
interface ObjectTypeData {
  name: string;
  description?: string;
  width: number;
  height: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
  emptyTileBackgroundColor?: string;
  customProperties?: Record<string, { name: string }>;
  variants?: Record<string, ObjectTypeVariantData>;
  components?: Record<string, ObjectTypeComponentData[]>;
}

interface ObjectTypeVariantData {
  name: string;
  tile?: string | null;
  tileOriginX?: number;
  tileOriginY?: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
}

class ObjectType {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly canResizeX: boolean;
  readonly canResizeY: boolean;
  readonly emptyTileBackgroundColor: string;
  readonly customProperties: Record<string, { name: string }>;
  readonly variants: Record<string, ObjectTypeVariant>;
  readonly components: Record<string, ObjectTypeComponent[]>;
}

class ObjectTypeVariant {
  readonly id: string;
  readonly name: string;
  readonly tileId: string | null;
  readonly tile?: Tile;
  readonly tileOriginX: number;
  readonly tileOriginY: number;
  readonly canResizeX: boolean;
  readonly canResizeY: boolean;
}
```

When an object has no tile assigned, its render data contains a solid fill
using the Object Type's `emptyTileBackgroundColor` and the placement's bounds.
Objects with an assigned tile use tile rendering.

### Object Type Components

Component definitions describe the fields provided by a component. Object
Types contain the configured component values, grouped by definition ID. Each
hydrated component references its document-level definition.

```ts
interface ComponentDefinitionFieldData {
  name: string;
  type: string;
}

interface ComponentDefinitionData {
  name: string;
  fields: Record<string, ComponentDefinitionFieldData>;
}

class ComponentDefinition {
  readonly id: string;
  readonly name: string;
  readonly fields: Record<string, ComponentDefinitionFieldData>;
}

interface ObjectTypeComponentData {
  criterion: {
    type: string;
    [key: string]: unknown;
  };
  values: Record<string, unknown>[];
}

class ObjectTypeComponent {
  readonly definitionId: string;
  readonly definition?: ComponentDefinition;
  readonly criterion: ObjectTypeComponentData["criterion"];
  readonly values: Record<string, unknown>[];
}
```

For example:

```ts
const inputDefinition = document.componentDefinitions.input;
const input = document.objectTypes.hero.components.input[0];

console.log(input.definition === inputDefinition); // true
console.log(input.criterion); // { type: "always" }
console.log(input.values[0]); // { key: "right", held: "held", ... }
console.log(input.values[1]); // { key: "left", held: "held", ... }
```

Criterion properties, field type names, and component values are preserved as
exported so clients can support new component kinds without an SDK update.

### Tiles and Rendering

```ts
type PatternType =
  | "NineSlice"
  | "Stamp"
  | "VerticalThree"
  | "HorizontalThree"
  | "Adaptive";
type SourceRect = [x: number, y: number, width: number, height: number];
type RenderRect = [x: number, y: number, width: number, height: number];

interface TileData {
  tileSet: string;
  patternType?: PatternType;
  drawLayer?: number;
  tags?: string[];
  frames?: TileFrameData[];
}

interface TileAnimationFrame {
  duration: number;
  layers: TileFrameLayerData[];
}

interface TileAnimation {
  frames: TileAnimationFrame[];
  totalDuration: number;
  playback: "loop";
}

class Tile {
  readonly id: string;
  readonly tileSet?: TileSet;
  readonly patternType?: PatternType;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: TileFrameData[];
  readonly animation: TileAnimation;
}

class TileSet {
  readonly id: string;
  /** Resolved runtime image source. */
  readonly url: string;
  /** Original image source stored in the Spritedeck document. */
  readonly originalSource: string;
  image?: HTMLImageElement;

  loadImage(): Promise<HTMLImageElement>;
}

interface RenderImageData {
  image: HTMLImageElement;
  imageUrl: string;
  source: SourceRect;
  dests: RenderRect[];
}

interface RenderFillData {
  color: string;
  dests: RenderRect[];
}

type RenderData = RenderImageData | RenderFillData;

interface RenderFrame<T extends RenderData = RenderData> {
  renderData: T[];
  duration: number;
}

declare const DEFAULT_TILE_FRAME_DURATION = 200;

declare function getFrameIndexAt(
  frames: readonly { duration: number }[],
  timeMs: number,
): number;
```

`Adaptive` tiles automatically choose the source regions appropriate for the
Rectangle's size: `solo` for a single tile, `h3l`/`h3m`/`h3r` for a horizontal
strip, `v3t`/`v3m`/`v3b` for a vertical strip, and the standard nine-slice
regions for larger rectangles. When `solo` is the only populated region, it is
repeated across the entire Rectangle like a `Stamp`. This selection is already reflected in
`Rectangle#getRenderData()`, so renderers only need to draw the returned source
and destination rectangles.

The SDK also exports `TileSourceData`, `TileFrameLayerData`,
`TileAnimationFrameData`, `TileFrameData`, `SpritedeckEvent`,
`SpritedeckEventTrigger`, `SpritedeckEventAction`, `HydrationContext`, and
`createDocumentChild`.

## Development

```bash
npm ci
npm run check
```

`npm run check` runs typechecking, tests (once), and the build. GitHub Actions
runs these checks on pushes and pull requests using Node.js 24, and inspects
the package contents with `npm pack --dry-run`.

Releases are published manually with `npm run release` followed by
`npm publish`. Publishing automatically runs `npm run check` first.
