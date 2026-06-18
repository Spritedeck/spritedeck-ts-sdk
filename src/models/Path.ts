export interface PathData {
  id: string;
  type: "Path";
}

export class Path {
  readonly id: string;
  readonly type = "Path";

  constructor(data: PathData) {
    this.id = data.id;
  }
}
