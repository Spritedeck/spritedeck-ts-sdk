import {
  createDocumentChild,
  type DocumentChild,
  type DocumentChildData,
  type HydrationContext,
} from "./DocumentChild";
import { Stamp, type StampData } from "./Stamp";
import type { RenderImageData } from "./Rectangle";

export interface RoomData {
  id: string;
  type: "Room";
  name?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  customProperties?: Record<string, unknown>;
  stamps?: StampData[];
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
  readonly customProperties: Record<string, unknown>;
  readonly children: DocumentChild[];
  readonly stamps: Stamp[];

  constructor(data: RoomData, context: HydrationContext) {
    this.id = data.id;
    this.name = data.name;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.customProperties = data.customProperties ?? {};
    this.stamps = (data.stamps ?? []).map(
      (stamp) => new Stamp(stamp, context.tileSets ?? {}),
    );
    this.children = [...(data.children ?? [])]
      .reverse()
      .map((child) => createDocumentChild(child, context));
  }

  getRenderData(): RenderImageData[] {
    return this.stamps.flatMap((stamp) =>
      stamp.getRenderData(this.x ?? 0, this.y ?? 0),
    );
  }
}
