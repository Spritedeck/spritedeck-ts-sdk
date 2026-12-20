import type { HydrationContext } from "./DocumentChild";
import type {
  SourceRect,
  Tile,
  TileFrameLayerData,
  TileSourceData,
} from "./Tile";
import { DEFAULT_TILE_FRAME_DURATION } from "./Tile";
import { Stamp, type StampData } from "./Stamp";

export type RenderRect = [x: number, y: number, width: number, height: number];

export interface RenderImageData {
  image: HTMLImageElement;
  imageUrl: string;
  source: SourceRect;
  dests: RenderRect[];
}

export interface RenderFillData {
  color: string;
  dests: RenderRect[];
}

export type RenderData = RenderImageData | RenderFillData;

export interface RenderFrame<T extends RenderData = RenderData> {
  renderData: T[];
  duration: number;
}

interface RenderInstruction {
  image: HTMLImageElement;
  imageUrl: string;
  source: SourceRect;
  dest: RenderRect;
}

export interface RectangleData {
  id: string;
  type: "Rectangle";
  x: number;
  y: number;
  w: number;
  h: number;
  tile?: string | null;
  layerId?: string;
  autoTileWithNeighbors?: boolean;
  background?: string;
  customProperties?: Record<string, unknown>;
  stamps?: StampData[];
}

export class Rectangle {
  readonly id: string;
  readonly type = "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly tile?: Tile;
  readonly layerId?: string;
  readonly autoTileWithNeighbors: boolean;
  readonly background?: string;
  readonly customProperties: Record<string, unknown>;
  readonly stamps: Stamp[];

  constructor(data: RectangleData, context: HydrationContext) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.tile = data.tile ? context.tiles[data.tile] : undefined;
    this.layerId = data.layerId;
    this.autoTileWithNeighbors = data.autoTileWithNeighbors ?? false;
    this.background = data.tile ? undefined : data.background;
    this.customProperties = data.customProperties ?? {};
    this.stamps = (data.stamps ?? []).map(
      (stamp) => new Stamp(stamp, context.tileSets ?? {}),
    );
  }

  getRenderData(): RenderImageData[] {
    return this.getRenderFrames()[0]?.renderData ?? [];
  }

  getRenderFrames(): RenderFrame<RenderImageData>[] {
    const stampRenderData = this.getStampRenderData();
    const animationFrames = this.tile?.animation.frames ?? [];

    if (animationFrames.length === 0) {
      return stampRenderData.length > 0
        ? [
            {
              renderData: stampRenderData,
              duration: DEFAULT_TILE_FRAME_DURATION,
            },
          ]
        : [];
    }

    return animationFrames.map((frame) => ({
      duration: frame.duration,
      renderData: [
        ...frame.layers.flatMap((layer) =>
          groupRenderData(this.getRenderInstructions(layer)),
        ),
        ...stampRenderData,
      ],
    }));
  }

  getStampRenderData(): RenderImageData[] {
    return this.stamps.flatMap((stamp) => stamp.getRenderData(this.x, this.y));
  }

  private getRenderInstructions(
    layer: TileFrameLayerData,
  ): RenderInstruction[] {
    if (!this.tile?.tileSet?.image) {
      return [];
    }

    const patternType = this.tile.patternType ?? "Stamp";
    const image = this.tile.tileSet.image;
    const imageUrl = this.tile.tileSet.url;

    switch (patternType) {
      case "NineSlice":
        return getNineSliceInstructions(this, layer, image, imageUrl);
      case "VerticalThree":
        return getVerticalThreeInstructions(this, layer, image, imageUrl);
      case "HorizontalThree":
        return getHorizontalThreeInstructions(this, layer, image, imageUrl);
      case "Stamp":
        return getStampInstructions(this, layer, image, imageUrl);
      case "Adaptive":
        return getAdaptiveInstructions(this, layer, image, imageUrl);
    }
  }
}

function getAdaptiveInstructions(
  rectangle: Rectangle,
  layer: TileFrameLayerData,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const solo = getLayerSource(layer, "solo");
  const horizontalLeft = getLayerSource(layer, "h3l");
  const verticalTop = getLayerSource(layer, "v3t");

  if (solo && hasOnlySoloSource(layer)) {
    return tileFrameIntoArea(solo, rectToDest(rectangle), image, imageUrl);
  }

  if (solo && rectangle.width <= solo.w && rectangle.height <= solo.h) {
    return tileFrameIntoArea(solo, rectToDest(rectangle), image, imageUrl);
  }

  if (horizontalLeft && rectangle.height <= horizontalLeft.h) {
    return getThreePartHorizontalInstructions(
      rectangle,
      horizontalLeft,
      getLayerSource(layer, "h3m"),
      getLayerSource(layer, "h3r"),
      image,
      imageUrl,
    );
  }

  if (verticalTop && rectangle.width <= verticalTop.w) {
    return getThreePartVerticalInstructions(
      rectangle,
      verticalTop,
      getLayerSource(layer, "v3m"),
      getLayerSource(layer, "v3b"),
      image,
      imageUrl,
    );
  }

  return getNineSliceInstructions(rectangle, layer, image, imageUrl);
}

function getNineSliceInstructions(
  rectangle: Rectangle,
  layer: TileFrameLayerData,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const topLeft = getLayerSource(layer, "tl");
  const topMiddle = getLayerSource(layer, "tm");
  const topRight = getLayerSource(layer, "tr");
  const middleLeft = getLayerSource(layer, "l");
  const center = getLayerSource(layer, "m");
  const middleRight = getLayerSource(layer, "r");
  const bottomLeft = getLayerSource(layer, "bl");
  const bottomMiddle = getLayerSource(layer, "bm");
  const bottomRight = getLayerSource(layer, "br");

  if (
    !topLeft ||
    !topMiddle ||
    !topRight ||
    !middleLeft ||
    !center ||
    !middleRight ||
    !bottomLeft ||
    !bottomMiddle ||
    !bottomRight
  ) {
    return [];
  }

  const leftWidth = topLeft.w;
  const rightWidth = topRight.w;
  const topHeight = topLeft.h;
  const bottomHeight = bottomLeft.h;
  const middleWidth = Math.max(0, rectangle.width - leftWidth - rightWidth);
  const middleHeight = Math.max(0, rectangle.height - topHeight - bottomHeight);
  const rightX = rectangle.x + rectangle.width - rightWidth;
  const middleX = rectangle.x + leftWidth;
  const bottomY = rectangle.y + rectangle.height - bottomHeight;
  const middleY = rectangle.y + topHeight;

  return [
    ...tileFrameIntoArea(
      topLeft,
      [rectangle.x, rectangle.y, leftWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      topMiddle,
      [middleX, rectangle.y, middleWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      topRight,
      [rightX, rectangle.y, rightWidth, topHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middleLeft,
      [rectangle.x, middleY, leftWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      center,
      [middleX, middleY, middleWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middleRight,
      [rightX, middleY, rightWidth, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomLeft,
      [rectangle.x, bottomY, leftWidth, bottomHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomMiddle,
      [middleX, bottomY, middleWidth, bottomHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottomRight,
      [rightX, bottomY, rightWidth, bottomHeight],
      image,
      imageUrl,
    ),
  ];
}

function getVerticalThreeInstructions(
  rectangle: Rectangle,
  layer: TileFrameLayerData,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const top = getLayerSource(layer, "tl");
  const middle = getLayerSource(layer, "l");
  const bottom = getLayerSource(layer, "bl");

  return getThreePartVerticalInstructions(
    rectangle,
    top,
    middle,
    bottom,
    image,
    imageUrl,
  );
}

function getThreePartVerticalInstructions(
  rectangle: Rectangle,
  top: TileSourceData | undefined,
  middle: TileSourceData | undefined,
  bottom: TileSourceData | undefined,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  if (!top || !middle || !bottom) {
    return [];
  }

  const middleHeight = Math.max(0, rectangle.height - top.h - bottom.h);
  const middleY = rectangle.y + top.h;
  const bottomY = rectangle.y + rectangle.height - bottom.h;

  return [
    ...tileFrameIntoArea(
      top,
      [rectangle.x, rectangle.y, rectangle.width, top.h],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [rectangle.x, middleY, rectangle.width, middleHeight],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottom,
      [rectangle.x, bottomY, rectangle.width, bottom.h],
      image,
      imageUrl,
    ),
  ];
}

function getHorizontalThreeInstructions(
  rectangle: Rectangle,
  layer: TileFrameLayerData,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const left = getLayerSource(layer, "tl");
  const middle = getLayerSource(layer, "tm");
  const right = getLayerSource(layer, "tr");

  return getThreePartHorizontalInstructions(
    rectangle,
    left,
    middle,
    right,
    image,
    imageUrl,
  );
}

function getThreePartHorizontalInstructions(
  rectangle: Rectangle,
  left: TileSourceData | undefined,
  middle: TileSourceData | undefined,
  right: TileSourceData | undefined,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  if (!left || !middle || !right) {
    return [];
  }

  const middleWidth = Math.max(0, rectangle.width - left.w - right.w);
  const middleX = rectangle.x + left.w;
  const rightX = rectangle.x + rectangle.width - right.w;

  return [
    ...tileFrameIntoArea(
      left,
      [rectangle.x, rectangle.y, left.w, rectangle.height],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [middleX, rectangle.y, middleWidth, rectangle.height],
      image,
      imageUrl,
    ),
    ...tileFrameIntoArea(
      right,
      [rightX, rectangle.y, right.w, rectangle.height],
      image,
      imageUrl,
    ),
  ];
}

function getStampInstructions(
  rectangle: Rectangle,
  layer: TileFrameLayerData,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const frame =
    getLayerSource(layer, "m") ??
    getLayerSource(layer, "solo") ??
    getFirstLayerSource(layer);

  if (!frame) {
    return [];
  }

  return tileFrameIntoArea(frame, rectToDest(rectangle), image, imageUrl);
}

function tileFrameIntoArea(
  frame: TileSourceData,
  area: RenderRect,
  image: HTMLImageElement,
  imageUrl: string,
): RenderInstruction[] {
  const renderData: RenderInstruction[] = [];
  const [areaX, areaY, areaWidth, areaHeight] = area;
  const endX = areaX + areaWidth;
  const endY = areaY + areaHeight;

  for (let y = areaY; y < endY; y += frame.h) {
    for (let x = areaX; x < endX; x += frame.w) {
      const width = Math.min(frame.w, endX - x);
      const height = Math.min(frame.h, endY - y);

      if (width > 0 && height > 0) {
        renderData.push({
          image,
          imageUrl,
          source: [frame.x, frame.y, width, height],
          dest: [x, y, width, height],
        });
      }
    }
  }

  return renderData;
}

function rectToDest(rectangle: Rectangle): RenderRect {
  return [rectangle.x, rectangle.y, rectangle.width, rectangle.height];
}

function getLayerSource(
  layer: TileFrameLayerData,
  key: keyof TileFrameLayerData,
): TileSourceData | undefined {
  const source = layer?.[key];

  if (!source) {
    return undefined;
  }

  return sourceRectToData(source);
}

function hasOnlySoloSource(layer: TileFrameLayerData): boolean {
  return Boolean(
    layer?.solo &&
    Object.entries(layer).every(
      ([key, source]) => key === "solo" || source == null,
    ),
  );
}

function getFirstLayerSource(
  layer: TileFrameLayerData,
): TileSourceData | undefined {
  const source = (Object.values(layer) as (SourceRect | undefined)[])[0];

  if (!source) {
    return undefined;
  }

  return sourceRectToData(source);
}

function sourceRectToData([x, y, w, h]: SourceRect): TileSourceData {
  return { x, y, w, h };
}

function groupRenderData(renderData: RenderInstruction[]): RenderImageData[] {
  const groupedRenderData: RenderImageData[] = [];
  const groupIndexes = new Map<HTMLImageElement, Map<string, number>>();

  for (const item of renderData) {
    const key = `${item.imageUrl}:${item.source.join(",")}`;
    let imageGroupIndexes = groupIndexes.get(item.image);

    if (!imageGroupIndexes) {
      imageGroupIndexes = new Map<string, number>();
      groupIndexes.set(item.image, imageGroupIndexes);
    }

    const existingIndex = imageGroupIndexes.get(key);

    if (existingIndex === undefined) {
      imageGroupIndexes.set(key, groupedRenderData.length);
      groupedRenderData.push({
        image: item.image,
        imageUrl: item.imageUrl,
        source: item.source,
        dests: [item.dest],
      });
      continue;
    }

    groupedRenderData[existingIndex]?.dests.push(item.dest);
  }

  return groupedRenderData;
}
