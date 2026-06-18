import type { TileSet } from "./TileSet";

export type PatternType =
  | "NineSlice"
  | "Stamp"
  | "VerticalThree"
  | "HorizontalThree";

export type SourceRect = [x: number, y: number, width: number, height: number];

export interface TileFrameData {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TileData {
  tileSet: string;
  patternType?: PatternType;
  drawLayer?: number;
  tags?: string[];
  frames?: TileFrameData[];
}

export class Tile {
  readonly id: string;
  readonly tileSetId: string;
  readonly tileSet?: TileSet;
  readonly patternType?: PatternType;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: TileFrameData[];

  constructor(id: string, data: TileData, tileSets: Record<string, TileSet>) {
    this.id = id;
    this.tileSetId = data.tileSet;
    this.tileSet = tileSets[data.tileSet];
    this.patternType = data.patternType;
    this.drawLayer = data.drawLayer;
    this.tags = data.tags ?? [];
    this.frames = data.frames ?? [];
  }
}
