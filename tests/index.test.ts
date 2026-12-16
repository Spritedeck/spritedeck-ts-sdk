import { afterEach, describe, expect, test, vi } from "vitest";
import {
  buildDocument,
  ComponentDefinition,
  createClient,
  DEFAULT_TILE_FRAME_DURATION,
  DocumentPreview,
  getAdaptiveTileSlot,
  getFrameIndexAt,
  ObjectPlacement,
  ObjectType,
  ObjectTypeComponent,
  ObjectTypeVariant,
  Rectangle,
  Room,
  SpritedeckAssetResolutionError,
  SpritedeckDocument,
  SpritedeckExportError,
  SpritedeckRequestError,
  Tile,
  TileSet,
} from "../src";

type TestSourceRect = [number, number, number, number];

interface TestLayer {
  [key: string]: TestSourceRect | undefined;
  tl?: TestSourceRect;
  tm?: TestSourceRect;
  tr?: TestSourceRect;
  l?: TestSourceRect;
  m?: TestSourceRect;
  r?: TestSourceRect;
  bl?: TestSourceRect;
  bm?: TestSourceRect;
  br?: TestSourceRect;
  h3l?: TestSourceRect;
  h3m?: TestSourceRect;
  h3r?: TestSourceRect;
  v3t?: TestSourceRect;
  v3m?: TestSourceRect;
  v3b?: TestSourceRect;
  solo?: TestSourceRect;
}

const testTileSetImage = {
  src: "https://example.com/world-tileset-16px.png",
} as HTMLImageElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createClient", () => {
  test("fetches a Spritedeck document through the preferred API", async () => {
    const gameVariables = { hp: { type: "number", defaultValue: 10 } };
    const fetchMock = vi.fn(async () =>
      jsonResponse({ id: "doc", name: "Document", gameVariables }),
    );
    const client = createClient({
      projectId: "project",
      publicToken: "token",
      fetch: fetchMock,
    });

    const document = await client.fetchDocument({ documentId: "doc" });

    expect(document).toBeInstanceOf(SpritedeckDocument);
    expect(document).toMatchObject({ id: "doc", name: "Document" });
    expect(document.gameVariables).toEqual(gameVariables);
  });

  test("fetches a document preview using the configured project and token", async () => {
    const preview = {
      id: "doc_ewj4vuye4sbegwb",
      name: "Demo document",
    };
    const fetchMock = vi.fn(async () => jsonResponse(preview));
    const client = createClient({
      projectId: "colorful-coffee-x9rh5e",
      publicToken: "pubtoken_6c01986d35d942c5f7afe1a4c890e199d2ad6589a874ab18",
      fetch: fetchMock,
    });

    const result = await client.fetchDocumentPreview({
      documentId: "doc_ewj4vuye4sbegwb",
    });

    expect(result).toBeInstanceOf(DocumentPreview);
    expect(result).toBeInstanceOf(SpritedeckDocument);
    expect(result).toMatchObject(preview);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://preview-api.spritedeck.com/document-preview/colorful-coffee-x9rh5e/doc_ewj4vuye4sbegwb?publicToken=pubtoken_6c01986d35d942c5f7afe1a4c890e199d2ad6589a874ab18",
    );
  });

  test("hydrates document and room children into model instances", async () => {
    const preview = {
      id: "doc_y1tu8sahjma6e88",
      name: "New Document",
      tileSets: {
        "1": "https://example.com/world-tileset-16px.png",
      },
      tiles: {
        tile_ezrr9kcs8i4nphv: {
          tileSet: "1",
          patternType: "NineSlice",
        },
      },
      markers: [],
      children: [
        {
          id: "room_xv7x1c19ogiwimm",
          type: "Room",
          name: "New Room",
          x: 0,
          y: 0,
          w: 480,
          h: 240,
          customProperties: {
            useRain: true,
            "arbitrary room key": { intensity: 0.75 },
          },
          children: [
            {
              id: "rect_ibtoef7i09c4q96",
              type: "Rectangle",
              x: 384,
              y: 80,
              w: 96,
              h: 160,
              tile: "tile_ezrr9kcs8i4nphv",
              customProperties: {
                solid: true,
                "arbitrary rectangle key": ["north", "south"],
              },
            },
            {
              id: "object_cua17u5ihexeova",
              type: "Object",
              objectType: "ot_jl937pis0l821u6",
              variant: "otv_ng9qawb5dlslw23",
              x: 128,
              y: 64,
              w: 16,
              h: 128,
              customProperties: {
                text: "Hello there from Spritedeck",
                width: "300",
                enabled: true,
              },
              events: [
                {
                  requirements: [],
                  disqualifiers: [],
                  triggers: [
                    {
                      type: "Interact",
                      events: [
                        {
                          type: "Text Message",
                          text: {
                            en: "Hello there from Spritedeck!",
                          },
                          faceHero: "object_cua17u5ihexeova",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    } as const;
    const fetchMock = vi.fn(async () => jsonResponse(preview));
    const client = createClient({
      projectId: "project",
      publicToken: "token",
      fetch: fetchMock,
    });

    const result = await client.fetchDocumentPreview({
      documentId: "doc_y1tu8sahjma6e88",
    });
    const room = result.children[0];

    expect(result).toBeInstanceOf(DocumentPreview);
    expect(result.tileSets["1"]).toBeInstanceOf(TileSet);
    expect(result.tileSets["1"]).toMatchObject({
      id: "1",
      url: "https://example.com/world-tileset-16px.png",
    });
    expect(result.tiles.tile_ezrr9kcs8i4nphv).toBeInstanceOf(Tile);
    expect(result.tiles.tile_ezrr9kcs8i4nphv).toMatchObject({
      id: "tile_ezrr9kcs8i4nphv",
      patternType: "NineSlice",
    });
    expect(result.tiles.tile_ezrr9kcs8i4nphv.tileSet).toBe(
      result.tileSets["1"],
    );
    expect(result.tiles.tile_ezrr9kcs8i4nphv.tileSet?.id).toBe("1");

    expect(room).toBeInstanceOf(Room);
    if (!(room instanceof Room)) {
      throw new Error("Expected room child to be a Room instance.");
    }
    expect(room).toMatchObject({
      id: "room_xv7x1c19ogiwimm",
      name: "New Room",
      x: 0,
      y: 0,
      width: 480,
      height: 240,
      customProperties: {
        useRain: true,
        "arbitrary room key": { intensity: 0.75 },
      },
    });

    expect(room.children.map((child) => child.id)).toEqual([
      "object_cua17u5ihexeova",
      "rect_ibtoef7i09c4q96",
    ]);

    const rectangle = room.children[1];
    expect(rectangle).toBeInstanceOf(Rectangle);
    expect(rectangle).toMatchObject({
      id: "rect_ibtoef7i09c4q96",
      x: 384,
      y: 80,
      width: 96,
      height: 160,
      customProperties: {
        solid: true,
        "arbitrary rectangle key": ["north", "south"],
      },
    });
    expect(rectangle).toBeInstanceOf(Rectangle);
    if (!(rectangle instanceof Rectangle)) {
      throw new Error("Expected room child to be a Rectangle instance.");
    }
    expect(rectangle.tile).toBe(result.tiles.tile_ezrr9kcs8i4nphv);
    expect(rectangle.tile?.id).toBe("tile_ezrr9kcs8i4nphv");

    const objectPlacement = room.children[0];
    expect(objectPlacement).toBeInstanceOf(ObjectPlacement);
    expect(objectPlacement).toMatchObject({
      id: "object_cua17u5ihexeova",
      objectTypeId: "ot_jl937pis0l821u6",
      variantId: "otv_ng9qawb5dlslw23",
      x: 128,
      y: 64,
      width: 16,
      height: 128,
      customProperties: {
        text: "Hello there from Spritedeck",
        width: "300",
        enabled: true,
      },
      events: [
        {
          requirements: [],
          disqualifiers: [],
          triggers: [
            {
              type: "Interact",
              events: [
                {
                  type: "Text Message",
                  text: {
                    en: "Hello there from Spritedeck!",
                  },
                  faceHero: "object_cua17u5ihexeova",
                },
              ],
            },
          ],
        },
      ],
    });
  });

  test("defaults omitted object custom properties to an empty object", () => {
    const objectPlacement = new ObjectPlacement({
      id: "object_without_custom_properties",
      type: "Object",
      objectType: "ot_default",
      x: 0,
      y: 0,
    });

    expect(objectPlacement.customProperties).toEqual({});
  });

  test("defaults omitted room and rectangle custom properties to empty objects", () => {
    const room = new Room(
      { id: "room_without_custom_properties", type: "Room" },
      { tiles: {} },
    );
    const rectangle = new Rectangle(
      {
        id: "rectangle_without_custom_properties",
        type: "Rectangle",
        x: 0,
        y: 0,
        w: 16,
        h: 16,
      },
      { tiles: {} },
    );

    expect(room.customProperties).toEqual({});
    expect(rectangle.customProperties).toEqual({});
  });

  test("leaves width and height undefined when omitted from object data", () => {
    const objectPlacement = new ObjectPlacement({
      id: "object_without_dimensions",
      type: "Object",
      objectType: "ot_default",
      x: 0,
      y: 0,
    });

    expect(objectPlacement.width).toBeUndefined();
    expect(objectPlacement.height).toBeUndefined();
  });

  test("supports an alternate API base URL", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    const client = createClient({
      projectId: "project id",
      publicToken: "public token",
      apiBaseUrl: "http://localhost:4001",
      fetch: fetchMock,
    });

    await client.fetchDocumentPreview({ documentId: "document/id" });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4001/document-preview/project%20id/document%2Fid?publicToken=public+token",
    );
  });

  test("throws a typed request error when the API responds with an error", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }));
    const client = createClient({
      projectId: "project",
      publicToken: "token",
      fetch: fetchMock,
    });

    await expect(
      client.fetchDocumentPreview({ documentId: "missing-document" }),
    ).rejects.toMatchObject({
      name: "SpritedeckRequestError",
      status: 404,
    });

    await expect(
      client.fetchDocumentPreview({ documentId: "missing-document" }),
    ).rejects.toBeInstanceOf(SpritedeckRequestError);
  });

  test("requires IDs and tokens to be non-empty strings", async () => {
    const invalidClient = createClient({
      projectId: "",
      publicToken: "token",
      fetch: vi.fn(),
    });

    await expect(
      invalidClient.fetchDocument({ documentId: "document" }),
    ).rejects.toThrow("`projectId` must be a non-empty string.");

    const client = createClient({
      projectId: "project",
      publicToken: "token",
      fetch: vi.fn(),
    });

    await expect(
      client.fetchDocumentPreview({ documentId: " " }),
    ).rejects.toThrow("`documentId` must be a non-empty string.");
  });

  test("loads iframe live-preview content without API credentials or a network request", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "https://spritedeck.com/editor",
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient({ fetch: fetchMock }).fetchDocument();

    expect(previewWindow.parent.postMessage).toHaveBeenCalledWith(
      { type: "Spritedeck_PreviewReady" },
      "*",
    );

    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: previewWindow.parent,
      data: {
        id: "iframe-document",
        name: "Iframe document",
        tileSets: {
          terrain: "https://images.spritedeck.com/terrain.png",
        },
      },
    });

    const document = await documentPromise;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(document).toBeInstanceOf(SpritedeckDocument);
    expect(document).toMatchObject({
      id: "iframe-document",
      name: "Iframe document",
    });
    expect(document.tileSets.terrain).toMatchObject({
      url: "https://images.spritedeck.com/terrain.png",
      originalSource: "https://images.spritedeck.com/terrain.png",
    });
    expect(previewWindow.listenerCount()).toBe(0);
  });

  test("loads iframe live-preview content when the referrer is the game's origin", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "http://localhost:5173/game",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();

    expect(previewWindow.parent.postMessage).toHaveBeenCalledExactlyOnceWith(
      { type: "Spritedeck_PreviewReady" },
      "*",
    );

    previewWindow.dispatchMessage({
      origin: "http://localhost:3000",
      source: previewWindow.parent,
      data: { name: "Local preview" },
    });

    await expect(documentPromise).resolves.toMatchObject({
      name: "Local preview",
    });
  });

  test("exposes the selected live-preview Room", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true&spritedeckPreview=true",
      referrer: "https://spritedeck.com/editor",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();

    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: previewWindow.parent,
      data: {
        name: "Room preview",
        children: [
          { id: "room-one", type: "Room", name: "One" },
          { id: "room-two", type: "Room", name: "Two" },
        ],
        preview: {
          selectedRoomId: "room-two",
        },
      },
    });

    const document = await documentPromise;
    const selectedRoom = document.getPreviewSelectedRoom();

    expect(document.getPreviewContext()).toEqual({
      selectedRoomId: "room-two",
    });
    expect(selectedRoom).toBeInstanceOf(Room);
    expect(selectedRoom).toBe(
      document.children.find((child) => child.id === "room-two"),
    );
    expect(document).not.toHaveProperty("preview");
  });

  test.each([
    ["a null selected Room", { selectedRoomId: null }],
    ["a missing preview namespace", undefined],
    [
      "unknown preview fields",
      { selectedRoomId: null, selectedMarkerId: "marker-one" },
    ],
  ])("supports %s", async (_description, preview) => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "https://spritedeck.com/editor",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();
    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: previewWindow.parent,
      data: {
        name: "Preview without a selected Room",
        ...(preview === undefined ? {} : { preview }),
      },
    });

    const document = await documentPromise;

    expect(document.getPreviewContext()).toEqual({ selectedRoomId: null });
    expect(document.getPreviewSelectedRoom()).toBeNull();
  });

  test("ignores iframe messages from untrusted origins and other windows", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();

    previewWindow.dispatchMessage({
      origin: "https://attacker.example",
      source: previewWindow.parent,
      data: { name: "Untrusted document" },
    });
    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: {},
      data: { name: "Wrong source" },
    });

    expect(previewWindow.listenerCount()).toBe(1);

    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: previewWindow.parent,
      data: {
        type: "Spritedeck_PreviewContent",
        data: { name: "Trusted document" },
      },
    });

    await expect(documentPromise).resolves.toMatchObject({
      name: "Trusted document",
    });
    expect(previewWindow.listenerCount()).toBe(0);
  });

  test("supports custom iframe live-preview origins", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "https://preview.example.com/editor",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient({
      livePreviewOrigins: ["https://preview.example.com"],
    }).fetchDocument();

    previewWindow.dispatchMessage({
      origin: "https://preview.example.com",
      source: previewWindow.parent,
      data: { name: "Custom preview host" },
    });

    await expect(documentPromise).resolves.toMatchObject({
      name: "Custom preview host",
    });
  });

  test("loads iframe live-preview content from the Spritedeck app", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "spritedeck://app/editor",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();

    expect(previewWindow.parent.postMessage).toHaveBeenCalledWith(
      { type: "Spritedeck_PreviewReady" },
      "*",
    );

    previewWindow.dispatchMessage({
      origin: "null",
      source: previewWindow.parent,
      data: { name: "Opaque preview" },
    });
    expect(previewWindow.listenerCount()).toBe(1);

    previewWindow.dispatchMessage({
      origin: "spritedeck://app",
      source: previewWindow.parent,
      data: { name: "Electron preview" },
    });

    await expect(documentPromise).resolves.toMatchObject({
      name: "Electron preview",
    });
  });

  test("rejects invalid typed iframe content and removes its listener", async () => {
    const previewWindow = createPreviewWindow({
      search: "?sd_sdk_livepreview=true",
      referrer: "https://spritedeck.com/editor",
    });
    vi.stubGlobal("window", previewWindow.window);

    const documentPromise = createClient().fetchDocument();

    previewWindow.dispatchMessage({
      origin: "https://spritedeck.com",
      source: previewWindow.parent,
      data: {
        type: "Spritedeck_PreviewContent",
        data: null,
      },
    });

    await expect(documentPromise).rejects.toBeInstanceOf(SpritedeckExportError);
    expect(previewWindow.listenerCount()).toBe(0);
  });

  test("uses the API when the iframe live-preview flag is not enabled", async () => {
    const previewWindow = createPreviewWindow({
      search: "",
      referrer: "https://spritedeck.com/editor",
    });
    const fetchMock = vi.fn(async () =>
      jsonResponse({ id: "api-document", name: "API document" }),
    );
    vi.stubGlobal("window", previewWindow.window);

    const document = await createClient({
      projectId: "project",
      publicToken: "token",
      fetch: fetchMock,
    }).fetchDocument({ documentId: "api-document" });

    expect(document.id).toBe("api-document");
    expect(document.getPreviewContext()).toBeNull();
    expect(document.getPreviewSelectedRoom()).toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(previewWindow.parent.postMessage).not.toHaveBeenCalled();
  });
});

describe("buildDocument", () => {
  const documentExport = {
    name: "Exported level",
    gameVariables: {
      hp: { type: "number", defaultValue: 10 },
    },
    tileSets: {
      terrain: "https://images.spritedeck.com/terrain.png",
    },
    tiles: {
      grass: {
        tileSet: "terrain",
        patternType: "Stamp",
      },
    },
    children: [
      {
        id: "grass_rect",
        type: "Rectangle",
        x: 0,
        y: 0,
        w: 16,
        h: 16,
        tile: "grass",
      },
    ],
    userData: {
      music: "forest-theme",
    },
  } as const;

  test("builds an exported document with local asset sources", () => {
    const document = buildDocument({
      documentJson: documentExport,
      assets: {
        terrain: "/assets/terrain.f4a21.png",
      },
    });

    expect(document).toBeInstanceOf(SpritedeckDocument);
    expect(document.tileSets.terrain).toMatchObject({
      id: "terrain",
      url: "/assets/terrain.f4a21.png",
      originalSource: "https://images.spritedeck.com/terrain.png",
    });
    expect(document.userData).toEqual({ music: "forest-theme" });
    expect(document.gameVariables).toEqual(documentExport.gameVariables);
    expect((document.children[0] as Rectangle).tile).toBe(document.tiles.grass);
  });

  test("passes stable asset metadata to a resolver", () => {
    const resolveAsset = vi.fn(() => "/local/terrain.png");

    buildDocument({ documentJson: documentExport, resolveAsset });

    expect(resolveAsset).toHaveBeenCalledWith({
      id: "terrain",
      type: "tileSet",
      originalSource: "https://images.spritedeck.com/terrain.png",
    });
  });

  test("does not fall back to remote sources for missing local assets", () => {
    expect(() => buildDocument({ documentJson: documentExport })).toThrow(
      SpritedeckAssetResolutionError,
    );
    expect(() => buildDocument({ documentJson: documentExport })).toThrow(
      'No local source was provided for tile set "terrain".',
    );
  });

  test("accepts the direct export shape without an ID or format version", () => {
    const document = buildDocument({
      documentJson: documentExport,
      assets: { terrain: "/terrain.png" },
    });

    expect(document.id).toBeUndefined();
    expect(document.name).toBe("Exported level");
  });

  test("rejects values that are not document objects", () => {
    expect(() => buildDocument({ documentJson: null, assets: {} })).toThrow(
      SpritedeckExportError,
    );
  });

  test("exposes an empty Game Variables map for exports without definitions", () => {
    const document = buildDocument({ documentJson: { name: "Older export" } });

    expect(document.gameVariables).toEqual({});
  });

  test("rejects Game Variable definitions without a default value", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          name: "Invalid export",
          gameVariables: { hp: { type: "number" } },
        },
      }),
    ).toThrow('game variable "hp" must have a type and default value.');
  });

  test("rejects broken tile references", () => {
    const invalidExport = {
      ...documentExport,
      children: [
        {
          id: "broken_rect",
          type: "Rectangle",
          x: 0,
          y: 0,
          w: 16,
          h: 16,
          tile: "missing",
        },
      ],
    };

    expect(() =>
      buildDocument({
        documentJson: invalidExport,
        assets: { terrain: "/terrain.png" },
      }),
    ).toThrow(
      'Invalid Spritedeck export: rectangle "broken_rect" references missing tile "missing".',
    );
  });

  test("accepts a Rectangle with a null tile", () => {
    const exportWithUntiledRectangle = {
      ...documentExport,
      children: [
        {
          id: "untiled_rect",
          type: "Rectangle" as const,
          x: 0,
          y: 0,
          w: 16,
          h: 16,
          tile: null,
        },
      ],
    };

    const document = buildDocument({
      documentJson: exportWithUntiledRectangle,
      assets: { terrain: "/terrain.png" },
    });

    const rectangle = document.children[0] as Rectangle;
    expect(rectangle.tile).toBeUndefined();
    expect(rectangle.getRenderData()).toEqual([]);
  });

  test.each([
    { tile: "grass", expectedBackground: undefined },
    { tile: null, expectedBackground: "#ffffff" },
  ])(
    "exposes a Rectangle background only without an assigned tile ($tile)",
    ({ tile, expectedBackground }) => {
      const document = buildDocument({
        documentJson: {
          ...documentExport,
          children: [
            { ...documentExport.children[0], tile, background: "#ffffff" },
          ],
        },
        assets: { terrain: "/terrain.png" },
      });

      const rectangle = document.getRenderPlan()[0].entity as Rectangle;
      expect(rectangle.background).toBe(expectedBackground);
    },
  );

  test("rejects broken Object Type variant tile references", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          ...documentExport,
          objectTypes: {
            hero: {
              name: "Hero",
              width: 16,
              height: 16,
              variants: {
                default: { name: "Default", tile: "missing" },
              },
            },
          },
        },
        assets: { terrain: "/terrain.png" },
      }),
    ).toThrow(
      'Invalid Spritedeck export: variant "default" on object type "hero" references missing tile "missing".',
    );
  });
});

describe("Object Types", () => {
  test("hydrates Object Types, variants, and Object placements for rendering", () => {
    const document = new SpritedeckDocument({
      name: "Object Type document",
      tileSets: { characters: "/characters.png" },
      tiles: {
        hero: {
          tileSet: "characters",
          patternType: "Stamp",
          frames: [{ layers: [{ solo: [0, 0, 8, 8] }] }],
        },
      },
      objectTypes: {
        hero: {
          name: "Hero",
          description: "The player character",
          width: 16,
          height: 8,
          canResizeX: false,
          canResizeY: false,
          emptyTileBackgroundColor: "rgba(255, 0, 0, 1)",
          customProperties: { speed: { name: "Speed" } },
          variants: {
            default: {
              name: "Default",
              tile: "hero",
              tileOriginX: 3,
              tileOriginY: 4,
              canResizeX: false,
              canResizeY: false,
            },
          },
        },
      },
      children: [
        {
          id: "player",
          type: "Object",
          objectType: "hero",
          variant: "default",
          x: 100,
          y: 200,
        },
      ],
    });
    document.tileSets.characters.image = testTileSetImage;

    const objectType = document.objectTypes.hero;
    const variant = objectType.variants.default;
    const placement = document.children[0] as ObjectPlacement;

    expect(objectType).toBeInstanceOf(ObjectType);
    expect(objectType).toMatchObject({
      id: "hero",
      name: "Hero",
      description: "The player character",
      width: 16,
      height: 8,
      emptyTileBackgroundColor: "rgba(255, 0, 0, 1)",
      customProperties: { speed: { name: "Speed" } },
    });
    expect(variant).toBeInstanceOf(ObjectTypeVariant);
    expect(variant).toMatchObject({
      id: "default",
      name: "Default",
      tileOriginX: 3,
      tileOriginY: 4,
    });
    expect(variant.tile).toBe(document.tiles.hero);
    expect(placement.objectType).toBe(objectType);
    expect(placement.variant).toBe(variant);
    expect(placement.getRenderData()).toEqual([
      {
        ...createExpectedInstruction(
          [0, 0, 8, 8],
          [
            [97, 196, 8, 8],
            [105, 196, 8, 8],
          ],
        ),
        imageUrl: "/characters.png",
      },
    ]);
    expect(document.getRenderPlan()[0]).toMatchObject({
      entity: { id: "player" },
      renderData: [
        {
          source: [0, 0, 8, 8],
          dests: [
            [97, 196, 8, 8],
            [105, 196, 8, 8],
          ],
        },
      ],
    });
  });

  test("emits a solid fill only when an Object has no tile assigned", () => {
    const document = new SpritedeckDocument({
      name: "Object fill document",
      objectTypes: {
        battle: {
          name: "Battle Space",
          width: 16,
          height: 16,
          emptyTileBackgroundColor: "rgba(255, 0, 0, 1)",
          variants: {
            default: { name: "Default", tile: null },
            missingTile: { name: "Missing tile", tile: "missing-tile" },
          },
        },
      },
      children: [
        {
          id: "battle",
          type: "Object",
          objectType: "battle",
          variant: "default",
          x: 192,
          y: 96,
          w: 24,
        },
        {
          id: "missing-tile",
          type: "Object",
          objectType: "battle",
          variant: "missingTile",
          x: 0,
          y: 0,
        },
      ],
    });
    const [missingTile, battle] = document.children as ObjectPlacement[];
    const renderData = [
      { color: "rgba(255, 0, 0, 1)", dests: [[192, 96, 24, 16]] },
    ];
    const frames = [{ duration: DEFAULT_TILE_FRAME_DURATION, renderData }];

    expect(battle.getRenderData()).toEqual(renderData);
    expect(document.getRenderPlan()).toContainEqual(
      expect.objectContaining({ entity: battle, renderData, frames }),
    );
    expect(missingTile.getRenderFrames()).toEqual([]);
  });

  test("keeps unresolved legacy Object references usable", () => {
    const placement = new ObjectPlacement({
      id: "legacy-object",
      type: "Object",
      objectType: "missing",
      variant: "missing",
      x: 0,
      y: 0,
    });

    expect(placement.objectType).toBeUndefined();
    expect(placement.variant).toBeUndefined();
    expect(placement.getRenderData()).toEqual([]);
  });

  test("hydrates component definitions and Object Type components", () => {
    const document = buildDocument({
      documentJson: {
        name: "Component document",
        componentDefinitions: {
          keyboardMovement: {
            name: "Keyboard Movement",
            fields: {
              key: { name: "Key", type: "string" },
              held: { name: "Key State", type: "string" },
              movementX: { name: "Movement X", type: "number" },
              acceleration: { name: "Acceleration", type: "number" },
            },
          },
        },
        objectTypes: {
          hero: {
            name: "Hero",
            width: 64,
            height: 64,
            components: {
              keyboardMovement: [
                {
                  criterion: { type: "always" },
                  values: [
                    {
                      key: "right",
                      held: "held",
                      movementX: 100,
                      acceleration: 100,
                    },
                    {
                      key: "left",
                      held: "held",
                      movementX: -100,
                      acceleration: 100,
                    },
                  ],
                },
                {
                  criterion: { type: "when-state", state: "running" },
                  values: [],
                },
              ],
            },
          },
        },
      },
      assets: {},
    });

    const definition = document.componentDefinitions.keyboardMovement;
    const components = document.objectTypes.hero.components.keyboardMovement;

    expect(definition).toBeInstanceOf(ComponentDefinition);
    expect(definition).toMatchObject({
      id: "keyboardMovement",
      name: "Keyboard Movement",
      fields: {
        key: { name: "Key", type: "string" },
        acceleration: { name: "Acceleration", type: "number" },
      },
    });
    expect(components).toHaveLength(2);
    expect(components[0]).toBeInstanceOf(ObjectTypeComponent);
    expect(components[0]).toMatchObject({
      definitionId: "keyboardMovement",
      criterion: { type: "always" },
      values: [
        {
          key: "right",
          held: "held",
          movementX: 100,
          acceleration: 100,
        },
        {
          key: "left",
          held: "held",
          movementX: -100,
          acceleration: 100,
        },
      ],
    });
    expect(components[0].definition).toBe(definition);
    expect(components[1]).toMatchObject({
      criterion: { type: "when-state", state: "running" },
      values: [],
    });
    expect(document.getRenderPlan()).toEqual([]);
  });

  test("defaults component collections to empty objects", () => {
    const document = new SpritedeckDocument({ name: "No components" });
    const objectType = new ObjectType(
      "hero",
      { name: "Hero", width: 16, height: 16 },
      {},
    );

    expect(document.componentDefinitions).toEqual({});
    expect(objectType.components).toEqual({});
  });

  test("rejects Object Type components with missing definitions", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          name: "Invalid components",
          objectTypes: {
            hero: {
              name: "Hero",
              width: 16,
              height: 16,
              components: {
                input: [
                  { criterion: { type: "always" }, values: [{ key: "R" }] },
                ],
              },
            },
          },
        },
        assets: {},
      }),
    ).toThrow(
      'Invalid Spritedeck export: object type "hero" references missing component definition "input".',
    );
  });

  test("rejects malformed Object Type component entries", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          name: "Invalid component entry",
          componentDefinitions: {
            input: { name: "Input", fields: {} },
          },
          objectTypes: {
            hero: {
              name: "Hero",
              width: 16,
              height: 16,
              components: {
                input: [{ criterion: {}, values: [] }],
              },
            },
          },
        },
        assets: {},
      }),
    ).toThrow(
      'Invalid Spritedeck export: component "input" on object type "hero" must have a typed criterion and values array containing objects.',
    );
  });

  test("rejects the legacy single-object component values shape", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          name: "Legacy component values",
          componentDefinitions: {
            input: { name: "Input", fields: {} },
          },
          objectTypes: {
            hero: {
              name: "Hero",
              width: 16,
              height: 16,
              components: {
                input: [
                  { criterion: { type: "always" }, values: { key: "R" } },
                ],
              },
            },
          },
        },
        assets: {},
      }),
    ).toThrow(
      'Invalid Spritedeck export: component "input" on object type "hero" must have a typed criterion and values array containing objects.',
    );
  });

  test("rejects invalid entries in component values arrays", () => {
    expect(() =>
      buildDocument({
        documentJson: {
          name: "Invalid component value set",
          componentDefinitions: {
            input: { name: "Input", fields: {} },
          },
          objectTypes: {
            hero: {
              name: "Hero",
              width: 16,
              height: 16,
              components: {
                input: [{ criterion: { type: "always" }, values: ["invalid"] }],
              },
            },
          },
        },
        assets: {},
      }),
    ).toThrow(
      'Invalid Spritedeck export: component "input" on object type "hero" must have a typed criterion and values array containing objects.',
    );
  });
});

describe("DocumentPreview#loadAssets", () => {
  test("loads every tile set image and attaches it to the tile set", async () => {
    const createdImages: FakeImage[] = [];
    vi.stubGlobal(
      "Image",
      class extends FakeImage {
        constructor() {
          super();
          createdImages.push(this);
        }
      },
    );
    const preview = new DocumentPreview({
      id: "doc_with_assets",
      name: "Document with assets",
      tileSets: {
        terrain: "https://example.com/terrain.png",
        props: "https://example.com/props.png",
      },
    });

    const loadPromise = preview.loadAssets();

    expect(createdImages.map((image) => image.src)).toEqual([
      "https://example.com/terrain.png",
      "https://example.com/props.png",
    ]);

    createdImages.forEach((image) => image.completeLoad());
    await loadPromise;

    expect(preview.tileSets.terrain.image).toBe(createdImages[0]);
    expect(preview.tileSets.props.image).toBe(createdImages[1]);
  });

  test("rejects when a tile set image fails to load", async () => {
    const createdImages: FakeImage[] = [];
    vi.stubGlobal(
      "Image",
      class extends FakeImage {
        constructor() {
          super();
          createdImages.push(this);
        }
      },
    );
    const preview = new DocumentPreview({
      id: "doc_with_missing_asset",
      name: "Document with missing asset",
      tileSets: {
        missing: "https://example.com/missing.png",
      },
    });

    const loadPromise = preview.loadAssets();

    createdImages[0].failLoad();
    await expect(loadPromise).rejects.toThrow(
      "Failed to load tile set image: https://example.com/missing.png",
    );
  });
});

describe("Rectangle#getRenderData", () => {
  test("returns grouped tiled instructions for Stamp tiles", () => {
    const rectangle = createTiledRectangle({
      patternType: "Stamp",
      layer: { m: [0, 0, 16, 16] },
      rectangle: { x: 384, y: 80, w: 40, h: 32 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction(
        [0, 0, 16, 16],
        [
          [384, 80, 16, 16],
          [400, 80, 16, 16],
          [384, 96, 16, 16],
          [400, 96, 16, 16],
        ],
      ),
      createExpectedInstruction(
        [0, 0, 8, 16],
        [
          [416, 80, 8, 16],
          [416, 96, 8, 16],
        ],
      ),
    ]);
  });

  test("returns grouped tiled destination regions for NineSlice tiles", () => {
    const rectangle = createTiledRectangle({
      patternType: "NineSlice",
      layer: createNineSliceLayer(),
      rectangle: { x: 384, y: 80, w: 64, h: 48 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction([0, 0, 16, 16], [[384, 80, 16, 16]]),
      createExpectedInstruction(
        [16, 0, 16, 16],
        [
          [400, 80, 16, 16],
          [416, 80, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 0, 16, 16], [[432, 80, 16, 16]]),
      createExpectedInstruction([0, 16, 16, 16], [[384, 96, 16, 16]]),
      createExpectedInstruction(
        [16, 16, 16, 16],
        [
          [400, 96, 16, 16],
          [416, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 16, 16, 16], [[432, 96, 16, 16]]),
      createExpectedInstruction([0, 32, 16, 16], [[384, 112, 16, 16]]),
      createExpectedInstruction(
        [16, 32, 16, 16],
        [
          [400, 112, 16, 16],
          [416, 112, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 32, 16, 16], [[432, 112, 16, 16]]),
    ]);
  });

  test("returns one group per repeated NineSlice source", () => {
    const rectangle = createTiledRectangle({
      patternType: "NineSlice",
      layer: createNineSliceLayer(),
      rectangle: { x: 384, y: 80, w: 64, h: 48 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction([0, 0, 16, 16], [[384, 80, 16, 16]]),
      createExpectedInstruction(
        [16, 0, 16, 16],
        [
          [400, 80, 16, 16],
          [416, 80, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 0, 16, 16], [[432, 80, 16, 16]]),
      createExpectedInstruction([0, 16, 16, 16], [[384, 96, 16, 16]]),
      createExpectedInstruction(
        [16, 16, 16, 16],
        [
          [400, 96, 16, 16],
          [416, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 16, 16, 16], [[432, 96, 16, 16]]),
      createExpectedInstruction([0, 32, 16, 16], [[384, 112, 16, 16]]),
      createExpectedInstruction(
        [16, 32, 16, 16],
        [
          [400, 112, 16, 16],
          [416, 112, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 32, 16, 16], [[432, 112, 16, 16]]),
    ]);
  });

  test("keeps cropped edge tiles in separate groups", () => {
    const rectangle = createTiledRectangle({
      patternType: "Stamp",
      layer: { m: [0, 0, 16, 16] },
      rectangle: { x: 384, y: 80, w: 40, h: 32 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction(
        [0, 0, 16, 16],
        [
          [384, 80, 16, 16],
          [400, 80, 16, 16],
          [384, 96, 16, 16],
          [400, 96, 16, 16],
        ],
      ),
      createExpectedInstruction(
        [0, 0, 8, 16],
        [
          [416, 80, 8, 16],
          [416, 96, 8, 16],
        ],
      ),
    ]);
  });

  test("returns top, middle, and bottom regions for VerticalThree tiles", () => {
    const rectangle = createTiledRectangle({
      patternType: "VerticalThree",
      layer: {
        tl: [0, 0, 16, 16],
        l: [0, 16, 16, 16],
        bl: [0, 32, 16, 16],
      },
      rectangle: { x: 384, y: 80, w: 40, h: 48 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction(
        [0, 0, 16, 16],
        [
          [384, 80, 16, 16],
          [400, 80, 16, 16],
        ],
      ),
      createExpectedInstruction([0, 0, 8, 16], [[416, 80, 8, 16]]),
      createExpectedInstruction(
        [0, 16, 16, 16],
        [
          [384, 96, 16, 16],
          [400, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([0, 16, 8, 16], [[416, 96, 8, 16]]),
      createExpectedInstruction(
        [0, 32, 16, 16],
        [
          [384, 112, 16, 16],
          [400, 112, 16, 16],
        ],
      ),
      createExpectedInstruction([0, 32, 8, 16], [[416, 112, 8, 16]]),
    ]);
  });

  test("returns left, middle, and right regions for HorizontalThree tiles", () => {
    const rectangle = createTiledRectangle({
      patternType: "HorizontalThree",
      layer: {
        tl: [0, 0, 16, 16],
        tm: [16, 0, 16, 16],
        tr: [32, 0, 16, 16],
      },
      rectangle: { x: 384, y: 80, w: 48, h: 40 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction(
        [0, 0, 16, 16],
        [
          [384, 80, 16, 16],
          [384, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([0, 0, 16, 8], [[384, 112, 16, 8]]),
      createExpectedInstruction(
        [16, 0, 16, 16],
        [
          [400, 80, 16, 16],
          [400, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([16, 0, 16, 8], [[400, 112, 16, 8]]),
      createExpectedInstruction(
        [32, 0, 16, 16],
        [
          [416, 80, 16, 16],
          [416, 96, 16, 16],
        ],
      ),
      createExpectedInstruction([32, 0, 16, 8], [[416, 112, 16, 8]]),
    ]);
  });

  test.each([
    {
      name: "solo for a single tile",
      rectangle: { x: 384, y: 80, w: 16, h: 16 },
      sources: [[80, 16, 16, 16]],
    },
    {
      name: "horizontal three for a one-tile-high strip",
      rectangle: { x: 384, y: 80, w: 48, h: 16 },
      sources: [
        [80, 0, 16, 16],
        [96, 0, 16, 16],
        [112, 0, 16, 16],
      ],
    },
    {
      name: "vertical three for a one-tile-wide strip",
      rectangle: { x: 384, y: 80, w: 16, h: 48 },
      sources: [
        [128, 0, 16, 16],
        [128, 16, 16, 16],
        [128, 32, 16, 16],
      ],
    },
    {
      name: "nine-slice for a larger rectangle",
      rectangle: { x: 384, y: 80, w: 48, h: 48 },
      sources: [
        [0, 0, 16, 16],
        [16, 0, 16, 16],
        [32, 0, 16, 16],
        [0, 16, 16, 16],
        [16, 16, 16, 16],
        [32, 16, 16, 16],
        [0, 32, 16, 16],
        [16, 32, 16, 16],
        [32, 32, 16, 16],
      ],
    },
  ])("renders Adaptive tiles using $name", ({ rectangle, sources }) => {
    const adaptiveRectangle = createTiledRectangle({
      patternType: "Adaptive",
      layer: createAdaptiveLayer(),
      rectangle,
    });

    expect(
      adaptiveRectangle.getRenderData().map(({ source }) => source),
    ).toEqual(sources);
  });

  test("repeats a solo-only Adaptive tile across the rectangle like Stamp", () => {
    const rectangle = createTiledRectangle({
      patternType: "Adaptive",
      layer: { solo: [80, 16, 16, 16] },
      rectangle: { x: 384, y: 80, w: 40, h: 32 },
    });

    expect(rectangle.getRenderData()).toEqual([
      createExpectedInstruction(
        [80, 16, 16, 16],
        [
          [384, 80, 16, 16],
          [400, 80, 16, 16],
          [384, 96, 16, 16],
          [400, 96, 16, 16],
        ],
      ),
      createExpectedInstruction(
        [80, 16, 8, 16],
        [
          [416, 80, 8, 16],
          [416, 96, 8, 16],
        ],
      ),
    ]);
  });

  test("returns no instructions when a rectangle has no tile", () => {
    const rectangle = new Rectangle(
      {
        id: "rect_without_tile",
        type: "Rectangle",
        x: 384,
        y: 80,
        w: 96,
        h: 160,
      },
      { tiles: {} },
    );

    expect(rectangle.getRenderData()).toEqual([]);
  });
});

describe("tile animation", () => {
  test("normalizes modern animation frames and defaults playback and duration", () => {
    const tile = new Tile(
      "animated",
      {
        tileSet: "terrain",
        patternType: "Stamp",
        frames: [
          { delayAfter: 120, layers: [{ solo: [0, 0, 8, 8] }] },
          { layers: [{ solo: [8, 0, 8, 8] }] },
        ],
      },
      {},
    );

    expect(tile.animation).toEqual({
      playback: "loop",
      totalDuration: 120 + DEFAULT_TILE_FRAME_DURATION,
      frames: [
        { duration: 120, layers: [{ solo: [0, 0, 8, 8] }] },
        {
          duration: DEFAULT_TILE_FRAME_DURATION,
          layers: [{ solo: [8, 0, 8, 8] }],
        },
      ],
    });
  });

  test("collapses legacy pattern pieces into one normalized frame", () => {
    const tile = new Tile(
      "legacy-nine-slice",
      {
        tileSet: "terrain",
        patternType: "NineSlice",
        frames: [
          { x: 0, y: 0, w: 8, h: 8 },
          { x: 8, y: 0, w: 8, h: 8 },
          { x: 16, y: 0, w: 8, h: 8 },
          { x: 0, y: 8, w: 8, h: 8 },
          { x: 8, y: 8, w: 8, h: 8 },
          { x: 16, y: 8, w: 8, h: 8 },
          { x: 0, y: 16, w: 8, h: 8 },
          { x: 8, y: 16, w: 8, h: 8 },
          { x: 16, y: 16, w: 8, h: 8 },
        ],
      },
      {},
    );

    expect(tile.animation.frames).toHaveLength(1);
    expect(tile.animation.frames[0]?.layers[0]).toEqual({
      tl: [0, 0, 8, 8],
      tm: [8, 0, 8, 8],
      tr: [16, 0, 8, 8],
      l: [0, 8, 8, 8],
      m: [8, 8, 8, 8],
      r: [16, 8, 8, 8],
      bl: [0, 16, 8, 8],
      bm: [8, 16, 8, 8],
      br: [16, 16, 8, 8],
    });
  });

  test("renders every frame and exposes the first frame through the render plan", () => {
    const document = new SpritedeckDocument({
      name: "Animated",
      tileSets: { terrain: "/terrain.png" },
      tiles: {
        water: {
          tileSet: "terrain",
          patternType: "Stamp",
          frames: [
            { delayAfter: 100, layers: [{ solo: [0, 0, 8, 8] }] },
            { delayAfter: 150, layers: [{ solo: [8, 0, 8, 8] }] },
          ],
        },
      },
      children: [
        {
          id: "water",
          type: "Rectangle",
          x: 10,
          y: 20,
          w: 8,
          h: 8,
          tile: "water",
        },
      ],
    });
    document.tileSets.terrain.image = testTileSetImage;
    const rectangle = document.children[0] as Rectangle;
    const frames = rectangle.getRenderFrames();

    expect(frames).toMatchObject([
      {
        duration: 100,
        renderData: [{ source: [0, 0, 8, 8], dests: [[10, 20, 8, 8]] }],
      },
      {
        duration: 150,
        renderData: [{ source: [8, 0, 8, 8], dests: [[10, 20, 8, 8]] }],
      },
    ]);

    const planItem = document.getRenderPlan()[0];
    expect(planItem?.phase).toBe("layer");
    if (planItem?.phase === "layer") {
      expect(planItem.frames).toHaveLength(2);
      expect(planItem.renderData).toBe(planItem.frames[0]?.renderData);
    }
  });

  test("renders all layers in each frame without grouping across them", () => {
    const tileSet = new TileSet("terrain", "/terrain.png");
    tileSet.image = testTileSetImage;
    const tile = new Tile(
      "layered",
      {
        tileSet: "terrain",
        patternType: "Stamp",
        frames: [
          {
            layers: [{ solo: [0, 0, 8, 8] }, { solo: [0, 0, 8, 8] }],
          },
        ],
      },
      { terrain: tileSet },
    );
    const rectangle = new Rectangle(
      {
        id: "layered",
        type: "Rectangle",
        x: 0,
        y: 0,
        w: 8,
        h: 8,
        tile: tile.id,
      },
      { tiles: { [tile.id]: tile } },
    );

    expect(rectangle.getRenderFrames()[0]?.renderData).toHaveLength(2);
  });
});

describe("getFrameIndexAt", () => {
  const frames = [{ duration: 100 }, { duration: 200 }];

  test.each([
    [0, 0],
    [99, 0],
    [100, 1],
    [299, 1],
    [300, 0],
    [400, 1],
    [-1, 1],
  ])("at %sms selects frame %s", (timeMs, expectedIndex) => {
    expect(getFrameIndexAt(frames, timeMs)).toBe(expectedIndex);
  });

  test("handles empty, singleton, and invalid-duration lists", () => {
    expect(getFrameIndexAt([], 0)).toBe(-1);
    expect(getFrameIndexAt([{ duration: 0 }], 500)).toBe(0);
    expect(getFrameIndexAt([{ duration: 0 }, { duration: 100 }], 200)).toBe(1);
  });
});

describe("connected Rectangle 47-slot autotiling", () => {
  test("maps all 256 masks to exactly the 47 Spritedeck slots", () => {
    const resolvedSlots = new Set(
      Array.from({ length: 256 }, (_, mask) => getAdaptiveTileSlot(mask)),
    );

    expect([...resolvedSlots].sort()).toEqual(
      [
        "bl",
        "bl_ne",
        "bm",
        "bm_ne",
        "bm_nw",
        "bm_nw_ne",
        "br",
        "br_nw",
        "h3l",
        "h3m",
        "h3r",
        "l",
        "l_ne",
        "l_ne_se",
        "l_se",
        "m",
        "m_ne",
        "m_ne_se",
        "m_ne_se_sw",
        "m_ne_sw",
        "m_nw",
        "m_nw_ne",
        "m_nw_ne_se",
        "m_nw_ne_se_sw",
        "m_nw_ne_sw",
        "m_nw_se",
        "m_nw_se_sw",
        "m_nw_sw",
        "m_se",
        "m_se_sw",
        "m_sw",
        "r",
        "r_nw",
        "r_nw_sw",
        "r_sw",
        "solo",
        "tl",
        "tl_se",
        "tm",
        "tm_se",
        "tm_se_sw",
        "tm_sw",
        "tr",
        "tr_sw",
        "v3b",
        "v3m",
        "v3t",
      ].sort(),
    );
    expect(getAdaptiveTileSlot(255)).toBe("m");
    expect(getAdaptiveTileSlot(253)).toBe("m_ne");
    expect(getAdaptiveTileSlot(84)).toBe("tm_se_sw");
    expect(getAdaptiveTileSlot(85)).toBe("m_nw_ne_se_sw");
  });

  test("joins an L shape and returns to per-Rectangle rendering when separated", () => {
    const layer = create47SlotLayer();
    const document = createConnectedAutotileDocument(layer, [
      connectedRectangleData("top", 0, 0, 32, 16),
      connectedRectangleData("bottom", 0, 16, 16, 16),
    ]);

    expect(renderSourcesFor(document, "top")).toEqual([layer.tl_se, layer.h3r]);
    expect(renderSourcesFor(document, "bottom")).toEqual([layer.v3b]);

    const separated = createConnectedAutotileDocument(layer, [
      connectedRectangleData("top", 0, 0, 32, 16),
      connectedRectangleData("bottom", 0, 32, 16, 16),
    ]);
    expect(renderSourcesFor(separated, "top")).toEqual([layer.h3l, layer.h3r]);
    expect(renderSourcesFor(separated, "bottom")).toEqual([layer.solo]);
  });

  test("does not connect corner-only or differently aligned Rectangles", () => {
    const layer = create47SlotLayer();
    const cornerOnly = createConnectedAutotileDocument(layer, [
      connectedRectangleData("a", 0, 0, 16, 16),
      connectedRectangleData("b", 16, 16, 16, 16),
    ]);
    const misaligned = createConnectedAutotileDocument(layer, [
      connectedRectangleData("a", 0, 0, 16, 16),
      connectedRectangleData("b", 16, 8, 16, 16),
    ]);

    expect(renderSourcesFor(cornerOnly, "a")).toEqual([layer.solo]);
    expect(renderSourcesFor(cornerOnly, "b")).toEqual([layer.solo]);
    expect(renderSourcesFor(misaligned, "a")).toEqual([layer.solo]);
    expect(renderSourcesFor(misaligned, "b")).toEqual([layer.solo]);
  });

  test("paints an overlapped cell once on the frontmost Rectangle", () => {
    const layer = create47SlotLayer();
    const document = createConnectedAutotileDocument(layer, [
      connectedRectangleData("front", 0, 0, 16, 16),
      connectedRectangleData("back", 0, 0, 16, 16),
    ]);

    expect(renderSourcesFor(document, "back")).toEqual([]);
    expect(renderSourcesFor(document, "front")).toEqual([layer.solo]);
    expect(
      document
        .getRenderPlan()
        .filter((item) => item.phase === "layer")
        .flatMap((item) => item.renderData)
        .flatMap((item) => ("dests" in item ? item.dests : [])),
    ).toHaveLength(1);
  });

  test("falls back from a missing exact slot to its base slot", () => {
    const layer = create47SlotLayer();
    delete layer.tl_se;
    const document = createConnectedAutotileDocument(layer, [
      connectedRectangleData("top", 0, 0, 32, 16),
      connectedRectangleData("bottom", 0, 16, 16, 16),
    ]);

    expect(renderSourcesFor(document, "top")).toEqual([layer.tl, layer.h3r]);
    expect(renderSourcesFor(document, "bottom")).toEqual([layer.v3b]);
  });

  test("falls back the whole group when an exact and base slot are missing", () => {
    const layer = create47SlotLayer();
    delete layer.tl_se;
    delete layer.tl;
    const document = createConnectedAutotileDocument(layer, [
      connectedRectangleData("top", 0, 0, 32, 16),
      connectedRectangleData("bottom", 0, 16, 16, 16),
    ]);

    expect(renderSourcesFor(document, "top")).toEqual([layer.h3l, layer.h3r]);
    expect(renderSourcesFor(document, "bottom")).toEqual([layer.solo]);
  });

  test("keeps older exports without the opt-in flag on the existing renderer", () => {
    const layer = create47SlotLayer();
    const document = createConnectedAutotileDocument(layer, [
      {
        ...connectedRectangleData("top", 0, 0, 32, 16),
        autoTileWithNeighbors: undefined,
      },
      {
        ...connectedRectangleData("bottom", 0, 16, 16, 16),
        autoTileWithNeighbors: undefined,
      },
    ]);

    expect((document.children[0] as Rectangle).autoTileWithNeighbors).toBe(
      false,
    );
    expect(renderSourcesFor(document, "top")).toEqual([layer.h3l, layer.h3r]);
    expect(renderSourcesFor(document, "bottom")).toEqual([layer.solo]);
  });

  test("resolves document-root and Room groups separately", () => {
    const layer = create47SlotLayer();
    const document = createConnectedAutotileDocument(layer, [
      connectedRectangleData("root", 0, 0, 16, 16),
      {
        id: "room",
        type: "Room",
        children: [connectedRectangleData("room-child", 16, 0, 16, 16)],
      },
    ]);

    expect(renderSourcesFor(document, "root")).toEqual([layer.solo]);
    expect(renderSourcesFor(document, "room-child")).toEqual([layer.solo]);
  });
});

describe("SpritedeckDocument child order", () => {
  test("hydrates document and Room children in back-to-front draw order without mutating input", () => {
    const children = [
      rectangleData("character"),
      {
        id: "room",
        type: "Room" as const,
        children: [rectangleData("ground"), rectangleData("sky")],
      },
    ];

    const document = new SpritedeckDocument({
      name: "Draw order",
      children,
    });

    expect(document.children.map((child) => child.id)).toEqual([
      "room",
      "character",
    ]);
    expect(
      (document.children[0] as Room).children.map((child) => child.id),
    ).toEqual(["sky", "ground"]);
    expect(children.map((child) => child.id)).toEqual(["character", "room"]);
    expect(children[1].children?.map((child) => child.id)).toEqual([
      "ground",
      "sky",
    ]);
  });
});

describe("SpritedeckDocument#getRenderPlan", () => {
  test("renders visible layers bottom-to-top across document and Room children", () => {
    const document = new SpritedeckDocument({
      name: "Layered document",
      layers: [
        { id: "top", name: "Top", isVisible: true },
        { id: "default", name: "Default Layer", isVisible: true },
        { id: "hidden", name: "Hidden", isVisible: false },
        { id: "bottom", name: "Bottom", isVisible: true },
      ],
      markers: [{ id: "marker" }],
      children: [
        rectangleData("document-top-1", "top"),
        rectangleData("document-bottom", "bottom"),
        rectangleData("document-top-2", "top"),
        rectangleData("document-hidden", "hidden"),
        {
          id: "room-1",
          type: "Room",
          children: [
            rectangleData("room-1-top-1", "top"),
            rectangleData("room-1-bottom", "bottom"),
            rectangleData("room-1-top-2", "top"),
          ],
        },
        {
          id: "room-2",
          type: "Room",
          children: [rectangleData("room-2-top", "top")],
        },
      ],
    });

    expect(
      document
        .getRenderPlan()
        .map((item) => [
          item.phase,
          "id" in item.entity
            ? item.entity.id
            : (item.entity as { id?: string }).id,
        ]),
    ).toEqual([
      ["layer", "document-bottom"],
      ["layer", "room-1-bottom"],
      ["layer", "document-top-2"],
      ["layer", "document-top-1"],
      ["layer", "room-2-top"],
      ["layer", "room-1-top-2"],
      ["layer", "room-1-top-1"],
      ["room", "room-2"],
      ["room", "room-1"],
      ["marker", "marker"],
    ]);
  });

  test("assigns missing and invalid layer IDs to the named default layer", () => {
    const document = new SpritedeckDocument({
      name: "Fallback layers",
      layers: [
        { id: "top", name: "Objects Above Default" },
        { id: "default", name: "Default Layer" },
        { id: "bottom", name: "Background" },
      ],
      children: [
        rectangleData("missing-layer"),
        rectangleData("invalid-layer", "does-not-exist"),
      ],
    });

    const layerItems = document
      .getRenderPlan()
      .filter((item) => item.phase === "layer");

    expect(layerItems.map((item) => item.entity.id)).toEqual([
      "invalid-layer",
      "missing-layer",
    ]);
    expect(layerItems.map((item) => item.layer.id)).toEqual([
      "default",
      "default",
    ]);
  });

  test("supports legacy documents through a synthetic default layer", () => {
    const document = new SpritedeckDocument({
      name: "Legacy",
      children: [rectangleData("legacy")],
    });

    expect(document.layers).toMatchObject([
      { id: "__default__", name: "Default Layer", isVisible: true },
    ]);
    expect(document.getRenderPlan()[0]).toMatchObject({
      phase: "layer",
      layer: { id: "__default__" },
      entity: { id: "legacy" },
    });
  });
});

describe("Stamp rendering", () => {
  test("renders Rectangle stamps relative to the Rectangle with clipped edges", () => {
    const document = new SpritedeckDocument({
      name: "Stamp document",
      tileSets: { terrain: "/terrain.png" },
      children: [
        {
          ...rectangleData("stamped"),
          x: 100,
          y: 200,
          stamps: [
            {
              tileSet: "terrain",
              source: { x: 8, y: 16, w: 8, h: 8 },
              w: 12,
              h: 10,
              positions: [{ x: 4, y: 6 }],
            },
          ],
        },
      ],
    });
    document.tileSets.terrain.image = testTileSetImage;
    const rectangle = document.children[0] as Rectangle;

    expect(rectangle.getRenderData()).toMatchObject([
      { source: [8, 16, 8, 8], dests: [[104, 206, 8, 8]] },
      { source: [8, 16, 4, 8], dests: [[112, 206, 4, 8]] },
      { source: [8, 16, 8, 2], dests: [[104, 214, 8, 2]] },
      { source: [8, 16, 4, 2], dests: [[112, 214, 4, 2]] },
    ]);
  });

  test("places Room stamps in the post-layer Room phase", () => {
    const document = new SpritedeckDocument({
      name: "Room stamp document",
      tileSets: { terrain: "/terrain.png" },
      children: [
        {
          id: "room",
          type: "Room",
          x: 20,
          y: 30,
          stamps: [
            {
              tileSet: "terrain",
              source: { x: 0, y: 0, w: 8, h: 8 },
              w: 8,
              h: 8,
              positions: [{ x: 2, y: 3 }],
            },
          ],
        },
      ],
    });
    document.tileSets.terrain.image = testTileSetImage;

    expect(document.getRenderPlan()).toMatchObject([
      {
        phase: "room",
        entity: { id: "room" },
        renderData: [{ source: [0, 0, 8, 8], dests: [[22, 33, 8, 8]] }],
      },
    ]);
  });
});

function rectangleData(id: string, layerId?: string) {
  return {
    id,
    type: "Rectangle" as const,
    layerId,
    x: 0,
    y: 0,
    w: 8,
    h: 8,
  };
}

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json" },
  });
}

function createPreviewWindow({
  search,
  referrer,
}: {
  search: string;
  referrer: string;
}) {
  const messageListeners = new Set<(event: MessageEvent<unknown>) => void>();
  const parent = {
    postMessage: vi.fn(),
  };
  const previewWindow = {
    parent,
    location: { search },
    document: { referrer },
    addEventListener(
      type: string,
      listener: (event: MessageEvent<unknown>) => void,
    ) {
      if (type === "message") {
        messageListeners.add(listener);
      }
    },
    removeEventListener(
      type: string,
      listener: (event: MessageEvent<unknown>) => void,
    ) {
      if (type === "message") {
        messageListeners.delete(listener);
      }
    },
  };

  return {
    window: previewWindow as unknown as Window & typeof globalThis,
    parent,
    dispatchMessage(event: { origin: string; source: unknown; data: unknown }) {
      for (const listener of messageListeners) {
        listener(event as MessageEvent<unknown>);
      }
    },
    listenerCount() {
      return messageListeners.size;
    },
  };
}

function createExpectedInstruction(
  source: [number, number, number, number],
  dests: [number, number, number, number][],
) {
  return {
    image: testTileSetImage,
    imageUrl: "https://example.com/world-tileset-16px.png",
    source,
    dests,
  };
}

function createTiledRectangle({
  patternType,
  layer,
  rectangle,
}: {
  patternType:
    | "NineSlice"
    | "Stamp"
    | "VerticalThree"
    | "HorizontalThree"
    | "Adaptive";
  layer: TestLayer;
  rectangle: { x: number; y: number; w: number; h: number };
}): Rectangle {
  const tileSet = new TileSet(
    "tile_set_test",
    "https://example.com/world-tileset-16px.png",
  );
  tileSet.image = testTileSetImage;

  const tile = new Tile(
    "tile_test",
    {
      tileSet: "tile_set_test",
      patternType,
      frames: [
        {
          delayAfter: 200,
          layers: [layer],
        },
      ],
    },
    {
      tile_set_test: tileSet,
    },
  );

  return new Rectangle(
    {
      id: "rect_test",
      type: "Rectangle",
      tile: tile.id,
      ...rectangle,
    },
    { tiles: { [tile.id]: tile } },
  );
}

function createNineSliceLayer(): TestLayer {
  return {
    tl: [0, 0, 16, 16],
    tm: [16, 0, 16, 16],
    tr: [32, 0, 16, 16],
    l: [0, 16, 16, 16],
    m: [16, 16, 16, 16],
    r: [32, 16, 16, 16],
    bl: [0, 32, 16, 16],
    bm: [16, 32, 16, 16],
    br: [32, 32, 16, 16],
  };
}

function createAdaptiveLayer(): TestLayer {
  return {
    ...createNineSliceLayer(),
    h3l: [80, 0, 16, 16],
    h3m: [96, 0, 16, 16],
    h3r: [112, 0, 16, 16],
    v3t: [128, 0, 16, 16],
    v3m: [128, 16, 16, 16],
    v3b: [128, 32, 16, 16],
    solo: [80, 16, 16, 16],
  };
}

function create47SlotLayer(): TestLayer {
  const slots = [
    ...new Set(
      Array.from({ length: 256 }, (_, mask) => getAdaptiveTileSlot(mask)),
    ),
  ].sort();

  return Object.fromEntries(
    slots.map((slot, index) => [slot, [index * 16, 0, 16, 16]]),
  ) as TestLayer;
}

function connectedRectangleData(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  return {
    id,
    type: "Rectangle" as const,
    x,
    y,
    w,
    h,
    tile: "terrain",
    autoTileWithNeighbors: true,
  };
}

function createConnectedAutotileDocument(
  layer: TestLayer,
  children: NonNullable<
    ConstructorParameters<typeof SpritedeckDocument>[0]["children"]
  >,
): SpritedeckDocument {
  const document = new SpritedeckDocument({
    name: "Connected autotiling",
    tileSets: { terrain: "/terrain.png" },
    tiles: {
      terrain: {
        tileSet: "terrain",
        patternType: "Adaptive",
        frames: [{ delayAfter: 200, layers: [layer] }],
      },
    },
    children,
  });
  document.tileSets.terrain!.image = testTileSetImage;
  return document;
}

function renderSourcesFor(
  document: SpritedeckDocument,
  entityId: string,
): TestSourceRect[] {
  const item = document
    .getRenderPlan()
    .find(
      (candidate) =>
        candidate.phase === "layer" && candidate.entity.id === entityId,
    );

  if (!item || item.phase !== "layer") {
    throw new Error(`Missing layer render-plan item for ${entityId}.`);
  }

  return item.renderData.flatMap((renderData) =>
    "source" in renderData ? [renderData.source] : [],
  );
}

class FakeImage {
  complete = false;
  naturalWidth = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src = "";

  completeLoad(): void {
    this.complete = true;
    this.naturalWidth = 16;
    this.onload?.();
  }

  failLoad(): void {
    this.onerror?.();
  }
}
