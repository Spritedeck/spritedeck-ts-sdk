import {
  SpritedeckDocument,
  type DocumentChildData,
  type SpritedeckDocumentData,
} from "./models";

export const SPRITEDECK_EXPORT_FORMAT_VERSION = 1 as const;

export interface SpritedeckDocumentExport {
  formatVersion: typeof SPRITEDECK_EXPORT_FORMAT_VERSION;
  document: SpritedeckDocumentData;
}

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
}: BuildDocumentOptions): SpritedeckDocument {
  if (assets && resolveAsset) {
    throw new SpritedeckAssetResolutionError(
      "",
      "Pass either `assets` or `resolveAsset` to `buildDocument`, not both.",
    );
  }

  const documentExport = parseDocumentExport(documentJson);
  const data = documentExport.document;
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

  return new SpritedeckDocument(data, { tileSetSources });
}

function parseDocumentExport(value: unknown): SpritedeckDocumentExport {
  if (!isRecord(value)) {
    throw new SpritedeckExportError("expected an object.");
  }
  if (value.formatVersion !== SPRITEDECK_EXPORT_FORMAT_VERSION) {
    throw new SpritedeckExportError(
      `unsupported format version ${JSON.stringify(value.formatVersion)}; re-export this document from Spritedeck.`,
    );
  }
  if (!isRecord(value.document)) {
    throw new SpritedeckExportError("`document` must be an object.");
  }
  return value as unknown as SpritedeckDocumentExport;
}

function validateDocumentData(data: SpritedeckDocumentData): void {
  if (!isNonEmptyString(data.id)) {
    throw new SpritedeckExportError(
      "`document.id` must be a non-empty string.",
    );
  }
  if (!isNonEmptyString(data.name)) {
    throw new SpritedeckExportError(
      "`document.name` must be a non-empty string.",
    );
  }
  if (data.tileSets !== undefined && !isStringRecord(data.tileSets)) {
    throw new SpritedeckExportError(
      "`document.tileSets` must map asset IDs to source strings.",
    );
  }
  if (data.tiles !== undefined && !isRecord(data.tiles)) {
    throw new SpritedeckExportError("`document.tiles` must be an object.");
  }
  if (data.children !== undefined && !Array.isArray(data.children)) {
    throw new SpritedeckExportError("`document.children` must be an array.");
  }
  if (data.userData !== undefined && !isRecord(data.userData)) {
    throw new SpritedeckExportError("`document.userData` must be an object.");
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

  validateChildren(data.children ?? [], data.tiles ?? {});
}

function validateChildren(
  children: DocumentChildData[],
  tiles: NonNullable<SpritedeckDocumentData["tiles"]>,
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
    if (child.type === "Rectangle" && child.tile !== undefined) {
      if (!isNonEmptyString(child.tile) || !(child.tile in tiles)) {
        throw new SpritedeckExportError(
          `rectangle "${child.id}" references missing tile ${JSON.stringify(child.tile)}.`,
        );
      }
    }
    if (child.type === "Room") {
      if (child.children !== undefined && !Array.isArray(child.children)) {
        throw new SpritedeckExportError(
          `room "${child.id}" children must be an array.`,
        );
      }
      validateChildren(child.children ?? [], tiles);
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
