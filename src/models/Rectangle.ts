import type { HydrationContext } from "./DocumentChild";
import type { Tile } from "./Tile";

export interface RectangleData {
  id: string;
  type: "Rectangle";
  x: number;
  y: number;
  w: number;
  h: number;
  tile?: string;
}

export class Rectangle {
  readonly id: string;
  readonly type = "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly tileId?: string;
  readonly tile?: Tile;

  constructor(data: RectangleData, context: HydrationContext) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.tileId = data.tile;
    this.tile = data.tile ? context.tiles[data.tile] : undefined;
  }
}
