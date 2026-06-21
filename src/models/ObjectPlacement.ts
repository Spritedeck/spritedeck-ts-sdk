export interface ObjectPlacementData {
  id: string;
  type: "Object";
  objectType: string;
  x: number;
  y: number;
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";
  readonly objectTypeId: string;
  readonly x: number;
  readonly y: number;

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
    this.objectTypeId = data.objectType;
    this.x = data.x;
    this.y = data.y;
  }
}
