# Spritedeck SDK porting reference (v0.9.6)

This self-contained reference includes the porting guide, complete public TypeScript declarations, and full readable JavaScript implementation. Use the declarations to understand the data contracts and the implementation to reproduce behavior in the target language.

## Porting guide

The readable build is `dist/index.mjs`. It is a single, unminified ES module
with source-region comments that identify the original TypeScript module for
each block. `dist/index.mjs.map` embeds the complete TypeScript sources,
including types and comments. `dist/index.d.mts` is the public data/API schema.

Run `npm run build` to regenerate all three files.

### Suggested porting order

1. Port the plain data shapes from `dist/index.d.mts`.
2. Port hydration: `TileSet`, `Tile`, `ComponentDefinition`, `ObjectType`, and
   then `createDocumentChild` and `SpritedeckDocument`.
3. Port primitive rendering in `Rectangle` and `Stamp`.
4. Port connected adaptive tiling from `RectangleAutotiling`.
5. Port render-plan ordering from `SpritedeckDocument`.
6. Port validation and asset resolution from `buildDocument`.
7. Port the API client and browser live-preview transport last; neither is
   required for loading a local export.

### Core conventions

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

## Public TypeScript declarations

```typescript
//#region src/models/ComponentDefinition.d.ts
interface ComponentDefinitionFieldData {
  name: string;
  type: string;
}
interface ComponentDefinitionData {
  name: string;
  fields: Record<string, ComponentDefinitionFieldData>;
}
declare class ComponentDefinition {
  readonly id: string;
  readonly name: string;
  readonly fields: Record<string, ComponentDefinitionFieldData>;
  constructor(id: string, data: ComponentDefinitionData);
}
//#endregion
//#region src/models/TileSet.d.ts
declare class TileSet {
  readonly id: string;
  readonly url: string;
  readonly originalSource: string;
  image?: HTMLImageElement;
  constructor(id: string, url: string, originalSource?: string);
  loadImage(): Promise<HTMLImageElement>;
}
//#endregion
//#region src/models/Tile.d.ts
type PatternType =
  | "NineSlice"
  | "Stamp"
  | "VerticalThree"
  | "HorizontalThree"
  | "Adaptive";
type SourceRect = [x: number, y: number, width: number, height: number];
type AdaptiveTileSlot =
  | "solo"
  | "v3b"
  | "h3l"
  | "bl"
  | "v3t"
  | "v3m"
  | "tl"
  | "l"
  | "h3r"
  | "br"
  | "h3m"
  | "bm"
  | "tr"
  | "r"
  | "tm"
  | "m"
  | "tl_se"
  | "tr_sw"
  | "br_nw"
  | "bl_ne"
  | "tm_se"
  | "tm_sw"
  | "tm_se_sw"
  | "r_nw"
  | "r_sw"
  | "r_nw_sw"
  | "bm_nw"
  | "bm_ne"
  | "bm_nw_ne"
  | "l_ne"
  | "l_se"
  | "l_ne_se"
  | "m_nw"
  | "m_ne"
  | "m_se"
  | "m_sw"
  | "m_nw_ne"
  | "m_nw_se"
  | "m_nw_sw"
  | "m_ne_se"
  | "m_ne_sw"
  | "m_se_sw"
  | "m_nw_ne_se"
  | "m_nw_ne_sw"
  | "m_nw_se_sw"
  | "m_ne_se_sw"
  | "m_nw_ne_se_sw";
interface TileSourceData {
  x: number;
  y: number;
  w: number;
  h: number;
}
type AdaptiveTileSources = Partial<Record<AdaptiveTileSlot, SourceRect>>;
interface TileFrameLayerData extends AdaptiveTileSources {}
interface TileAnimationFrameData {
  delayAfter?: number;
  layers?: TileFrameLayerData[];
}
type TileFrameData = TileAnimationFrameData | TileSourceData;
declare const DEFAULT_TILE_FRAME_DURATION = 200;
interface TileAnimationFrame {
  duration: number;
  layers: TileFrameLayerData[];
}
interface TileAnimation {
  frames: TileAnimationFrame[];
  totalDuration: number;
  playback: "loop";
}
interface TileData {
  tileSet: string;
  patternType?: PatternType;
  drawLayer?: number;
  tags?: string[];
  frames?: TileFrameData[];
}
declare class Tile {
  readonly id: string;
  readonly tileSet?: TileSet;
  readonly patternType?: PatternType;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: TileFrameData[];
  readonly animation: TileAnimation;
  constructor(id: string, data: TileData, tileSets: Record<string, TileSet>);
}
//#endregion
//#region src/models/ObjectType.d.ts
interface ObjectTypeComponentCriterionData {
  type: string;
  [key: string]: unknown;
}
interface ObjectTypeComponentData {
  criterion: ObjectTypeComponentCriterionData;
  values: Record<string, unknown>[];
}
interface ObjectTypeCustomPropertyData {
  name: string;
}
interface ObjectTypeVariantData {
  name: string;
  tile?: string | null;
  tileOriginX?: number;
  tileOriginY?: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
}
interface ObjectTypeData {
  name: string;
  description?: string;
  width: number;
  height: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
  emptyTileBackgroundColor?: string;
  customProperties?: Record<string, ObjectTypeCustomPropertyData>;
  variants?: Record<string, ObjectTypeVariantData>;
  components?: Record<string, ObjectTypeComponentData[]>;
}
declare class ObjectTypeComponent {
  readonly definitionId: string;
  readonly definition?: ComponentDefinition;
  readonly criterion: ObjectTypeComponentCriterionData;
  readonly values: Record<string, unknown>[];
  constructor(
    definitionId: string,
    data: ObjectTypeComponentData,
    componentDefinitions: Record<string, ComponentDefinition>,
  );
}
declare class ObjectTypeVariant {
  readonly id: string;
  readonly name: string;
  readonly tileId: string | null;
  readonly tile?: Tile;
  readonly tileOriginX: number;
  readonly tileOriginY: number;
  readonly canResizeX: boolean;
  readonly canResizeY: boolean;
  constructor(
    id: string,
    data: ObjectTypeVariantData,
    tiles: Record<string, Tile>,
  );
}
declare class ObjectType {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly canResizeX: boolean;
  readonly canResizeY: boolean;
  readonly emptyTileBackgroundColor: string;
  readonly customProperties: Record<string, ObjectTypeCustomPropertyData>;
  readonly variants: Record<string, ObjectTypeVariant>;
  readonly components: Record<string, ObjectTypeComponent[]>;
  constructor(
    id: string,
    data: ObjectTypeData,
    tiles: Record<string, Tile>,
    componentDefinitions?: Record<string, ComponentDefinition>,
  );
}
//#endregion
//#region src/models/Stamp.d.ts
interface StampPositionData {
  x: number;
  y: number;
}
interface StampData {
  tileSet: string;
  source: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  w: number;
  h: number;
  positions?: StampPositionData[];
}
declare class Stamp {
  readonly tileSet?: TileSet;
  readonly source: RenderRect;
  readonly width: number;
  readonly height: number;
  readonly positions: readonly StampPositionData[];
  constructor(data: StampData, tileSets: Record<string, TileSet>);
  getRenderData(originX?: number, originY?: number): RenderImageData[];
}
//#endregion
//#region src/models/Rectangle.d.ts
type RenderRect = [x: number, y: number, width: number, height: number];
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
interface RectangleData {
  id: string;
  type: "Rectangle";
  x: number;
  y: number;
  w: number;
  h: number;
  tile?: string | null;
  layerId?: string;
  autoTileWithNeighbors?: boolean;
  background?: string;
  customProperties?: Record<string, unknown>;
  stamps?: StampData[];
}
declare class Rectangle {
  readonly id: string;
  readonly type = "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly tile?: Tile;
  readonly layerId?: string;
  readonly autoTileWithNeighbors: boolean;
  readonly background?: string;
  readonly customProperties: Record<string, unknown>;
  readonly stamps: Stamp[];
  constructor(data: RectangleData, context: HydrationContext);
  getRenderData(): RenderImageData[];
  getRenderFrames(): RenderFrame<RenderImageData>[];
  getStampRenderData(): RenderImageData[];
  private getRenderInstructions;
}
//#endregion
//#region src/models/ObjectPlacement.d.ts
interface SpritedeckEvent {
  requirements: SpritedeckEventTrigger[];
  disqualifiers: SpritedeckEventTrigger[];
  triggers: SpritedeckEventTrigger[];
}
interface SpritedeckEventTrigger {
  type: string;
  events: SpritedeckEventAction[];
  [key: string]: unknown;
}
interface SpritedeckEventAction {
  type: string;
  [key: string]: unknown;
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
  layerId?: string;
  events?: SpritedeckEvent[];
  customProperties?: Record<string, unknown>;
}
declare class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";
  readonly objectTypeId: string;
  readonly variantId: string | null;
  readonly objectType?: ObjectType;
  readonly variant?: ObjectTypeVariant;
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
  readonly layerId?: string;
  readonly events: SpritedeckEvent[];
  readonly customProperties: Record<string, unknown>;
  constructor(data: ObjectPlacementData, context?: HydrationContext);
  getRenderData(): RenderData[];
  getRenderFrames(): RenderFrame[];
  private createRenderRectangle;
}
//#endregion
//#region src/models/Path.d.ts
interface PathData {
  id: string;
  type: "Path";
  layerId?: string;
}
declare class Path {
  readonly id: string;
  readonly type = "Path";
  readonly layerId?: string;
  constructor(data: PathData);
}
//#endregion
//#region src/models/Room.d.ts
interface RoomData {
  id: string;
  type: "Room";
  name?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  customProperties?: Record<string, unknown>;
  stamps?: StampData[];
  children?: DocumentChildData[];
}
declare class Room {
  readonly id: string;
  readonly type = "Room";
  readonly name?: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly customProperties: Record<string, unknown>;
  readonly children: DocumentChild[];
  readonly stamps: Stamp[];
  constructor(data: RoomData, context: HydrationContext);
  getRenderData(): RenderImageData[];
}
//#endregion
//#region src/models/DocumentChild.d.ts
type DocumentChildData =
  | RoomData
  | RectangleData
  | ObjectPlacementData
  | PathData;
type DocumentChild = Room | Rectangle | ObjectPlacement | Path;
interface HydrationContext {
  tiles: Record<string, Tile>;
  tileSets?: Record<string, TileSet>;
  objectTypes?: Record<string, ObjectType>;
}
declare function createDocumentChild(
  data: DocumentChildData,
  context: HydrationContext,
): DocumentChild;
//#endregion
//#region src/models/DocumentLayer.d.ts
interface DocumentLayerData {
  id: string;
  name: string;
  color?: string;
  isVisible?: boolean;
}
declare class DocumentLayer {
  readonly id: string;
  readonly name: string;
  readonly color?: string;
  readonly isVisible: boolean;
  constructor(data: DocumentLayerData);
}
//#endregion
//#region src/models/SpritedeckDocument.d.ts
type LayerOrder = "top-to-bottom";
interface LayerRenderPlanItem {
  phase: "layer";
  layer: DocumentLayer;
  entity: Exclude<DocumentChild, Room>;
  parent: SpritedeckDocument | Room;
  renderData: RenderData[];
  frames: RenderFrame[];
}
interface RoomRenderPlanItem {
  phase: "room";
  entity: Room;
  parent: SpritedeckDocument;
  renderData: RenderData[];
}
interface MarkerRenderPlanItem {
  phase: "marker";
  entity: unknown;
  parent: SpritedeckDocument;
  renderData: [];
}
type RenderPlanItem =
  | LayerRenderPlanItem
  | RoomRenderPlanItem
  | MarkerRenderPlanItem;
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
  layerOrder?: LayerOrder;
  layers?: DocumentLayerData[];
  markers?: unknown[];
  children?: DocumentChildData[];
  userData?: Record<string, unknown>;
}
interface PreviewContext {
  readonly selectedRoomId: string | null;
}
interface PreviewGamePayload extends SpritedeckDocumentData {
  readonly preview?: PreviewContext & {
    readonly [key: string]: unknown;
  };
}
interface SpritedeckDocumentOptions {
  tileSetSources?: Record<string, string>;
  previewContext?: PreviewContext | null;
}
declare class SpritedeckDocument {
  #private;
  readonly id?: string;
  readonly name: string;
  readonly gameVariables: Readonly<Record<string, GameVariableData>>;
  readonly tileSets: Record<string, TileSet>;
  readonly tiles: Record<string, Tile>;
  readonly objectTypes: Record<string, ObjectType>;
  readonly componentDefinitions: Record<string, ComponentDefinition>;
  readonly layerOrder: LayerOrder;
  readonly layers: DocumentLayer[];
  readonly markers: unknown[];
  readonly children: DocumentChild[];
  readonly userData: Record<string, unknown>;
  constructor(
    data: SpritedeckDocumentData,
    options?: SpritedeckDocumentOptions,
  );
  getPreviewContext(): PreviewContext | null;
  getPreviewSelectedRoom(): Room | null;
  loadAssets(): Promise<void>;
  getRenderPlan(): RenderPlanItem[];
  private appendLayerChildren;
  private getLayer;
}
/** @deprecated Use `SpritedeckDocumentData`. */
type DocumentPreviewData = SpritedeckDocumentData;
//#endregion
//#region src/models/RectangleAutotiling.d.ts
/** Returns the Spritedeck 47-slot key for an eight-neighbor bit mask. */
declare function getAdaptiveTileSlot(mask: number): AdaptiveTileSlot;
declare function getAdaptiveTileBaseSlot(mask: number): AdaptiveTileSlot;
//#endregion
//#region src/buildDocument.d.ts
interface SpritedeckAsset {
  id: string;
  type: "tileSet";
  originalSource: string;
}
type SpritedeckAssetResolver = (asset: SpritedeckAsset) => string;
interface BuildDocumentOptions {
  documentJson: unknown;
  assets?: Record<string, string>;
  resolveAsset?: SpritedeckAssetResolver;
  previewContext?: PreviewContext | null;
}
declare class SpritedeckExportError extends Error {
  constructor(message: string);
}
declare class SpritedeckAssetResolutionError extends Error {
  readonly assetId: string;
  constructor(assetId: string, message?: string);
}
declare function buildDocument({
  documentJson,
  assets,
  resolveAsset,
  previewContext,
}: BuildDocumentOptions): SpritedeckDocument;
//#endregion
//#region src/animation.d.ts
declare function getFrameIndexAt(
  frames: readonly {
    duration: number;
  }[],
  timeMs: number,
): number;
//#endregion
//#region src/index.d.ts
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
/** @deprecated Use `FetchDocumentOptions`. */
type FetchDocumentPreviewOptions = FetchDocumentOptions;
interface SpritedeckClient {
  fetchDocument(options?: FetchDocumentOptions): Promise<SpritedeckDocument>;
  /** @deprecated Use `fetchDocument`. */
  fetchDocumentPreview<TResponse = SpritedeckDocument>(
    options?: FetchDocumentPreviewOptions,
  ): Promise<TResponse>;
}
declare class SpritedeckRequestError extends Error {
  readonly status: number;
  readonly statusText: string;
  constructor(response: Response);
}
declare function createClient(options?: CreateClientOptions): SpritedeckClient;
//#endregion
export {
  AdaptiveTileSlot,
  BuildDocumentOptions,
  ComponentDefinition,
  ComponentDefinitionData,
  ComponentDefinitionFieldData,
  CreateClientOptions,
  DEFAULT_TILE_FRAME_DURATION,
  DocumentChild,
  DocumentChildData,
  DocumentLayer,
  DocumentLayerData,
  SpritedeckDocument as DocumentPreview,
  SpritedeckDocument,
  DocumentPreviewData,
  FetchDocumentOptions,
  FetchDocumentPreviewOptions,
  FetchLike,
  GameVariableData,
  HydrationContext,
  LayerOrder,
  LayerRenderPlanItem,
  MarkerRenderPlanItem,
  ObjectPlacement,
  ObjectPlacementData,
  ObjectType,
  ObjectTypeComponent,
  ObjectTypeComponentCriterionData,
  ObjectTypeComponentData,
  ObjectTypeCustomPropertyData,
  ObjectTypeData,
  ObjectTypeVariant,
  ObjectTypeVariantData,
  Path,
  PathData,
  PatternType,
  PreviewContext,
  PreviewGamePayload,
  Rectangle,
  RectangleData,
  RenderData,
  RenderFillData,
  RenderFrame,
  RenderImageData,
  RenderPlanItem,
  RenderRect,
  Room,
  RoomData,
  RoomRenderPlanItem,
  SourceRect,
  SpritedeckAsset,
  SpritedeckAssetResolutionError,
  SpritedeckAssetResolver,
  SpritedeckClient,
  SpritedeckDocumentData,
  SpritedeckDocumentOptions,
  SpritedeckEvent,
  SpritedeckEventAction,
  SpritedeckEventTrigger,
  SpritedeckExportError,
  SpritedeckRequestError,
  Stamp,
  StampData,
  StampPositionData,
  Tile,
  TileAnimation,
  TileAnimationFrame,
  TileAnimationFrameData,
  TileData,
  TileFrameData,
  TileFrameLayerData,
  TileSet,
  TileSourceData,
  buildDocument,
  createClient,
  createDocumentChild,
  getAdaptiveTileBaseSlot,
  getAdaptiveTileSlot,
  getFrameIndexAt,
};
//# sourceMappingURL=index.d.mts.map
```

## Complete JavaScript implementation

```javascript
//#region src/models/ComponentDefinition.ts
var ComponentDefinition = class {
  id;
  name;
  fields;
  constructor(id, data) {
    this.id = id;
    this.name = data.name;
    this.fields = data.fields;
  }
};

//#endregion
//#region src/models/Tile.ts
const DEFAULT_TILE_FRAME_DURATION = 200;
var Tile = class {
  id;
  tileSet;
  patternType;
  drawLayer;
  tags;
  frames;
  animation;
  constructor(id, data, tileSets) {
    this.id = id;
    this.tileSet = tileSets[data.tileSet];
    this.patternType = data.patternType;
    this.drawLayer = data.drawLayer;
    this.tags = data.tags ?? [];
    this.frames = data.frames ?? [];
    const frames = normalizeAnimationFrames(this.frames, this.patternType);
    this.animation = {
      frames,
      totalDuration: frames.reduce((total, frame) => total + frame.duration, 0),
      playback: "loop",
    };
  }
};
function normalizeAnimationFrames(frames, patternType = "Stamp") {
  if (frames.length === 0) return [];
  if (frames.every(isTileSourceData))
    return [
      {
        duration: 200,
        layers: [legacySourcesToLayer(frames, patternType)],
      },
    ];
  return frames.map((frame) => {
    if (isTileSourceData(frame))
      return {
        duration: 200,
        layers: [{ solo: sourceDataToRect(frame) }],
      };
    return {
      duration: normalizeFrameDuration(frame.delayAfter),
      layers: frame.layers ?? [],
    };
  });
}
function legacySourcesToLayer(sources, patternType) {
  const rects = sources.map(sourceDataToRect);
  switch (patternType) {
    case "NineSlice":
      return mapSources(rects, [
        "tl",
        "tm",
        "tr",
        "l",
        "m",
        "r",
        "bl",
        "bm",
        "br",
      ]);
    case "VerticalThree":
      return mapSources(rects, ["tl", "l", "bl"]);
    case "HorizontalThree":
      return mapSources(rects, ["tl", "tm", "tr"]);
    case "Adaptive":
      return rects.length === 1
        ? { solo: rects[0] }
        : mapSources(rects, [
            "tl",
            "tm",
            "tr",
            "l",
            "m",
            "r",
            "bl",
            "bm",
            "br",
          ]);
    case "Stamp":
      return { solo: rects[0] };
  }
}
function mapSources(sources, keys) {
  const layer = {};
  keys.forEach((key, index) => {
    const source = sources[index];
    if (source) layer[key] = source;
  });
  return layer;
}
function sourceDataToRect({ x, y, w, h }) {
  return [x, y, w, h];
}
function isTileSourceData(frame) {
  return "x" in frame && "y" in frame && "w" in frame && "h" in frame;
}
function normalizeFrameDuration(duration) {
  if (duration === void 0 || !Number.isFinite(duration) || duration <= 0)
    return 200;
  return duration;
}

//#endregion
//#region src/models/Stamp.ts
var Stamp = class {
  tileSet;
  source;
  width;
  height;
  positions;
  constructor(data, tileSets) {
    this.tileSet = tileSets[data.tileSet];
    this.source = [data.source.x, data.source.y, data.source.w, data.source.h];
    this.width = data.w;
    this.height = data.h;
    this.positions = data.positions ?? [];
  }
  getRenderData(originX = 0, originY = 0) {
    const image = this.tileSet?.image;
    const [sourceX, sourceY, sourceWidth, sourceHeight] = this.source;
    if (!image || sourceWidth <= 0 || sourceHeight <= 0) return [];
    const groups = /* @__PURE__ */ new Map();
    for (const position of this.positions) {
      const endX = position.x + this.width;
      const endY = position.y + this.height;
      for (let y = position.y; y < endY; y += sourceHeight)
        for (let x = position.x; x < endX; x += sourceWidth) {
          const width = Math.min(sourceWidth, endX - x);
          const height = Math.min(sourceHeight, endY - y);
          const source = [sourceX, sourceY, width, height];
          const key = source.join(",");
          const destination = [originX + x, originY + y, width, height];
          const existing = groups.get(key);
          if (existing) existing.dests.push(destination);
          else
            groups.set(key, {
              image,
              imageUrl: this.tileSet.url,
              source,
              dests: [destination],
            });
        }
    }
    return [...groups.values()];
  }
};

//#endregion
//#region src/models/Rectangle.ts
var Rectangle = class {
  id;
  type = "Rectangle";
  x;
  y;
  width;
  height;
  tile;
  layerId;
  autoTileWithNeighbors;
  background;
  customProperties;
  stamps;
  constructor(data, context) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.tile = data.tile ? context.tiles[data.tile] : void 0;
    this.layerId = data.layerId;
    this.autoTileWithNeighbors = data.autoTileWithNeighbors ?? false;
    this.background = data.tile ? void 0 : data.background;
    this.customProperties = data.customProperties ?? {};
    this.stamps = (data.stamps ?? []).map(
      (stamp) => new Stamp(stamp, context.tileSets ?? {}),
    );
  }
  getRenderData() {
    return this.getRenderFrames()[0]?.renderData ?? [];
  }
  getRenderFrames() {
    const stampRenderData = this.getStampRenderData();
    const animationFrames = this.tile?.animation.frames ?? [];
    if (animationFrames.length === 0)
      return stampRenderData.length > 0
        ? [
            {
              renderData: stampRenderData,
              duration: 200,
            },
          ]
        : [];
    return animationFrames.map((frame) => ({
      duration: frame.duration,
      renderData: [
        ...frame.layers.flatMap((layer) =>
          groupRenderData(this.getRenderInstructions(layer)),
        ),
        ...stampRenderData,
      ],
    }));
  }
  getStampRenderData() {
    return this.stamps.flatMap((stamp) => stamp.getRenderData(this.x, this.y));
  }
  getRenderInstructions(layer) {
    if (!this.tile?.tileSet?.image) return [];
    const patternType = this.tile.patternType ?? "Stamp";
    const image = this.tile.tileSet.image;
    const imageUrl = this.tile.tileSet.url;
    switch (patternType) {
      case "NineSlice":
        return getNineSliceInstructions(this, layer, image, imageUrl);
      case "VerticalThree":
        return getVerticalThreeInstructions(this, layer, image, imageUrl);
      case "HorizontalThree":
        return getHorizontalThreeInstructions(this, layer, image, imageUrl);
      case "Stamp":
        return getStampInstructions(this, layer, image, imageUrl);
      case "Adaptive":
        return getAdaptiveInstructions(this, layer, image, imageUrl);
    }
  }
};
function getAdaptiveInstructions(rectangle, layer, image, imageUrl) {
  const solo = getLayerSource(layer, "solo");
  const horizontalLeft = getLayerSource(layer, "h3l");
  const verticalTop = getLayerSource(layer, "v3t");
  if (solo && hasOnlySoloSource(layer))
    return tileFrameIntoArea(solo, rectToDest(rectangle), image, imageUrl);
  if (solo && rectangle.width <= solo.w && rectangle.height <= solo.h)
    return tileFrameIntoArea(solo, rectToDest(rectangle), image, imageUrl);
  if (horizontalLeft && rectangle.height <= horizontalLeft.h)
    return getThreePartHorizontalInstructions(
      rectangle,
      horizontalLeft,
      getLayerSource(layer, "h3m"),
      getLayerSource(layer, "h3r"),
      image,
      imageUrl,
    );
  if (verticalTop && rectangle.width <= verticalTop.w)
    return getThreePartVerticalInstructions(
      rectangle,
      verticalTop,
      getLayerSource(layer, "v3m"),
      getLayerSource(layer, "v3b"),
      image,
      imageUrl,
    );
  return getNineSliceInstructions(rectangle, layer, image, imageUrl);
}
function getNineSliceInstructions(rectangle, layer, image, imageUrl) {
  const topLeft = getLayerSource(layer, "tl");
  const topMiddle = getLayerSource(layer, "tm");
  const topRight = getLayerSource(layer, "tr");
  const middleLeft = getLayerSource(layer, "l");
  const center = getLayerSource(layer, "m");
  const middleRight = getLayerSource(layer, "r");
  const bottomLeft = getLayerSource(layer, "bl");
  const bottomMiddle = getLayerSource(layer, "bm");
  const bottomRight = getLayerSource(layer, "br");
  if (
    !topLeft ||
    !topMiddle ||
    !topRight ||
    !middleLeft ||
    !center ||
    !middleRight ||
    !bottomLeft ||
    !bottomMiddle ||
    !bottomRight
  )
    return [];
  const leftWidth = topLeft.w;
  const rightWidth = topRight.w;
  const topHeight = topLeft.h;
  const bottomHeight = bottomLeft.h;
  const middleWidth = Math.max(0, rectangle.width - leftWidth - rightWidth);
  const middleHeight = Math.max(0, rectangle.height - topHeight - bottomHeight);
  const rightX = rectangle.x + rectangle.width - rightWidth;
  const middleX = rectangle.x + leftWidth;
  const bottomY = rectangle.y + rectangle.height - bottomHeight;
  const middleY = rectangle.y + topHeight;
  return [
    ...tileFrameIntoArea(
      topLeft,
      [rectangle.x, rectangle.y, leftWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      topMiddle,
      [middleX, rectangle.y, middleWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      topRight,
      [rightX, rectangle.y, rightWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middleLeft,
      [rectangle.x, middleY, leftWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      center,
      [middleX, middleY, middleWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middleRight,
      [rightX, middleY, rightWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomLeft,
      [rectangle.x, bottomY, leftWidth, bottomHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomMiddle,
      [middleX, bottomY, middleWidth, bottomHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomRight,
      [rightX, bottomY, rightWidth, bottomHeight],
      image,
      imageUrl,
    ),
  ];
}
function getVerticalThreeInstructions(rectangle, layer, image, imageUrl) {
  return getThreePartVerticalInstructions(
    rectangle,
    getLayerSource(layer, "tl"),
    getLayerSource(layer, "l"),
    getLayerSource(layer, "bl"),
    image,
    imageUrl,
  );
}
function getThreePartVerticalInstructions(
  rectangle,
  top,
  middle,
  bottom,
  image,
  imageUrl,
) {
  if (!top || !middle || !bottom) return [];
  const middleHeight = Math.max(0, rectangle.height - top.h - bottom.h);
  const middleY = rectangle.y + top.h;
  const bottomY = rectangle.y + rectangle.height - bottom.h;
  return [
    ...tileFrameIntoArea(
      top,
      [rectangle.x, rectangle.y, rectangle.width, top.h],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [rectangle.x, middleY, rectangle.width, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottom,
      [rectangle.x, bottomY, rectangle.width, bottom.h],
      image,
      imageUrl,
    ),
  ];
}
function getHorizontalThreeInstructions(rectangle, layer, image, imageUrl) {
  return getThreePartHorizontalInstructions(
    rectangle,
    getLayerSource(layer, "tl"),
    getLayerSource(layer, "tm"),
    getLayerSource(layer, "tr"),
    image,
    imageUrl,
  );
}
function getThreePartHorizontalInstructions(
  rectangle,
  left,
  middle,
  right,
  image,
  imageUrl,
) {
  if (!left || !middle || !right) return [];
  const middleWidth = Math.max(0, rectangle.width - left.w - right.w);
  const middleX = rectangle.x + left.w;
  const rightX = rectangle.x + rectangle.width - right.w;
  return [
    ...tileFrameIntoArea(
      left,
      [rectangle.x, rectangle.y, left.w, rectangle.height],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [middleX, rectangle.y, middleWidth, rectangle.height],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      right,
      [rightX, rectangle.y, right.w, rectangle.height],
      image,
      imageUrl,
    ),
  ];
}
function getStampInstructions(rectangle, layer, image, imageUrl) {
  const frame =
    getLayerSource(layer, "m") ??
    getLayerSource(layer, "solo") ??
    getFirstLayerSource(layer);
  if (!frame) return [];
  return tileFrameIntoArea(frame, rectToDest(rectangle), image, imageUrl);
}
function tileFrameIntoArea(frame, area, image, imageUrl) {
  const renderData = [];
  const [areaX, areaY, areaWidth, areaHeight] = area;
  const endX = areaX + areaWidth;
  const endY = areaY + areaHeight;
  for (let y = areaY; y < endY; y += frame.h)
    for (let x = areaX; x < endX; x += frame.w) {
      const width = Math.min(frame.w, endX - x);
      const height = Math.min(frame.h, endY - y);
      if (width > 0 && height > 0)
        renderData.push({
          image,
          imageUrl,
          source: [frame.x, frame.y, width, height],
          dest: [x, y, width, height],
        });
    }
  return renderData;
}
function rectToDest(rectangle) {
  return [rectangle.x, rectangle.y, rectangle.width, rectangle.height];
}
function getLayerSource(layer, key) {
  const source = layer?.[key];
  if (!source) return;
  return sourceRectToData(source);
}
function hasOnlySoloSource(layer) {
  return Boolean(
    layer?.solo &&
    Object.entries(layer).every(
      ([key, source]) => key === "solo" || source == null,
    ),
  );
}
function getFirstLayerSource(layer) {
  const source = Object.values(layer)[0];
  if (!source) return;
  return sourceRectToData(source);
}
function sourceRectToData([x, y, w, h]) {
  return {
    x,
    y,
    w,
    h,
  };
}
function groupRenderData(renderData) {
  const groupedRenderData = [];
  const groupIndexes = /* @__PURE__ */ new Map();
  for (const item of renderData) {
    const key = `${item.imageUrl}:${item.source.join(",")}`;
    let imageGroupIndexes = groupIndexes.get(item.image);
    if (!imageGroupIndexes) {
      imageGroupIndexes = /* @__PURE__ */ new Map();
      groupIndexes.set(item.image, imageGroupIndexes);
    }
    const existingIndex = imageGroupIndexes.get(key);
    if (existingIndex === void 0) {
      imageGroupIndexes.set(key, groupedRenderData.length);
      groupedRenderData.push({
        image: item.image,
        imageUrl: item.imageUrl,
        source: item.source,
        dests: [item.dest],
      });
      continue;
    }
    groupedRenderData[existingIndex]?.dests.push(item.dest);
  }
  return groupedRenderData;
}

//#endregion
//#region src/models/ObjectPlacement.ts
var ObjectPlacement = class {
  id;
  type = "Object";
  objectTypeId;
  variantId;
  objectType;
  variant;
  x;
  y;
  width;
  height;
  layerId;
  events;
  customProperties;
  constructor(data, context) {
    this.id = data.id;
    this.objectTypeId = data.objectType;
    this.variantId = data.variant ?? null;
    this.objectType = context?.objectTypes?.[this.objectTypeId];
    this.variant = this.variantId
      ? this.objectType?.variants[this.variantId]
      : void 0;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.layerId = data.layerId;
    this.events = data.events ?? [];
    this.customProperties = data.customProperties ?? {};
  }
  getRenderData() {
    return this.getRenderFrames()[0]?.renderData ?? [];
  }
  getRenderFrames() {
    const tile = this.variant?.tile;
    if (tile) return this.createRenderRectangle(tile).getRenderFrames();
    const objectType = this.objectType;
    if (!objectType || this.variant?.tileId) return [];
    return [
      {
        duration: 200,
        renderData: [
          {
            color: objectType.emptyTileBackgroundColor,
            dests: [
              [
                this.x,
                this.y,
                this.width ?? objectType.width,
                this.height ?? objectType.height,
              ],
            ],
          },
        ],
      },
    ];
  }
  createRenderRectangle(tile) {
    return new Rectangle(
      {
        id: this.id,
        type: "Rectangle",
        x: this.x - (this.variant?.tileOriginX ?? 0),
        y: this.y - (this.variant?.tileOriginY ?? 0),
        w: this.width ?? this.objectType?.width ?? 0,
        h: this.height ?? this.objectType?.height ?? 0,
        tile: tile.id,
        layerId: this.layerId,
      },
      { tiles: { [tile.id]: tile } },
    );
  }
};

//#endregion
//#region src/models/Path.ts
var Path = class {
  id;
  type = "Path";
  layerId;
  constructor(data) {
    this.id = data.id;
    this.layerId = data.layerId;
  }
};

//#endregion
//#region src/models/Room.ts
var Room = class {
  id;
  type = "Room";
  name;
  x;
  y;
  width;
  height;
  customProperties;
  children;
  stamps;
  constructor(data, context) {
    this.id = data.id;
    this.name = data.name;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.customProperties = data.customProperties ?? {};
    this.stamps = (data.stamps ?? []).map(
      (stamp) => new Stamp(stamp, context.tileSets ?? {}),
    );
    this.children = [...(data.children ?? [])]
      .reverse()
      .map((child) => createDocumentChild(child, context));
  }
  getRenderData() {
    return this.stamps.flatMap((stamp) =>
      stamp.getRenderData(this.x ?? 0, this.y ?? 0),
    );
  }
};

//#endregion
//#region src/models/DocumentChild.ts
function createDocumentChild(data, context) {
  switch (data.type) {
    case "Room":
      return new Room(data, context);
    case "Rectangle":
      return new Rectangle(data, context);
    case "Object":
      return new ObjectPlacement(data, context);
    case "Path":
      return new Path(data);
  }
}

//#endregion
//#region src/models/DocumentLayer.ts
var DocumentLayer = class {
  id;
  name;
  color;
  isVisible;
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.color = data.color;
    this.isVisible = data.isVisible ?? true;
  }
};

//#endregion
//#region src/models/TileSet.ts
var TileSet = class {
  id;
  url;
  originalSource;
  image;
  constructor(id, url, originalSource = url) {
    this.id = id;
    this.url = url;
    this.originalSource = originalSource;
  }
  async loadImage() {
    if (this.image) return this.image;
    const ImageConstructor = globalThis.Image;
    if (!ImageConstructor)
      throw new Error(
        "No Image constructor found. `loadAssets` requires a browser-like runtime.",
      );
    const image = new ImageConstructor();
    this.image = image;
    await new Promise((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(
          /* @__PURE__ */ new Error(
            `Failed to load tile set image: ${this.url}`,
          ),
        );
      image.src = this.url;
      if (image.complete && image.naturalWidth > 0) resolve();
    });
    return image;
  }
};

//#endregion
//#region src/models/ObjectType.ts
var ObjectTypeComponent = class {
  definitionId;
  definition;
  criterion;
  values;
  constructor(definitionId, data, componentDefinitions) {
    this.definitionId = definitionId;
    this.definition = componentDefinitions[definitionId];
    this.criterion = data.criterion;
    this.values = data.values;
  }
};
var ObjectTypeVariant = class {
  id;
  name;
  tileId;
  tile;
  tileOriginX;
  tileOriginY;
  canResizeX;
  canResizeY;
  constructor(id, data, tiles) {
    this.id = id;
    this.name = data.name;
    this.tileId = data.tile ?? null;
    this.tile = this.tileId ? tiles[this.tileId] : void 0;
    this.tileOriginX = data.tileOriginX ?? 0;
    this.tileOriginY = data.tileOriginY ?? 0;
    this.canResizeX = data.canResizeX ?? false;
    this.canResizeY = data.canResizeY ?? false;
  }
};
var ObjectType = class {
  id;
  name;
  description;
  width;
  height;
  canResizeX;
  canResizeY;
  emptyTileBackgroundColor;
  customProperties;
  variants;
  components;
  constructor(id, data, tiles, componentDefinitions = {}) {
    this.id = id;
    this.name = data.name;
    this.description = data.description ?? "";
    this.width = data.width;
    this.height = data.height;
    this.canResizeX = data.canResizeX ?? false;
    this.canResizeY = data.canResizeY ?? false;
    this.emptyTileBackgroundColor =
      data.emptyTileBackgroundColor ?? "rgba(255, 0, 0, 1)";
    this.customProperties = data.customProperties ?? {};
    this.variants = Object.fromEntries(
      Object.entries(data.variants ?? {}).map(([variantId, variant]) => [
        variantId,
        new ObjectTypeVariant(variantId, variant, tiles),
      ]),
    );
    this.components = Object.fromEntries(
      Object.entries(data.components ?? {}).map(
        ([definitionId, components]) => [
          definitionId,
          components.map(
            (component) =>
              new ObjectTypeComponent(
                definitionId,
                component,
                componentDefinitions,
              ),
          ),
        ],
      ),
    );
  }
};

//#endregion
//#region src/models/RectangleAutotiling.ts
const CARDINAL_SLOT_BY_MASK = {
  0: "solo",
  1: "v3b",
  4: "h3l",
  5: "bl",
  16: "v3t",
  17: "v3m",
  20: "tl",
  21: "l",
  64: "h3r",
  65: "br",
  68: "h3m",
  69: "bm",
  80: "tr",
  81: "r",
  84: "tm",
  85: "m",
};
const N = 1;
const NE = 2;
const E = 4;
const SE = 8;
const S = 16;
const SW = 32;
const W = 64;
const NW = 128;
/** Returns the Spritedeck 47-slot key for an eight-neighbor bit mask. */
function getAdaptiveTileSlot(mask) {
  const normalizedMask = mask & 255;
  const base = getAdaptiveTileBaseSlot(normalizedMask);
  const suffixes = [];
  if (!(normalizedMask & NW) && normalizedMask & N && normalizedMask & W)
    suffixes.push("nw");
  if (!(normalizedMask & NE) && normalizedMask & N && normalizedMask & E)
    suffixes.push("ne");
  if (!(normalizedMask & SE) && normalizedMask & E && normalizedMask & S)
    suffixes.push("se");
  if (!(normalizedMask & SW) && normalizedMask & S && normalizedMask & W)
    suffixes.push("sw");
  return suffixes.length > 0 ? `${base}_${suffixes.join("_")}` : base;
}
function getAdaptiveTileBaseSlot(mask) {
  return CARDINAL_SLOT_BY_MASK[mask & 85];
}
/**
 * Builds connected autotile frames for eligible Rectangles in one parent and
 * one effective document layer. Rectangles omitted from the result stay on the
 * existing per-Rectangle renderer.
 */
function getConnectedRectangleRenderFrames(rectangles) {
  const result = /* @__PURE__ */ new Map();
  const candidateBuckets = [];
  for (const rectangle of rectangles) {
    const candidate = createCandidate(rectangle);
    if (!candidate) continue;
    const bucket = candidateBuckets.find(
      ([other]) =>
        other?.tile === candidate.tile &&
        other.cellWidth === candidate.cellWidth &&
        other.cellHeight === candidate.cellHeight &&
        other.offsetX === candidate.offsetX &&
        other.offsetY === candidate.offsetY,
    );
    if (bucket) bucket.push(candidate);
    else candidateBuckets.push([candidate]);
  }
  for (const bucket of candidateBuckets)
    for (const group of connectedComponents(bucket)) {
      if (group.length < 2) continue;
      const frames = buildGroupFrames(group);
      for (const [rectangle, rectangleFrames] of frames)
        result.set(rectangle, rectangleFrames);
    }
  return result;
}
function createCandidate(rectangle) {
  const tile = rectangle.tile;
  const sizeSource = tile?.animation.frames[0]?.layers[0];
  const cellSource = sizeSource?.tl ?? sizeSource?.solo;
  if (
    !rectangle.autoTileWithNeighbors ||
    tile?.patternType !== "Adaptive" ||
    !tile.tileSet?.image ||
    !isValidSource(cellSource)
  )
    return;
  const cellWidth = cellSource[2];
  const cellHeight = cellSource[3];
  if (
    !Number.isInteger(cellWidth) ||
    !Number.isInteger(cellHeight) ||
    !Number.isFinite(rectangle.x) ||
    !Number.isFinite(rectangle.y) ||
    rectangle.width <= 0 ||
    rectangle.height <= 0 ||
    !Number.isInteger(rectangle.width / cellWidth) ||
    !Number.isInteger(rectangle.height / cellHeight)
  )
    return;
  return {
    rectangle,
    tile,
    cellWidth,
    cellHeight,
    offsetX: positiveModulo(rectangle.x, cellWidth),
    offsetY: positiveModulo(rectangle.y, cellHeight),
  };
}
function connectedComponents(candidates) {
  const remaining = new Set(candidates);
  const components = [];
  while (remaining.size > 0) {
    const first = remaining.values().next().value;
    remaining.delete(first);
    const component = [];
    const queue = [first];
    while (queue.length > 0) {
      const candidate = queue.shift();
      component.push(candidate);
      for (const other of remaining)
        if (touchesAlongEdgeOrOverlaps(candidate.rectangle, other.rectangle)) {
          remaining.delete(other);
          queue.push(other);
        }
    }
    components.push(
      component.sort(
        (left, right) => candidates.indexOf(left) - candidates.indexOf(right),
      ),
    );
  }
  return components;
}
function touchesAlongEdgeOrOverlaps(a, b) {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (overlapX > 0 && overlapY >= 0) || (overlapY > 0 && overlapX >= 0);
}
function buildGroupFrames(group) {
  const tile = group[0].tile;
  const cellWidth = group[0].cellWidth;
  const cellHeight = group[0].cellHeight;
  const originX = group[0].rectangle.x;
  const originY = group[0].rectangle.y;
  const rectangles = group.map(({ rectangle }) => rectangle);
  const cells = buildCells(rectangles, originX, originY, cellWidth, cellHeight);
  const fallbackFrames = new Map(
    rectangles.map((rectangle) => [rectangle, rectangle.getRenderFrames()]),
  );
  const framesByRectangle = new Map(
    rectangles.map((rectangle) => [rectangle, []]),
  );
  tile.animation.frames.forEach((frame, frameIndex) => {
    const resolvedLayers = frame.layers.map((layer) =>
      resolveLayerCells(layer, cells),
    );
    const hasMissingSlice = resolvedLayers.some((layer) => layer === void 0);
    for (const rectangle of rectangles) {
      const rectangleFrames = framesByRectangle.get(rectangle);
      if (hasMissingSlice) {
        const fallback = fallbackFrames.get(rectangle)?.[frameIndex];
        rectangleFrames.push(
          fallback ?? {
            duration: frame.duration,
            renderData: [],
          },
        );
        continue;
      }
      const renderData = resolvedLayers.flatMap((layer) =>
        groupResolvedCells(
          layer.filter(({ cell }) => cell.owner === rectangle),
          tile,
          originX,
          originY,
          cellWidth,
          cellHeight,
        ),
      );
      renderData.push(...rectangle.getStampRenderData());
      rectangleFrames.push({
        duration: frame.duration,
        renderData,
      });
    }
  });
  return framesByRectangle;
}
function buildCells(rectangles, originX, originY, cellWidth, cellHeight) {
  const cells = /* @__PURE__ */ new Map();
  for (const rectangle of rectangles) {
    const startColumn = Math.round((rectangle.x - originX) / cellWidth);
    const startRow = Math.round((rectangle.y - originY) / cellHeight);
    const columns = rectangle.width / cellWidth;
    const rows = rectangle.height / cellHeight;
    for (let row = startRow; row < startRow + rows; row += 1)
      for (
        let column = startColumn;
        column < startColumn + columns;
        column += 1
      )
        cells.set(cellKey(column, row), {
          column,
          row,
          owner: rectangle,
        });
  }
  return cells;
}
function resolveLayerCells(layer, cells) {
  const resolved = [];
  for (const cell of cells.values()) {
    const mask = getNeighborMask(cells, cell.column, cell.row);
    const exactSlot = getAdaptiveTileSlot(mask);
    const baseSlot = getAdaptiveTileBaseSlot(mask);
    const source = isValidSource(layer[exactSlot])
      ? layer[exactSlot]
      : isValidSource(layer[baseSlot])
        ? layer[baseSlot]
        : void 0;
    if (!source) return;
    resolved.push({
      cell,
      source,
    });
  }
  return resolved;
}
function getNeighborMask(cells, column, row) {
  let mask = 0;
  if (cells.has(cellKey(column, row - 1))) mask |= N;
  if (cells.has(cellKey(column + 1, row - 1))) mask |= NE;
  if (cells.has(cellKey(column + 1, row))) mask |= E;
  if (cells.has(cellKey(column + 1, row + 1))) mask |= SE;
  if (cells.has(cellKey(column, row + 1))) mask |= S;
  if (cells.has(cellKey(column - 1, row + 1))) mask |= SW;
  if (cells.has(cellKey(column - 1, row))) mask |= W;
  if (cells.has(cellKey(column - 1, row - 1))) mask |= NW;
  return mask;
}
function groupResolvedCells(
  cells,
  tile,
  originX,
  originY,
  cellWidth,
  cellHeight,
) {
  const image = tile.tileSet.image;
  const imageUrl = tile.tileSet.url;
  const groups = /* @__PURE__ */ new Map();
  for (const { cell, source } of cells) {
    const key = source.join(",");
    let renderData = groups.get(key);
    if (!renderData) {
      renderData = {
        image,
        imageUrl,
        source,
        dests: [],
      };
      groups.set(key, renderData);
    }
    renderData.dests.push([
      originX + cell.column * cellWidth,
      originY + cell.row * cellHeight,
      cellWidth,
      cellHeight,
    ]);
  }
  return [...groups.values()];
}
function isValidSource(source) {
  return Boolean(
    Array.isArray(source) &&
    source.length === 4 &&
    source.every(Number.isFinite) &&
    source[2] > 0 &&
    source[3] > 0,
  );
}
function positiveModulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}
function cellKey(column, row) {
  return `${column},${row}`;
}

//#endregion
//#region src/models/SpritedeckDocument.ts
var SpritedeckDocument = class {
  id;
  name;
  gameVariables;
  tileSets;
  tiles;
  objectTypes;
  componentDefinitions;
  layerOrder;
  layers;
  markers;
  children;
  userData;
  #previewContext;
  constructor(data, options = {}) {
    this.id = data.id;
    this.name = data.name;
    this.gameVariables = data.gameVariables ?? {};
    this.tileSets = Object.fromEntries(
      Object.entries(data.tileSets ?? {}).map(([id, originalSource]) => [
        id,
        new TileSet(
          id,
          options.tileSetSources?.[id] ?? originalSource,
          originalSource,
        ),
      ]),
    );
    this.tiles = Object.fromEntries(
      Object.entries(data.tiles ?? {}).map(([id, tile]) => [
        id,
        new Tile(id, tile, this.tileSets),
      ]),
    );
    this.componentDefinitions = Object.fromEntries(
      Object.entries(data.componentDefinitions ?? {}).map(
        ([id, definition]) => [id, new ComponentDefinition(id, definition)],
      ),
    );
    this.objectTypes = Object.fromEntries(
      Object.entries(data.objectTypes ?? {}).map(([id, objectType]) => [
        id,
        new ObjectType(id, objectType, this.tiles, this.componentDefinitions),
      ]),
    );
    this.layerOrder = data.layerOrder ?? "top-to-bottom";
    this.layers = (
      data.layers?.length
        ? data.layers
        : [
            {
              id: "__default__",
              name: "Default Layer",
              isVisible: true,
            },
          ]
    ).map((layer) => new DocumentLayer(layer));
    this.markers = data.markers ?? [];
    this.children = [...(data.children ?? [])].reverse().map((child) =>
      createDocumentChild(child, {
        tiles: this.tiles,
        tileSets: this.tileSets,
        objectTypes: this.objectTypes,
      }),
    );
    this.userData = data.userData ?? {};
    this.#previewContext = options.previewContext
      ? Object.freeze({ ...options.previewContext })
      : null;
  }
  getPreviewContext() {
    return this.#previewContext;
  }
  getPreviewSelectedRoom() {
    const selectedRoomId = this.#previewContext?.selectedRoomId;
    if (selectedRoomId === void 0 || selectedRoomId === null) return null;
    return (
      this.children.find(
        (child) => child instanceof Room && child.id === selectedRoomId,
      ) ?? null
    );
  }
  async loadAssets() {
    await Promise.all(
      Object.values(this.tileSets).map((tileSet) => tileSet.loadImage()),
    );
  }
  getRenderPlan() {
    const plan = [];
    const rooms = this.children.filter((child) => child instanceof Room);
    for (const layer of [...this.layers].reverse()) {
      if (!layer.isVisible) continue;
      this.appendLayerChildren(plan, this.children, this, layer);
      for (const room of rooms)
        this.appendLayerChildren(plan, room.children, room, layer);
    }
    for (const room of rooms)
      plan.push({
        phase: "room",
        entity: room,
        parent: this,
        renderData: room.getRenderData(),
      });
    for (const marker of this.markers)
      plan.push({
        phase: "marker",
        entity: marker,
        parent: this,
        renderData: [],
      });
    return plan;
  }
  appendLayerChildren(plan, children, parent, layer) {
    const layerChildren = children.filter(
      (child) =>
        !(child instanceof Room) && this.getLayer(child.layerId) === layer,
    );
    const connectedFrames = getConnectedRectangleRenderFrames(
      layerChildren.filter((child) => child instanceof Rectangle),
    );
    for (const child of layerChildren)
      plan.push({
        phase: "layer",
        layer,
        entity: child,
        parent,
        ...getChildRenderPlanData(
          child,
          child instanceof Rectangle ? connectedFrames.get(child) : void 0,
        ),
      });
  }
  getLayer(layerId) {
    return (
      this.layers.find((layer) => layer.id === layerId) ??
      this.layers.find((layer) => layer.name === "Default Layer") ??
      this.layers[0]
    );
  }
};
function getChildRenderPlanData(child, overrideFrames) {
  if (!(child instanceof Rectangle || child instanceof ObjectPlacement))
    return {
      renderData: [],
      frames: [],
    };
  const frames = overrideFrames ?? child.getRenderFrames();
  return {
    frames,
    renderData: frames[0]?.renderData ?? [],
  };
}

//#endregion
//#region src/buildDocument.ts
var SpritedeckExportError = class extends Error {
  constructor(message) {
    super(`Invalid Spritedeck export: ${message}`);
    this.name = "SpritedeckExportError";
  }
};
var SpritedeckAssetResolutionError = class extends Error {
  assetId;
  constructor(assetId, message) {
    super(message ?? `No local source was provided for tile set "${assetId}".`);
    this.name = "SpritedeckAssetResolutionError";
    this.assetId = assetId;
  }
};
function buildDocument({ documentJson, assets, resolveAsset, previewContext }) {
  if (assets && resolveAsset)
    throw new SpritedeckAssetResolutionError(
      "",
      "Pass either `assets` or `resolveAsset` to `buildDocument`, not both.",
    );
  const data = parseDocumentExport(documentJson);
  validateDocumentData(data);
  const resolver =
    resolveAsset ??
    ((asset) => {
      const source = assets?.[asset.id];
      if (!isNonEmptyString(source))
        throw new SpritedeckAssetResolutionError(asset.id);
      return source;
    });
  return new SpritedeckDocument(data, {
    tileSetSources: Object.fromEntries(
      Object.entries(data.tileSets ?? {}).map(([id, originalSource]) => {
        const source = resolver({
          id,
          type: "tileSet",
          originalSource,
        });
        if (!isNonEmptyString(source))
          throw new SpritedeckAssetResolutionError(
            id,
            `Asset resolver returned an invalid source for tile set "${id}".`,
          );
        return [id, source];
      }),
    ),
    previewContext,
  });
}
function parseDocumentExport(value) {
  if (!isRecord$1(value))
    throw new SpritedeckExportError("expected an object.");
  return value;
}
function validateDocumentData(data) {
  if (data.id !== void 0 && !isNonEmptyString(data.id))
    throw new SpritedeckExportError("`id` must be a non-empty string.");
  if (!isNonEmptyString(data.name))
    throw new SpritedeckExportError("`name` must be a non-empty string.");
  if (data.gameVariables !== void 0 && !isRecord$1(data.gameVariables))
    throw new SpritedeckExportError("`gameVariables` must be an object.");
  for (const [name, variable] of Object.entries(data.gameVariables ?? {}))
    if (
      !isRecord$1(variable) ||
      !isNonEmptyString(variable.type) ||
      !Object.hasOwn(variable, "defaultValue")
    )
      throw new SpritedeckExportError(
        `game variable "${name}" must have a type and default value.`,
      );
  if (data.tileSets !== void 0 && !isStringRecord(data.tileSets))
    throw new SpritedeckExportError(
      "`tileSets` must map asset IDs to source strings.",
    );
  if (data.tiles !== void 0 && !isRecord$1(data.tiles))
    throw new SpritedeckExportError("`tiles` must be an object.");
  if (data.objectTypes !== void 0 && !isRecord$1(data.objectTypes))
    throw new SpritedeckExportError("`objectTypes` must be an object.");
  if (
    data.componentDefinitions !== void 0 &&
    !isRecord$1(data.componentDefinitions)
  )
    throw new SpritedeckExportError(
      "`componentDefinitions` must be an object.",
    );
  if (data.layerOrder !== void 0 && data.layerOrder !== "top-to-bottom")
    throw new SpritedeckExportError('`layerOrder` must be "top-to-bottom".');
  if (data.layers !== void 0 && !Array.isArray(data.layers))
    throw new SpritedeckExportError("`layers` must be an array.");
  if (data.children !== void 0 && !Array.isArray(data.children))
    throw new SpritedeckExportError("`children` must be an array.");
  if (data.userData !== void 0 && !isRecord$1(data.userData))
    throw new SpritedeckExportError("`userData` must be an object.");
  for (const [tileId, tile] of Object.entries(data.tiles ?? {})) {
    if (!isRecord$1(tile) || !isNonEmptyString(tile.tileSet))
      throw new SpritedeckExportError(
        `tile "${tileId}" must reference a tile set.`,
      );
    if (!(tile.tileSet in (data.tileSets ?? {})))
      throw new SpritedeckExportError(
        `tile "${tileId}" references missing tile set "${tile.tileSet}".`,
      );
  }
  for (const [definitionId, definition] of Object.entries(
    data.componentDefinitions ?? {},
  )) {
    if (
      !isRecord$1(definition) ||
      !isNonEmptyString(definition.name) ||
      !isRecord$1(definition.fields)
    )
      throw new SpritedeckExportError(
        `component definition "${definitionId}" must have a name and fields object.`,
      );
    for (const [fieldId, field] of Object.entries(definition.fields))
      if (
        !isRecord$1(field) ||
        !isNonEmptyString(field.name) ||
        !isNonEmptyString(field.type)
      )
        throw new SpritedeckExportError(
          `field "${fieldId}" on component definition "${definitionId}" must have a name and type.`,
        );
  }
  for (const [objectTypeId, objectType] of Object.entries(
    data.objectTypes ?? {},
  )) {
    if (
      !isRecord$1(objectType) ||
      !isNonEmptyString(objectType.name) ||
      !isFiniteNumber(objectType.width) ||
      !isFiniteNumber(objectType.height)
    )
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" must have a name, width, and height.`,
      );
    if (objectType.variants !== void 0 && !isRecord$1(objectType.variants))
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" variants must be an object.`,
      );
    if (
      objectType.customProperties !== void 0 &&
      !isRecord$1(objectType.customProperties)
    )
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" custom properties must be an object.`,
      );
    if (objectType.components !== void 0 && !isRecord$1(objectType.components))
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" components must be an object.`,
      );
    for (const [variantId, variant] of Object.entries(
      objectType.variants ?? {},
    )) {
      if (!isRecord$1(variant) || typeof variant.name !== "string")
        throw new SpritedeckExportError(
          `variant "${variantId}" on object type "${objectTypeId}" must have a name.`,
        );
      if (
        variant.tile !== void 0 &&
        variant.tile !== null &&
        (!isNonEmptyString(variant.tile) ||
          !(variant.tile in (data.tiles ?? {})))
      )
        throw new SpritedeckExportError(
          `variant "${variantId}" on object type "${objectTypeId}" references missing tile ${JSON.stringify(variant.tile)}.`,
        );
    }
    for (const [definitionId, components] of Object.entries(
      objectType.components ?? {},
    )) {
      if (!(definitionId in (data.componentDefinitions ?? {})))
        throw new SpritedeckExportError(
          `object type "${objectTypeId}" references missing component definition "${definitionId}".`,
        );
      if (!Array.isArray(components))
        throw new SpritedeckExportError(
          `component "${definitionId}" on object type "${objectTypeId}" must be an array.`,
        );
      for (const component of components)
        if (
          !isRecord$1(component) ||
          !isRecord$1(component.criterion) ||
          !isNonEmptyString(component.criterion.type) ||
          !Array.isArray(component.values) ||
          !component.values.every((valueSet) => isRecord$1(valueSet))
        )
          throw new SpritedeckExportError(
            `component "${definitionId}" on object type "${objectTypeId}" must have a typed criterion and values array containing objects.`,
          );
    }
  }
  const layerIds = /* @__PURE__ */ new Set();
  for (const layer of data.layers ?? []) {
    if (
      !isRecord$1(layer) ||
      !isNonEmptyString(layer.id) ||
      !isNonEmptyString(layer.name)
    )
      throw new SpritedeckExportError(
        "every layer must have a non-empty ID and name.",
      );
    if (layerIds.has(layer.id))
      throw new SpritedeckExportError(`duplicate layer ID "${layer.id}".`);
    if (layer.isVisible !== void 0 && typeof layer.isVisible !== "boolean")
      throw new SpritedeckExportError(
        `layer "${layer.id}" visibility must be a boolean.`,
      );
    layerIds.add(layer.id);
  }
  validateChildren(
    data.children ?? [],
    data.tiles ?? {},
    data.tileSets ?? {},
    data.objectTypes,
  );
}
function validateChildren(children, tiles, tileSets, objectTypes) {
  for (const child of children) {
    if (!isRecord$1(child) || !isNonEmptyString(child.id))
      throw new SpritedeckExportError("every child must have an ID.");
    if (
      child.type !== "Room" &&
      child.type !== "Rectangle" &&
      child.type !== "Object" &&
      child.type !== "Path"
    )
      throw new SpritedeckExportError(
        `child "${child.id}" has unknown type ${JSON.stringify(child.type)}.`,
      );
    if (
      child.type === "Rectangle" &&
      child.tile !== void 0 &&
      child.tile !== null
    ) {
      if (!isNonEmptyString(child.tile) || !(child.tile in tiles))
        throw new SpritedeckExportError(
          `rectangle "${child.id}" references missing tile ${JSON.stringify(child.tile)}.`,
        );
    }
    if (
      child.type === "Rectangle" &&
      child.autoTileWithNeighbors !== void 0 &&
      typeof child.autoTileWithNeighbors !== "boolean"
    )
      throw new SpritedeckExportError(
        `rectangle "${child.id}" autoTileWithNeighbors must be a boolean.`,
      );
    if (child.type === "Object" && objectTypes !== void 0) {
      const objectType = objectTypes[child.objectType];
      if (!objectType)
        throw new SpritedeckExportError(
          `object "${child.id}" references missing object type "${child.objectType}".`,
        );
      if (
        child.variant !== void 0 &&
        child.variant !== null &&
        !(child.variant in (objectType.variants ?? {}))
      )
        throw new SpritedeckExportError(
          `object "${child.id}" references missing variant "${child.variant}" on object type "${child.objectType}".`,
        );
    }
    if (child.type === "Rectangle" || child.type === "Room") {
      if (child.stamps !== void 0 && !Array.isArray(child.stamps))
        throw new SpritedeckExportError(
          `${child.type.toLowerCase()} "${child.id}" stamps must be an array.`,
        );
      for (const stamp of child.stamps ?? [])
        if (
          !isRecord$1(stamp) ||
          !isNonEmptyString(stamp.tileSet) ||
          !(stamp.tileSet in tileSets)
        )
          throw new SpritedeckExportError(
            `${child.type.toLowerCase()} "${child.id}" stamp references a missing tile set.`,
          );
    }
    if (child.type === "Room") {
      if (child.children !== void 0 && !Array.isArray(child.children))
        throw new SpritedeckExportError(
          `room "${child.id}" children must be an array.`,
        );
      validateChildren(child.children ?? [], tiles, tileSets, objectTypes);
    }
  }
}
function isRecord$1(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isStringRecord(value) {
  return (
    isRecord$1(value) &&
    Object.values(value).every((item) => isNonEmptyString(item))
  );
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

//#endregion
//#region src/livePreview.ts
const LIVE_PREVIEW_QUERY_PARAM = "sd_sdk_livepreview";
const PREVIEW_READY_MESSAGE_TYPE = "Spritedeck_PreviewReady";
const PREVIEW_CONTENT_MESSAGE_TYPE = "Spritedeck_PreviewContent";
const DEFAULT_LIVE_PREVIEW_ORIGINS = [
  "http://localhost:3000",
  "https://spritedeck.com",
  "spritedeck://app",
];
function isLivePreviewFrame() {
  if (typeof window === "undefined" || window.parent === window) return false;
  return (
    new URLSearchParams(window.location.search).get(
      LIVE_PREVIEW_QUERY_PARAM,
    ) === "true"
  );
}
function receiveLivePreviewDocument({ allowedOrigins } = {}) {
  if (typeof window === "undefined" || window.parent === window)
    throw new Error(
      "Spritedeck iframe live preview requires a browser iframe environment.",
    );
  const previewWindow = window;
  const parentWindow = previewWindow.parent;
  const trustedOrigins = new Set(
    (allowedOrigins ?? DEFAULT_LIVE_PREVIEW_ORIGINS)
      .map(getOrigin)
      .filter((origin) => origin !== void 0),
  );
  return new Promise((resolve) => {
    const handleMessage = (event) => {
      if (event.source !== parentWindow || !trustedOrigins.has(event.origin))
        return;
      const payload = getDocumentPayload(event.data);
      if (payload === NO_DOCUMENT_PAYLOAD) return;
      previewWindow.removeEventListener("message", handleMessage);
      console.info(
        `[Spritedeck] Received live-preview document from ${event.origin}.`,
      );
      resolve(parseLivePreviewDocument(payload));
    };
    previewWindow.addEventListener("message", handleMessage);
    parentWindow.postMessage({ type: PREVIEW_READY_MESSAGE_TYPE }, "*");
  });
}
function parseLivePreviewDocument(payload) {
  if (!isRecord(payload))
    return {
      documentJson: payload,
      previewContext: { selectedRoomId: null },
    };
  const { preview, ...documentJson } = payload;
  return {
    documentJson,
    previewContext: {
      selectedRoomId:
        isRecord(preview) && typeof preview.selectedRoomId === "string"
          ? preview.selectedRoomId
          : null,
    },
  };
}
const NO_DOCUMENT_PAYLOAD = Symbol("No Spritedeck document payload");
function getDocumentPayload(data) {
  if (!isRecord(data)) return NO_DOCUMENT_PAYLOAD;
  if (data.type === PREVIEW_CONTENT_MESSAGE_TYPE) return data.data;
  if ("name" in data) return data;
  return NO_DOCUMENT_PAYLOAD;
}
function getOrigin(value) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "spritedeck:" && url.host === "app")
      return "spritedeck://app";
    return url.origin === "null" ? void 0 : url.origin;
  } catch {
    return;
  }
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

//#endregion
//#region src/animation.ts
function getFrameIndexAt(frames, timeMs) {
  if (frames.length === 0) return -1;
  if (frames.length === 1) return 0;
  const durations = frames.map(normalizeDuration);
  const totalDuration = durations.reduce(
    (total, duration) => total + duration,
    0,
  );
  const loopTime =
    (((Number.isFinite(timeMs) ? timeMs : 0) % totalDuration) + totalDuration) %
    totalDuration;
  let elapsed = 0;
  for (let index = 0; index < durations.length; index += 1) {
    elapsed += durations[index];
    if (loopTime < elapsed) return index;
  }
  return frames.length - 1;
}
function normalizeDuration({ duration }) {
  return Number.isFinite(duration) && duration > 0 ? duration : 200;
}

//#endregion
//#region src/index.ts
const DEFAULT_API_BASE_URL = "https://preview-api.spritedeck.com";
var SpritedeckRequestError = class extends Error {
  status;
  statusText;
  constructor(response) {
    super(
      `Spritedeck request failed: ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`,
    );
    this.name = "SpritedeckRequestError";
    this.status = response.status;
    this.statusText = response.statusText;
  }
};
function createClient(options = {}) {
  const apiBaseUrl = options.apiBaseUrl ?? DEFAULT_API_BASE_URL;
  const fetchDocument = async (fetchOptions = {}) => {
    if (isLivePreviewFrame()) {
      console.info(
        "[Spritedeck] Iframe live preview enabled; waiting for document data.",
      );
      const { documentJson, previewContext } = await receiveLivePreviewDocument(
        { allowedOrigins: options.livePreviewOrigins },
      );
      return buildDocument({
        documentJson,
        previewContext,
        resolveAsset: ({ originalSource }) => originalSource,
      });
    }
    const projectId = requireNonEmptyString(options.projectId, "projectId");
    const publicToken = requireNonEmptyString(
      options.publicToken,
      "publicToken",
    );
    const normalizedDocumentId = requireNonEmptyString(
      fetchOptions.documentId,
      "documentId",
    );
    const fetchImplementation = options.fetch ?? globalThis.fetch;
    if (!fetchImplementation)
      throw new Error(
        "No fetch implementation found. Pass `fetch` to createClient in this runtime.",
      );
    const response = await fetchImplementation(
      buildDocumentPreviewUrl({
        apiBaseUrl,
        projectId,
        documentId: normalizedDocumentId,
        publicToken,
      }),
    );
    if (!response.ok) throw new SpritedeckRequestError(response);
    return new SpritedeckDocument(await response.json());
  };
  return {
    fetchDocument,
    async fetchDocumentPreview(fetchOptions = {}) {
      return await fetchDocument(fetchOptions);
    },
  };
}
function buildDocumentPreviewUrl({
  apiBaseUrl,
  projectId,
  documentId,
  publicToken,
}) {
  const baseUrl = apiBaseUrl.endsWith("/") ? apiBaseUrl : `${apiBaseUrl}/`;
  const url = new URL(
    `document-preview/${encodeURIComponent(projectId)}/${encodeURIComponent(documentId)}`,
    baseUrl,
  );
  url.searchParams.set("publicToken", publicToken);
  return url.toString();
}
function requireNonEmptyString(value, name) {
  if (typeof value !== "string" || value.trim().length === 0)
    throw new Error(`\`${name}\` must be a non-empty string.`);
  return value;
}

//#endregion
export {
  ComponentDefinition,
  DEFAULT_TILE_FRAME_DURATION,
  DocumentLayer,
  SpritedeckDocument as DocumentPreview,
  SpritedeckDocument,
  ObjectPlacement,
  ObjectType,
  ObjectTypeComponent,
  ObjectTypeVariant,
  Path,
  Rectangle,
  Room,
  SpritedeckAssetResolutionError,
  SpritedeckExportError,
  SpritedeckRequestError,
  Stamp,
  Tile,
  TileSet,
  buildDocument,
  createClient,
  createDocumentChild,
  getAdaptiveTileBaseSlot,
  getAdaptiveTileSlot,
  getFrameIndexAt,
};
//# sourceMappingURL=index.mjs.map
```
