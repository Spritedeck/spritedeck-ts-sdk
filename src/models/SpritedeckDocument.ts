import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
} from "./DocumentChild";
import { Tile, type TileData } from "./Tile";
import { TileSet } from "./TileSet";
import { DocumentLayer, type DocumentLayerData } from "./DocumentLayer";
import { ObjectPlacement } from "./ObjectPlacement";
import { ObjectType, type ObjectTypeData } from "./ObjectType";
import { Rectangle, type RenderData, type RenderFrame } from "./Rectangle";
import { getConnectedRectangleRenderFrames } from "./RectangleAutotiling";
import { Room } from "./Room";
import {
  ComponentDefinition,
  type ComponentDefinitionData,
} from "./ComponentDefinition";

export type LayerOrder = "top-to-bottom";

export interface LayerRenderPlanItem {
  phase: "layer";
  layer: DocumentLayer;
  entity: Exclude<DocumentChild, Room>;
  parent: SpritedeckDocument | Room;
  renderData: RenderData[];
  frames: RenderFrame[];
}

export interface RoomRenderPlanItem {
  phase: "room";
  entity: Room;
  parent: SpritedeckDocument;
  renderData: RenderData[];
}

export interface MarkerRenderPlanItem {
  phase: "marker";
  entity: unknown;
  parent: SpritedeckDocument;
  renderData: [];
}

export type RenderPlanItem =
  | LayerRenderPlanItem
  | RoomRenderPlanItem
  | MarkerRenderPlanItem;

export interface GameVariableData {
  readonly type: string;
  readonly defaultValue: unknown;
}

export interface SpritedeckDocumentData {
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

export interface PreviewContext {
  readonly selectedRoomId: string | null;
}

export interface PreviewGamePayload extends SpritedeckDocumentData {
  readonly preview?: PreviewContext & {
    readonly [key: string]: unknown;
  };
}

export interface SpritedeckDocumentOptions {
  tileSetSources?: Record<string, string>;
  previewContext?: PreviewContext | null;
}

export class SpritedeckDocument {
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
  readonly #previewContext: PreviewContext | null;

  constructor(
    data: SpritedeckDocumentData,
    options: SpritedeckDocumentOptions = {},
  ) {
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

  getPreviewContext(): PreviewContext | null {
    return this.#previewContext;
  }

  getPreviewSelectedRoom(): Room | null {
    const selectedRoomId = this.#previewContext?.selectedRoomId;
    if (selectedRoomId === undefined || selectedRoomId === null) {
      return null;
    }

    return (
      this.children.find(
        (child): child is Room =>
          child instanceof Room && child.id === selectedRoomId,
      ) ?? null
    );
  }

  async loadAssets(): Promise<void> {
    await Promise.all(
      Object.values(this.tileSets).map((tileSet) => tileSet.loadImage()),
    );
  }

  getRenderPlan(): RenderPlanItem[] {
    const plan: RenderPlanItem[] = [];
    const rooms = this.children.filter(
      (child): child is Room => child instanceof Room,
    );

    for (const layer of [...this.layers].reverse()) {
      if (!layer.isVisible) {
        continue;
      }

      this.appendLayerChildren(plan, this.children, this, layer);
      for (const room of rooms) {
        this.appendLayerChildren(plan, room.children, room, layer);
      }
    }

    for (const room of rooms) {
      plan.push({
        phase: "room",
        entity: room,
        parent: this,
        renderData: room.getRenderData(),
      });
    }

    for (const marker of this.markers) {
      plan.push({
        phase: "marker",
        entity: marker,
        parent: this,
        renderData: [],
      });
    }

    return plan;
  }

  private appendLayerChildren(
    plan: RenderPlanItem[],
    children: DocumentChild[],
    parent: SpritedeckDocument | Room,
    layer: DocumentLayer,
  ): void {
    const layerChildren = children.filter(
      (child): child is Exclude<DocumentChild, Room> =>
        !(child instanceof Room) && this.getLayer(child.layerId) === layer,
    );
    const connectedFrames = getConnectedRectangleRenderFrames(
      layerChildren.filter(
        (child): child is Rectangle => child instanceof Rectangle,
      ),
    );

    for (const child of layerChildren) {
      plan.push({
        phase: "layer",
        layer,
        entity: child,
        parent,
        ...getChildRenderPlanData(
          child,
          child instanceof Rectangle ? connectedFrames.get(child) : undefined,
        ),
      });
    }
  }

  private getLayer(layerId: string | undefined): DocumentLayer {
    return (
      this.layers.find((layer) => layer.id === layerId) ??
      this.layers.find((layer) => layer.name === "Default Layer") ??
      this.layers[0]!
    );
  }
}

function getChildRenderPlanData(
  child: Exclude<DocumentChild, Room>,
  overrideFrames?: RenderFrame[],
): {
  renderData: RenderData[];
  frames: RenderFrame[];
} {
  if (!(child instanceof Rectangle || child instanceof ObjectPlacement)) {
    return { renderData: [], frames: [] };
  }

  const frames = overrideFrames ?? child.getRenderFrames();
  return {
    frames,
    renderData: frames[0]?.renderData ?? [],
  };
}

/** @deprecated Use `SpritedeckDocumentData`. */
export type DocumentPreviewData = SpritedeckDocumentData;

/** @deprecated Use `SpritedeckDocument`. */
export { SpritedeckDocument as DocumentPreview };
