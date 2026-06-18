export interface ObjectPlacementData {
  id: string;
  type: "Object";
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
  }
}
