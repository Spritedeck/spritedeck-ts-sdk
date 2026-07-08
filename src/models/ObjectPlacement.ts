export interface SpritedeckEvent {
  requirements: SpritedeckEventTrigger[];
  disqualifiers: SpritedeckEventTrigger[];
  triggers: SpritedeckEventTrigger[];
}

export interface SpritedeckEventTrigger {
  type: string;
  events: SpritedeckEventAction[];
  [key: string]: unknown;
}

export interface SpritedeckEventAction {
  type: string;
  [key: string]: unknown;
}

export interface ObjectPlacementData {
  id: string;
  type: "Object";
  objectType: string;
  x: number;
  y: number;
  events?: SpritedeckEvent[];
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";
  readonly objectTypeId: string;
  readonly x: number;
  readonly y: number;
  readonly events: SpritedeckEvent[];

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
    this.objectTypeId = data.objectType;
    this.x = data.x;
    this.y = data.y;
    this.events = data.events ?? [];
  }
}
