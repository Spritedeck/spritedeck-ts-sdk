import {
  SpritedeckDocument,
  type DocumentChildData,
  type PreviewContext,
  type SpritedeckDocumentData,
} from "./models";

export interface SpritedeckAsset {
  id: string;
  type: "tileSet";
  originalSource: string;
}

export type SpritedeckAssetResolver = (asset: SpritedeckAsset) => string;

export interface BuildDocumentOptions {
  documentJson: unknown;
  assets?: Record<string, string>;
  resolveAsset?: SpritedeckAssetResolver;
  previewContext?: PreviewContext | null;
}

export class SpritedeckExportError extends Error {
  constructor(message: string) {
    super(`Invalid Spritedeck export: ${message}`);
    this.name = "SpritedeckExportError";
  }
}

export class SpritedeckAssetResolutionError extends Error {
  readonly assetId: string;

  constructor(assetId: string, message?: string) {
    super(message ?? `No local source was provided for tile set "${assetId}".`);
    this.name = "SpritedeckAssetResolutionError";
    this.assetId = assetId;
  }
}

export function buildDocument({
  documentJson,
  assets,
  resolveAsset,
  previewContext,
}: BuildDocumentOptions): SpritedeckDocument {
  if (assets && resolveAsset) {
    throw new SpritedeckAssetResolutionError(
      "",
      "Pass either `assets` or `resolveAsset` to `buildDocument`, not both.",
    );
  }

  const data = parseDocumentExport(documentJson);
  validateDocumentData(data);

  const resolver: SpritedeckAssetResolver =
    resolveAsset ??
    ((asset) => {
      const source = assets?.[asset.id];
      if (!isNonEmptyString(source)) {
        throw new SpritedeckAssetResolutionError(asset.id);
      }
      return source;
    });

  const tileSetSources = Object.fromEntries(
    Object.entries(data.tileSets ?? {}).map(([id, originalSource]) => {
      const source = resolver({ id, type: "tileSet", originalSource });
      if (!isNonEmptyString(source)) {
        throw new SpritedeckAssetResolutionError(
          id,
          `Asset resolver returned an invalid source for tile set "${id}".`,
        );
      }
      return [id, source];
    }),
  );

  return new SpritedeckDocument(data, { tileSetSources, previewContext });
}

function parseDocumentExport(value: unknown): SpritedeckDocumentData {
  if (!isRecord(value)) {
    throw new SpritedeckExportError("expected an object.");
  }
  return value as unknown as SpritedeckDocumentData;
}

function validateDocumentData(data: SpritedeckDocumentData): void {
  if (data.id !== undefined && !isNonEmptyString(data.id)) {
    throw new SpritedeckExportError("`id` must be a non-empty string.");
  }
  if (!isNonEmptyString(data.name)) {
    throw new SpritedeckExportError("`name` must be a non-empty string.");
  }
  if (data.gameVariables !== undefined && !isRecord(data.gameVariables)) {
    throw new SpritedeckExportError("`gameVariables` must be an object.");
  }
  for (const [name, variable] of Object.entries(data.gameVariables ?? {})) {
    if (
      !isRecord(variable) ||
      !isNonEmptyString(variable.type) ||
      !Object.hasOwn(variable, "defaultValue")
    ) {
      throw new SpritedeckExportError(
        `game variable "${name}" must have a type and default value.`,
      );
    }
  }
  if (data.tileSets !== undefined && !isStringRecord(data.tileSets)) {
    throw new SpritedeckExportError(
      "`tileSets` must map asset IDs to source strings.",
    );
  }
  if (data.tiles !== undefined && !isRecord(data.tiles)) {
    throw new SpritedeckExportError("`tiles` must be an object.");
  }
  if (data.objectTypes !== undefined && !isRecord(data.objectTypes)) {
    throw new SpritedeckExportError("`objectTypes` must be an object.");
  }
  if (
    data.componentDefinitions !== undefined &&
    !isRecord(data.componentDefinitions)
  ) {
    throw new SpritedeckExportError(
      "`componentDefinitions` must be an object.",
    );
  }
  if (data.layerOrder !== undefined && data.layerOrder !== "top-to-bottom") {
    throw new SpritedeckExportError('`layerOrder` must be "top-to-bottom".');
  }
  if (data.layers !== undefined && !Array.isArray(data.layers)) {
    throw new SpritedeckExportError("`layers` must be an array.");
  }
  if (data.children !== undefined && !Array.isArray(data.children)) {
    throw new SpritedeckExportError("`children` must be an array.");
  }
  if (data.userData !== undefined && !isRecord(data.userData)) {
    throw new SpritedeckExportError("`userData` must be an object.");
  }

  for (const [tileId, tile] of Object.entries(data.tiles ?? {})) {
    if (!isRecord(tile) || !isNonEmptyString(tile.tileSet)) {
      throw new SpritedeckExportError(
        `tile "${tileId}" must reference a tile set.`,
      );
    }
    if (!(tile.tileSet in (data.tileSets ?? {}))) {
      throw new SpritedeckExportError(
        `tile "${tileId}" references missing tile set "${tile.tileSet}".`,
      );
    }
  }

  for (const [definitionId, definition] of Object.entries(
    data.componentDefinitions ?? {},
  )) {
    if (
      !isRecord(definition) ||
      !isNonEmptyString(definition.name) ||
      !isRecord(definition.fields)
    ) {
      throw new SpritedeckExportError(
        `component definition "${definitionId}" must have a name and fields object.`,
      );
    }

    for (const [fieldId, field] of Object.entries(definition.fields)) {
      if (
        !isRecord(field) ||
        !isNonEmptyString(field.name) ||
        !isNonEmptyString(field.type)
      ) {
        throw new SpritedeckExportError(
          `field "${fieldId}" on component definition "${definitionId}" must have a name and type.`,
        );
      }
    }
  }

  for (const [objectTypeId, objectType] of Object.entries(
    data.objectTypes ?? {},
  )) {
    if (
      !isRecord(objectType) ||
      !isNonEmptyString(objectType.name) ||
      !isFiniteNumber(objectType.width) ||
      !isFiniteNumber(objectType.height)
    ) {
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" must have a name, width, and height.`,
      );
    }
    if (objectType.variants !== undefined && !isRecord(objectType.variants)) {
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" variants must be an object.`,
      );
    }
    if (
      objectType.customProperties !== undefined &&
      !isRecord(objectType.customProperties)
    ) {
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" custom properties must be an object.`,
      );
    }
    if (
      objectType.components !== undefined &&
      !isRecord(objectType.components)
    ) {
      throw new SpritedeckExportError(
        `object type "${objectTypeId}" components must be an object.`,
      );
    }

    for (const [variantId, variant] of Object.entries(
      objectType.variants ?? {},
    )) {
      if (!isRecord(variant) || typeof variant.name !== "string") {
        throw new SpritedeckExportError(
          `variant "${variantId}" on object type "${objectTypeId}" must have a name.`,
        );
      }
      if (
        variant.tile !== undefined &&
        variant.tile !== null &&
        (!isNonEmptyString(variant.tile) ||
          !(variant.tile in (data.tiles ?? {})))
      ) {
        throw new SpritedeckExportError(
          `variant "${variantId}" on object type "${objectTypeId}" references missing tile ${JSON.stringify(variant.tile)}.`,
        );
      }
    }

    for (const [definitionId, components] of Object.entries(
      objectType.components ?? {},
    )) {
      if (!(definitionId in (data.componentDefinitions ?? {}))) {
        throw new SpritedeckExportError(
          `object type "${objectTypeId}" references missing component definition "${definitionId}".`,
        );
      }
      if (!Array.isArray(components)) {
        throw new SpritedeckExportError(
          `component "${definitionId}" on object type "${objectTypeId}" must be an array.`,
        );
      }

      for (const component of components) {
        if (
          !isRecord(component) ||
          !isRecord(component.criterion) ||
          !isNonEmptyString(component.criterion.type) ||
          !Array.isArray(component.values) ||
          !component.values.every((valueSet) => isRecord(valueSet))
        ) {
          throw new SpritedeckExportError(
            `component "${definitionId}" on object type "${objectTypeId}" must have a typed criterion and values array containing objects.`,
          );
        }
      }
    }
  }

  const layerIds = new Set<string>();
  for (const layer of data.layers ?? []) {
    if (
      !isRecord(layer) ||
      !isNonEmptyString(layer.id) ||
      !isNonEmptyString(layer.name)
    ) {
      throw new SpritedeckExportError(
        "every layer must have a non-empty ID and name.",
      );
    }
    if (layerIds.has(layer.id)) {
      throw new SpritedeckExportError(`duplicate layer ID "${layer.id}".`);
    }
    if (layer.isVisible !== undefined && typeof layer.isVisible !== "boolean") {
      throw new SpritedeckExportError(
        `layer "${layer.id}" visibility must be a boolean.`,
      );
    }
    layerIds.add(layer.id);
  }

  validateChildren(
    data.children ?? [],
    data.tiles ?? {},
    data.tileSets ?? {},
    data.objectTypes,
  );
}

function validateChildren(
  children: DocumentChildData[],
  tiles: NonNullable<SpritedeckDocumentData["tiles"]>,
  tileSets: NonNullable<SpritedeckDocumentData["tileSets"]>,
  objectTypes: SpritedeckDocumentData["objectTypes"],
): void {
  for (const child of children) {
    if (!isRecord(child) || !isNonEmptyString(child.id)) {
      throw new SpritedeckExportError("every child must have an ID.");
    }
    if (
      child.type !== "Room" &&
      child.type !== "Rectangle" &&
      child.type !== "Object" &&
      child.type !== "Path"
    ) {
      throw new SpritedeckExportError(
        `child "${child.id}" has unknown type ${JSON.stringify(child.type)}.`,
      );
    }
    if (
      child.type === "Rectangle" &&
      child.tile !== undefined &&
      child.tile !== null
    ) {
      if (!isNonEmptyString(child.tile) || !(child.tile in tiles)) {
        throw new SpritedeckExportError(
          `rectangle "${child.id}" references missing tile ${JSON.stringify(child.tile)}.`,
        );
      }
    }
    if (
      child.type === "Rectangle" &&
      child.autoTileWithNeighbors !== undefined &&
      typeof child.autoTileWithNeighbors !== "boolean"
    ) {
      throw new SpritedeckExportError(
        `rectangle "${child.id}" autoTileWithNeighbors must be a boolean.`,
      );
    }
    if (child.type === "Object" && objectTypes !== undefined) {
      const objectType = objectTypes[child.objectType];
      if (!objectType) {
        throw new SpritedeckExportError(
          `object "${child.id}" references missing object type "${child.objectType}".`,
        );
      }
      if (
        child.variant !== undefined &&
        child.variant !== null &&
        !(child.variant in (objectType.variants ?? {}))
      ) {
        throw new SpritedeckExportError(
          `object "${child.id}" references missing variant "${child.variant}" on object type "${child.objectType}".`,
        );
      }
    }
    if (child.type === "Rectangle" || child.type === "Room") {
      if (child.stamps !== undefined && !Array.isArray(child.stamps)) {
        throw new SpritedeckExportError(
          `${child.type.toLowerCase()} "${child.id}" stamps must be an array.`,
        );
      }
      for (const stamp of child.stamps ?? []) {
        if (
          !isRecord(stamp) ||
          !isNonEmptyString(stamp.tileSet) ||
          !(stamp.tileSet in tileSets)
        ) {
          throw new SpritedeckExportError(
            `${child.type.toLowerCase()} "${child.id}" stamp references a missing tile set.`,
          );
        }
      }
    }
    if (child.type === "Room") {
      if (child.children !== undefined && !Array.isArray(child.children)) {
        throw new SpritedeckExportError(
          `room "${child.id}" children must be an array.`,
        );
      }
      validateChildren(child.children ?? [], tiles, tileSets, objectTypes);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => isNonEmptyString(item))
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
