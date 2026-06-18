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
  readonly w: number;
  readonly h: number;
  readonly tile?: string;

  constructor(data: RectangleData) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.w = data.w;
    this.h = data.h;
    this.tile = data.tile;
  }
}
