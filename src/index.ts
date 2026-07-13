import { SpritedeckDocument, type SpritedeckDocumentData } from "./models";

export * from "./models";
export * from "./buildDocument";

const DEFAULT_API_BASE_URL = "https://preview-api.spritedeck.com";

export type FetchLike = typeof fetch;

export interface CreateClientOptions {
  projectId: string;
  publicToken: string;
  apiBaseUrl?: string;
  fetch?: FetchLike;
}

export interface FetchDocumentOptions {
  documentId: string;
}

/** @deprecated Use `FetchDocumentOptions`. */
export type FetchDocumentPreviewOptions = FetchDocumentOptions;

export interface SpritedeckClient {
  fetchDocument(options: FetchDocumentOptions): Promise<SpritedeckDocument>;
  /** @deprecated Use `fetchDocument`. */
  fetchDocumentPreview<TResponse = SpritedeckDocument>(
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

  const fetchDocument = async ({
    documentId,
  }: FetchDocumentOptions): Promise<SpritedeckDocument> => {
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

    return new SpritedeckDocument(
      (await response.json()) as SpritedeckDocumentData,
    );
  };

  return {
    fetchDocument,
    async fetchDocumentPreview<TResponse = SpritedeckDocument>({
      documentId,
    }: FetchDocumentPreviewOptions): Promise<TResponse> {
      return (await fetchDocument({ documentId })) as TResponse;
    },
  };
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
