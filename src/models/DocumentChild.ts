import { ObjectPlacement, type ObjectPlacementData } from "./ObjectPlacement";
import { Path, type PathData } from "./Path";
import { Rectangle, type RectangleData } from "./Rectangle";
import { Room, type RoomData } from "./Room";
import type { ObjectType } from "./ObjectType";
import type { Tile } from "./Tile";

export type DocumentChildData =
  | RoomData
  | RectangleData
  | ObjectPlacementData
  | PathData;

export type DocumentChild = Room | Rectangle | ObjectPlacement | Path;

export interface HydrationContext {
  tiles: Record<string, Tile>;
  tileSets?: Record<string, import("./TileSet").TileSet>;
  objectTypes?: Record<string, ObjectType>;
}

export function createDocumentChild(
  data: DocumentChildData,
  context: HydrationContext,
): DocumentChild {
  switch (data.type) {
    case "Room":
      return new Room(data, context);
    case "Rectangle":
      return new Rectangle(data, context);
    case "Object":
      return new ObjectPlacement(data, context);
    case "Path":
      return new Path(data);
  }
}
