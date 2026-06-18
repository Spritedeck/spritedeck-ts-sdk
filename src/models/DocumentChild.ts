import { ObjectPlacement, type ObjectPlacementData } from "./ObjectPlacement";
import { Path, type PathData } from "./Path";
import { Rectangle, type RectangleData } from "./Rectangle";
import { Room, type RoomData } from "./Room";

export type DocumentChildData =
  | RoomData
  | RectangleData
  | ObjectPlacementData
  | PathData;

export type DocumentChild = Room | Rectangle | ObjectPlacement | Path;

export function createDocumentChild(data: DocumentChildData): DocumentChild {
  switch (data.type) {
    case "Room":
      return new Room(data);
    case "Rectangle":
      return new Rectangle(data);
    case "Object":
      return new ObjectPlacement(data);
    case "Path":
      return new Path(data);
  }
}
