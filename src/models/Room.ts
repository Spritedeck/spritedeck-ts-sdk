import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
  type HydrationContext,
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
  readonly width?: number;
  readonly height?: number;
  readonly children: DocumentChild[];

  constructor(data: RoomData, context: HydrationContext) {
    this.id = data.id;
    this.name = data.name;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.children = (data.children ?? []).map((child) =>
      createDocumentChild(child, context),
    );
  }
}
