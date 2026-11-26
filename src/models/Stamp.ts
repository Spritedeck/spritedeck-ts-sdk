import type { RenderImageData, RenderRect } from "./Rectangle";
import type { TileSet } from "./TileSet";

export interface StampPositionData {
  x: number;
  y: number;
}

export interface StampData {
  tileSet: string;
  source: { x: number; y: number; w: number; h: number };
  w: number;
  h: number;
  positions?: StampPositionData[];
}

export class Stamp {
  readonly tileSet?: TileSet;
  readonly source: RenderRect;
  readonly width: number;
  readonly height: number;
  readonly positions: readonly StampPositionData[];

  constructor(data: StampData, tileSets: Record<string, TileSet>) {
    this.tileSet = tileSets[data.tileSet];
    this.source = [data.source.x, data.source.y, data.source.w, data.source.h];
    this.width = data.w;
    this.height = data.h;
    this.positions = data.positions ?? [];
  }

  getRenderData(originX = 0, originY = 0): RenderImageData[] {
    const image = this.tileSet?.image;
    const [sourceX, sourceY, sourceWidth, sourceHeight] = this.source;

    if (!image || sourceWidth <= 0 || sourceHeight <= 0) {
      return [];
    }

    const groups = new Map<string, RenderImageData>();

    for (const position of this.positions) {
      const endX = position.x + this.width;
      const endY = position.y + this.height;

      for (let y = position.y; y < endY; y += sourceHeight) {
        for (let x = position.x; x < endX; x += sourceWidth) {
          const width = Math.min(sourceWidth, endX - x);
          const height = Math.min(sourceHeight, endY - y);
          const source: RenderRect = [sourceX, sourceY, width, height];
          const key = source.join(",");
          const destination: RenderRect = [
            originX + x,
            originY + y,
            width,
            height,
          ];
          const existing = groups.get(key);

          if (existing) {
            existing.dests.push(destination);
          } else {
            groups.set(key, {
              image,
              imageUrl: this.tileSet!.url,
              source,
              dests: [destination],
            });
          }
        }
      }
    }

    return [...groups.values()];
  }
}
