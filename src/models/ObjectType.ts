import type { Tile } from "./Tile";
import type { ComponentDefinition } from "./ComponentDefinition";

export interface ObjectTypeComponentCriterionData {
  type: string;
  [key: string]: unknown;
}

export interface ObjectTypeComponentData {
  criterion: ObjectTypeComponentCriterionData;
  values: Record<string, unknown>[];
}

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
  components?: Record<string, ObjectTypeComponentData[]>;
}

export class ObjectTypeComponent {
  readonly definitionId: string;
  readonly definition?: ComponentDefinition;
  readonly criterion: ObjectTypeComponentCriterionData;
  readonly values: Record<string, unknown>[];

  constructor(
    definitionId: string,
    data: ObjectTypeComponentData,
    componentDefinitions: Record<string, ComponentDefinition>,
  ) {
    this.definitionId = definitionId;
    this.definition = componentDefinitions[definitionId];
    this.criterion = data.criterion;
    this.values = data.values;
  }
}

export class ObjectTypeVariant {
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
  ) {
    this.id = id;
    this.name = data.name;
    this.tileId = data.tile ?? null;
    this.tile = this.tileId ? tiles[this.tileId] : undefined;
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
  readonly components: Record<string, ObjectTypeComponent[]>;

  constructor(
    id: string,
    data: ObjectTypeData,
    tiles: Record<string, Tile>,
    componentDefinitions: Record<string, ComponentDefinition> = {},
  ) {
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
}
