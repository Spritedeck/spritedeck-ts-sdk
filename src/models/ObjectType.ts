import type { Tile } from "./Tile";

export interface ObjectTypeCustomPropertyData {
  name: string;
}

export interface ObjectTypeVariantData {
  name: string;
  tile?: string | null;
  tileOriginX?: number;
  tileOriginY?: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
}

export interface ObjectTypeData {
  name: string;
  description?: string;
  width: number;
  height: number;
  canResizeX?: boolean;
  canResizeY?: boolean;
  emptyTileBackgroundColor?: string;
  customProperties?: Record<string, ObjectTypeCustomPropertyData>;
  variants?: Record<string, ObjectTypeVariantData>;
}

export class ObjectTypeVariant {
  readonly id: string;
  readonly name: string;
  readonly tile?: Tile;
  readonly tileOriginX: number;
  readonly tileOriginY: number;
  readonly canResizeX: boolean;
  readonly canResizeY: boolean;

  constructor(
    id: string,
    data: ObjectTypeVariantData,
    tiles: Record<string, Tile>,
  ) {
    this.id = id;
    this.name = data.name;
    this.tile = data.tile ? tiles[data.tile] : undefined;
    this.tileOriginX = data.tileOriginX ?? 0;
    this.tileOriginY = data.tileOriginY ?? 0;
    this.canResizeX = data.canResizeX ?? false;
    this.canResizeY = data.canResizeY ?? false;
  }
}

export class ObjectType {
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

  constructor(id: string, data: ObjectTypeData, tiles: Record<string, Tile>) {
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
  }
}
