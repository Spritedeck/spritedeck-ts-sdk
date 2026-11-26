import type { HydrationContext } from "./DocumentChild";
import type { ObjectType, ObjectTypeVariant } from "./ObjectType";
import { Rectangle, type RenderData, type RenderFrame } from "./Rectangle";
import { DEFAULT_TILE_FRAME_DURATION, type Tile } from "./Tile";

export interface SpritedeckEvent {
  requirements: SpritedeckEventTrigger[];
  disqualifiers: SpritedeckEventTrigger[];
  triggers: SpritedeckEventTrigger[];
}

export interface SpritedeckEventTrigger {
  type: string;
  events: SpritedeckEventAction[];
  [key: string]: unknown;
}

export interface SpritedeckEventAction {
  type: string;
  [key: string]: unknown;
}

export interface ObjectPlacementData {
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

export class ObjectPlacement {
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

  constructor(data: ObjectPlacementData, context?: HydrationContext) {
    this.id = data.id;
    this.objectTypeId = data.objectType;
    this.variantId = data.variant ?? null;
    this.objectType = context?.objectTypes?.[this.objectTypeId];
    this.variant = this.variantId
      ? this.objectType?.variants[this.variantId]
      : undefined;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.layerId = data.layerId;
    this.events = data.events ?? [];
    this.customProperties = data.customProperties ?? {};
  }

  getRenderData(): RenderData[] {
    return this.getRenderFrames()[0]?.renderData ?? [];
  }

  getRenderFrames(): RenderFrame[] {
    const tile = this.variant?.tile;
    if (tile) {
      return this.createRenderRectangle(tile).getRenderFrames();
    }

    const objectType = this.objectType;
    if (!objectType || this.variant?.tileId) {
      return [];
    }

    return [
      {
        duration: DEFAULT_TILE_FRAME_DURATION,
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

  private createRenderRectangle(tile: Tile): Rectangle {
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
}
