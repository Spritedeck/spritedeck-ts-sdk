import type { PreviewContext } from "./models";

const LIVE_PREVIEW_QUERY_PARAM = "sd_sdk_livepreview";
const PREVIEW_READY_MESSAGE_TYPE = "Spritedeck_PreviewReady";
const PREVIEW_CONTENT_MESSAGE_TYPE = "Spritedeck_PreviewContent";

const DEFAULT_LIVE_PREVIEW_ORIGINS = [
  "http://localhost:3000",
  "https://spritedeck.com",
  "spritedeck://app",
] as const;

export interface ReceiveLivePreviewDocumentOptions {
  allowedOrigins?: readonly string[];
}

export interface LivePreviewDocument {
  documentJson: unknown;
  previewContext: PreviewContext;
}

export function isLivePreviewFrame(): boolean {
  if (typeof window === "undefined" || window.parent === window) {
    return false;
  }

  return (
    new URLSearchParams(window.location.search).get(
      LIVE_PREVIEW_QUERY_PARAM,
    ) === "true"
  );
}

export function receiveLivePreviewDocument({
  allowedOrigins,
}: ReceiveLivePreviewDocumentOptions = {}): Promise<LivePreviewDocument> {
  if (typeof window === "undefined" || window.parent === window) {
    throw new Error(
      "Spritedeck iframe live preview requires a browser iframe environment.",
    );
  }

  const previewWindow = window;
  const parentWindow = previewWindow.parent;
  const trustedOrigins = new Set(
    (allowedOrigins ?? DEFAULT_LIVE_PREVIEW_ORIGINS)
      .map(getOrigin)
      .filter((origin): origin is string => origin !== undefined),
  );

  return new Promise((resolve) => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== parentWindow || !trustedOrigins.has(event.origin)) {
        return;
      }

      const payload = getDocumentPayload(event.data);
      if (payload === NO_DOCUMENT_PAYLOAD) {
        return;
      }

      previewWindow.removeEventListener("message", handleMessage);
      console.info(
        `[Spritedeck] Received live-preview document from ${event.origin}.`,
      );
      resolve(parseLivePreviewDocument(payload));
    };

    previewWindow.addEventListener("message", handleMessage);
    // An iframe navigation can leave the referrer pointing at the game.
    // Readiness carries no document data, and the reply is checked above.
    parentWindow.postMessage({ type: PREVIEW_READY_MESSAGE_TYPE }, "*");
  });
}

function parseLivePreviewDocument(payload: unknown): LivePreviewDocument {
  if (!isRecord(payload)) {
    return {
      documentJson: payload,
      previewContext: { selectedRoomId: null },
    };
  }

  const { preview, ...documentJson } = payload;
  const selectedRoomId =
    isRecord(preview) && typeof preview.selectedRoomId === "string"
      ? preview.selectedRoomId
      : null;

  return {
    documentJson,
    previewContext: { selectedRoomId },
  };
}

const NO_DOCUMENT_PAYLOAD = Symbol("No Spritedeck document payload");

function getDocumentPayload(
  data: unknown,
): unknown | typeof NO_DOCUMENT_PAYLOAD {
  if (!isRecord(data)) {
    return NO_DOCUMENT_PAYLOAD;
  }

  if (data.type === PREVIEW_CONTENT_MESSAGE_TYPE) {
    return data.data;
  }

  if ("name" in data) {
    return data;
  }

  return NO_DOCUMENT_PAYLOAD;
}

function getOrigin(value: string): string | undefined {
  if (!value) {
    return undefined;
  }

  try {
    const url = new URL(value);

    if (url.protocol === "spritedeck:" && url.host === "app") {
      return "spritedeck://app";
    }

    return url.origin === "null" ? undefined : url.origin;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
