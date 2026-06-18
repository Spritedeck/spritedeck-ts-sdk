export interface TileData {
  tileSet: string;
  patternType?: string;
  drawLayer?: number;
  tags?: string[];
  frames?: unknown[];
}

export class Tile {
  readonly id: string;
  readonly tileSet: string;
  readonly patternType?: string;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: unknown[];

  constructor(id: string, data: TileData) {
    this.id = id;
    this.tileSet = data.tileSet;
    this.patternType = data.patternType;
    this.drawLayer = data.drawLayer;
    this.tags = data.tags ?? [];
    this.frames = data.frames ?? [];
  }
}
