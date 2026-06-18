export interface ObjectPlacementData {
  id: string;
  type: "Object";
  x: number;
  y: number;
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";
  readonly x: number;
  readonly y: number;

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
  }
}
