import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
} from "./DocumentChild";

export interface DocumentPreviewData {
  id: string;
  name: string;
  tileSets?: Record<string, string>;
  tiles?: Record<string, unknown>;
  markers?: unknown[];
  children?: DocumentChildData[];
}

export class DocumentPreview {
  readonly id: string;
  readonly name: string;
  readonly tileSets: Record<string, string>;
  readonly tiles: Record<string, unknown>;
  readonly markers: unknown[];
  readonly children: DocumentChild[];

  constructor(data: DocumentPreviewData) {
    this.id = data.id;
    this.name = data.name;
    this.tileSets = data.tileSets ?? {};
    this.tiles = data.tiles ?? {};
    this.markers = data.markers ?? [];
    this.children = (data.children ?? []).map(createDocumentChild);
  }
}
