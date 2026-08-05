export interface DocumentLayerData {
  id: string;
  name: string;
  color?: string;
  isVisible?: boolean;
}

export class DocumentLayer {
  readonly id: string;
  readonly name: string;
  readonly color?: string;
  readonly isVisible: boolean;

  constructor(data: DocumentLayerData) {
    this.id = data.id;
    this.name = data.name;
    this.color = data.color;
    this.isVisible = data.isVisible ?? true;
  }
}
