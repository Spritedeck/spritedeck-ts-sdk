const DEFAULT_API_BASE_URL = "https://preview-api.spritedeck.com";

export type FetchLike = typeof fetch;

export interface CreateClientOptions {
  projectId: string;
  publicToken: string;
  apiBaseUrl?: string;
  fetch?: FetchLike;
}

export interface FetchDocumentPreviewOptions {
  documentId: string;
}

export interface DocumentPreviewData {
  id: string;
  name: string;
  tileSets?: Record<string, string>;
  tiles?: Record<string, unknown>;
  markers?: unknown[];
  children?: DocumentChildData[];
}

export type DocumentChildData =
  | RoomData
  | RectangleData
  | ObjectPlacementData
  | PathData;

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

export interface RectangleData {
  id: string;
  type: "Rectangle";
  x: number;
  y: number;
  w: number;
  h: number;
  tile?: string;
}

export interface ObjectPlacementData {
  id: string;
  type: "Object";
}

export interface PathData {
  id: string;
  type: "Path";
}

export type DocumentChild = Room | Rectangle | ObjectPlacement | Path;

export class DocumentPreview {
  readonly id: string;
  readonly name: string;
  readonly tileSets: Record<string, string>;
  readonly tiles: Record<string, unknown>;
  readonly markers: unknown[];
  readonly children: DocumentChild[];

  constructor(data: DocumentPreviewData) {
    this.id = data.id;
    this.name = data.name;
    this.tileSets = data.tileSets ?? {};
    this.tiles = data.tiles ?? {};
    this.markers = data.markers ?? [];
    this.children = (data.children ?? []).map(createDocumentChild);
  }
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

export class Rectangle {
  readonly id: string;
  readonly type = "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly tile?: string;

  constructor(data: RectangleData) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.w = data.w;
    this.h = data.h;
    this.tile = data.tile;
  }
}

export class ObjectPlacement {
  readonly id: string;
  readonly type = "Object";

  constructor(data: ObjectPlacementData) {
    this.id = data.id;
  }
}

export class Path {
  readonly id: string;
  readonly type = "Path";

  constructor(data: PathData) {
    this.id = data.id;
  }
}

export interface SpritedeckClient {
  fetchDocumentPreview<TResponse = DocumentPreview>(
    options: FetchDocumentPreviewOptions,
  ): Promise<TResponse>;
}

export class SpritedeckRequestError extends Error {
  readonly status: number;
  readonly statusText: string;

  constructor(response: Response) {
    super(
      `Spritedeck request failed: ${response.status}${
        response.statusText ? ` ${response.statusText}` : ""
      }`,
    );
    this.name = "SpritedeckRequestError";
    this.status = response.status;
    this.statusText = response.statusText;
  }
}

export function createClient(options: CreateClientOptions): SpritedeckClient {
  const projectId = requireNonEmptyString(options.projectId, "projectId");
  const publicToken = requireNonEmptyString(options.publicToken, "publicToken");
  const apiBaseUrl = options.apiBaseUrl ?? DEFAULT_API_BASE_URL;
  const fetchImplementation = options.fetch ?? globalThis.fetch;

  if (!fetchImplementation) {
    throw new Error(
      "No fetch implementation found. Pass `fetch` to createClient in this runtime.",
    );
  }

  return {
    async fetchDocumentPreview<TResponse = DocumentPreview>({
      documentId,
    }: FetchDocumentPreviewOptions): Promise<TResponse> {
      const normalizedDocumentId = requireNonEmptyString(
        documentId,
        "documentId",
      );
      const url = buildDocumentPreviewUrl({
        apiBaseUrl,
        projectId,
        documentId: normalizedDocumentId,
        publicToken,
      });
      const response = await fetchImplementation(url);

      if (!response.ok) {
        throw new SpritedeckRequestError(response);
      }

      return new DocumentPreview(
        (await response.json()) as DocumentPreviewData,
      ) as TResponse;
    },
  };
}

function createDocumentChild(data: DocumentChildData): DocumentChild {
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

function buildDocumentPreviewUrl({
  apiBaseUrl,
  projectId,
  documentId,
  publicToken,
}: {
  apiBaseUrl: string;
  projectId: string;
  documentId: string;
  publicToken: string;
}): string {
  const baseUrl = apiBaseUrl.endsWith("/") ? apiBaseUrl : `${apiBaseUrl}/`;
  const url = new URL(
    `document-preview/${encodeURIComponent(projectId)}/${encodeURIComponent(
      documentId,
    )}`,
    baseUrl,
  );
  url.searchParams.set("publicToken", publicToken);

  return url.toString();
}

function requireNonEmptyString(value: string, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`\`${name}\` must be a non-empty string.`);
  }

  return value;
}
