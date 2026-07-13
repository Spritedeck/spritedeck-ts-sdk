import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
} from "./DocumentChild";
import { Tile, type TileData } from "./Tile";
import { TileSet } from "./TileSet";

export interface SpritedeckDocumentData {
  id?: string;
  name: string;
  tileSets?: Record<string, string>;
  tiles?: Record<string, TileData>;
  markers?: unknown[];
  children?: DocumentChildData[];
  userData?: Record<string, unknown>;
}

export interface SpritedeckDocumentOptions {
  tileSetSources?: Record<string, string>;
}

export class SpritedeckDocument {
  readonly id?: string;
  readonly name: string;
  readonly tileSets: Record<string, TileSet>;
  readonly tiles: Record<string, Tile>;
  readonly markers: unknown[];
  readonly children: DocumentChild[];
  readonly userData: Record<string, unknown>;

  constructor(
    data: SpritedeckDocumentData,
    options: SpritedeckDocumentOptions = {},
  ) {
    this.id = data.id;
    this.name = data.name;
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
    this.markers = data.markers ?? [];
    this.children = (data.children ?? []).map((child) =>
      createDocumentChild(child, { tiles: this.tiles }),
    );
    this.userData = data.userData ?? {};
  }

  async loadAssets(): Promise<void> {
    await Promise.all(
      Object.values(this.tileSets).map((tileSet) => tileSet.loadImage()),
    );
  }
}

/** @deprecated Use `SpritedeckDocumentData`. */
export type DocumentPreviewData = SpritedeckDocumentData;

/** @deprecated Use `SpritedeckDocument`. */
export { SpritedeckDocument as DocumentPreview };
