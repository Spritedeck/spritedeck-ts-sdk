export interface PathData {
  id: string;
  type: "Path";
  layerId?: string;
}

export class Path {
  readonly id: string;
  readonly type = "Path";
  readonly layerId?: string;

  constructor(data: PathData) {
    this.id = data.id;
    this.layerId = data.layerId;
  }
}
