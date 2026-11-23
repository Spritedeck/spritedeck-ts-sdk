export interface ComponentDefinitionFieldData {
  name: string;
  type: string;
}

export interface ComponentDefinitionData {
  name: string;
  fields: Record<string, ComponentDefinitionFieldData>;
}

export class ComponentDefinition {
  readonly id: string;
  readonly name: string;
  readonly fields: Record<string, ComponentDefinitionFieldData>;

  constructor(id: string, data: ComponentDefinitionData) {
    this.id = id;
    this.name = data.name;
    this.fields = data.fields;
  }
}
