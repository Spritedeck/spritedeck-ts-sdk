import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
} from "./DocumentChild";

export interface RoomData {
  id: string;
  type: "Room";
  name?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  children?: DocumentChildData[];
}

export class Room {
  readonly id: string;
  readonly type = "Room";
  readonly name?: string;
  readonly x?: number;
  readonly y?: number;
  readonly w?: number;
  readonly h?: number;
  readonly children: DocumentChild[];

  constructor(data: RoomData) {
    this.id = data.id;
    this.name = data.name;
    this.x = data.x;
    this.y = data.y;
    this.w = data.w;
    this.h = data.h;
    this.children = (data.children ?? []).map(createDocumentChild);
  }
}
