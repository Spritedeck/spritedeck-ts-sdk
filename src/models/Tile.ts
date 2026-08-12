import type { TileSet } from "./TileSet";

export type PatternType =
  | "NineSlice"
  | "Stamp"
  | "VerticalThree"
  | "HorizontalThree"
  | "Adaptive";

export type SourceRect = [x: number, y: number, width: number, height: number];

export interface TileSourceData {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TileFrameLayerData {
  tl?: SourceRect;
  tm?: SourceRect;
  tr?: SourceRect;
  l?: SourceRect;
  m?: SourceRect;
  r?: SourceRect;
  bl?: SourceRect;
  bm?: SourceRect;
  br?: SourceRect;
  h3l?: SourceRect;
  h3m?: SourceRect;
  h3r?: SourceRect;
  v3t?: SourceRect;
  v3m?: SourceRect;
  v3b?: SourceRect;
  solo?: SourceRect;
}

export interface TileAnimationFrameData {
  delayAfter?: number;
  layers?: TileFrameLayerData[];
}

export type TileFrameData = TileAnimationFrameData | TileSourceData;

export interface TileData {
  tileSet: string;
  patternType?: PatternType;
  drawLayer?: number;
  tags?: string[];
  frames?: TileFrameData[];
}

export class Tile {
  readonly id: string;
  readonly tileSet?: TileSet;
  readonly patternType?: PatternType;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: TileFrameData[];

  constructor(id: string, data: TileData, tileSets: Record<string, TileSet>) {
    this.id = id;
    this.tileSet = tileSets[data.tileSet];
    this.patternType = data.patternType;
    this.drawLayer = data.drawLayer;
    this.tags = data.tags ?? [];
    this.frames = data.frames ?? [];
  }
}
