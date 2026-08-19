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
  variant?: string | null;
  x: number;
  y: number;
  w?: number;
  h?: number;
  layerId?: string;
  events?: SpritedeckEvent[];
  customProperties?: Record<string, unknown>;
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";
  readonly objectTypeId: string;
  readonly variantId: string | null;
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
  readonly layerId?: string;
  readonly events: SpritedeckEvent[];
  readonly customProperties: Record<string, unknown>;

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
    this.objectTypeId = data.objectType;
    this.variantId = data.variant ?? null;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.layerId = data.layerId;
    this.events = data.events ?? [];
    this.customProperties = data.customProperties ?? {};
  }
}
