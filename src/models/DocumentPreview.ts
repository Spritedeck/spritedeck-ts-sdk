import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
} from "./DocumentChild";
import { Tile, type TileData } from "./Tile";

export interface DocumentPreviewData {
  id: string;
  name: string;
  tileSets?: Record<string, string>;
  tiles?: Record<string, TileData>;
  markers?: unknown[];
  children?: DocumentChildData[];
}

export class DocumentPreview {
  readonly id: string;
  readonly name: string;
  readonly tileSets: Record<string, string>;
  readonly tiles: Record<string, Tile>;
  readonly markers: unknown[];
  readonly children: DocumentChild[];

  constructor(data: DocumentPreviewData) {
    this.id = data.id;
    this.name = data.name;
    this.tileSets = data.tileSets ?? {};
    this.tiles = Object.fromEntries(
      Object.entries(data.tiles ?? {}).map(([id, tile]) => [
        id,
        new Tile(id, tile),
      ]),
    );
    this.markers = data.markers ?? [];
    this.children = (data.children ?? []).map((child) =>
      createDocumentChild(child, { tiles: this.tiles }),
    );
  }
}
