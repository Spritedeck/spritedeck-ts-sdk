import type { HydrationContext } from "./DocumentChild";
import type { SourceRect, Tile, TileFrameData } from "./Tile";

export type DrawRect = [x: number, y: number, width: number, height: number];

export interface DrawInstruction {
  imageUrl: string;
  source: SourceRect;
  dest: DrawRect;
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

export class Rectangle {
  readonly id: string;
  readonly type = "Rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly tileId?: string;
  readonly tile?: Tile;

  constructor(data: RectangleData, context: HydrationContext) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.width = data.w;
    this.height = data.h;
    this.tileId = data.tile;
    this.tile = data.tile ? context.tiles[data.tile] : undefined;
  }

  getDrawInstructions(): DrawInstruction[] {
    if (!this.tile?.tileSet || this.tile.frames.length === 0) {
      return [];
    }

    const patternType = this.tile.patternType ?? "Stamp";
    const imageUrl = this.tile.tileSet.url;

    switch (patternType) {
      case "NineSlice":
        return getNineSliceInstructions(this, this.tile.frames, imageUrl);
      case "VerticalThree":
        return getVerticalThreeInstructions(this, this.tile.frames, imageUrl);
      case "HorizontalThree":
        return getHorizontalThreeInstructions(this, this.tile.frames, imageUrl);
      case "Stamp":
        return tileFrameIntoArea(
          this.tile.frames[0],
          rectToDest(this),
          imageUrl,
        );
    }
  }
}

function getNineSliceInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
  imageUrl: string,
): DrawInstruction[] {
  if (frames.length < 9) {
    return [];
  }

  const [tl, tm, tr, l, m, r, bl, bm, br] = frames;
  const leftWidth = tl.w;
  const rightWidth = tr.w;
  const topHeight = tl.h;
  const bottomHeight = bl.h;
  const middleWidth = Math.max(0, rectangle.width - leftWidth - rightWidth);
  const middleHeight = Math.max(0, rectangle.height - topHeight - bottomHeight);
  const rightX = rectangle.x + rectangle.width - rightWidth;
  const middleX = rectangle.x + leftWidth;
  const bottomY = rectangle.y + rectangle.height - bottomHeight;
  const middleY = rectangle.y + topHeight;

  return [
    ...tileFrameIntoArea(
      tl,
      [rectangle.x, rectangle.y, leftWidth, topHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      tm,
      [middleX, rectangle.y, middleWidth, topHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      tr,
      [rightX, rectangle.y, rightWidth, topHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      l,
      [rectangle.x, middleY, leftWidth, middleHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      m,
      [middleX, middleY, middleWidth, middleHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      r,
      [rightX, middleY, rightWidth, middleHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bl,
      [rectangle.x, bottomY, leftWidth, bottomHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bm,
      [middleX, bottomY, middleWidth, bottomHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      br,
      [rightX, bottomY, rightWidth, bottomHeight],
      imageUrl,
    ),
  ];
}

function getVerticalThreeInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
  imageUrl: string,
): DrawInstruction[] {
  const [top, middle, bottom] = getVerticalThreeFrames(frames);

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
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [rectangle.x, middleY, rectangle.width, middleHeight],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      bottom,
      [rectangle.x, bottomY, rectangle.width, bottom.h],
      imageUrl,
    ),
  ];
}

function getHorizontalThreeInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
  imageUrl: string,
): DrawInstruction[] {
  const [left, middle, right] = frames;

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
      imageUrl,
    ),
    ...tileFrameIntoArea(
      middle,
      [middleX, rectangle.y, middleWidth, rectangle.height],
      imageUrl,
    ),
    ...tileFrameIntoArea(
      right,
      [rightX, rectangle.y, right.w, rectangle.height],
      imageUrl,
    ),
  ];
}

function getVerticalThreeFrames(
  frames: TileFrameData[],
): [
  top: TileFrameData | undefined,
  middle: TileFrameData | undefined,
  bottom: TileFrameData | undefined,
] {
  if (frames.length >= 7) {
    return [frames[0], frames[3], frames[6]];
  }

  return [frames[0], frames[1], frames[2]];
}

function tileFrameIntoArea(
  frame: TileFrameData,
  area: DrawRect,
  imageUrl: string,
): DrawInstruction[] {
  const instructions: DrawInstruction[] = [];
  const [areaX, areaY, areaWidth, areaHeight] = area;
  const endX = areaX + areaWidth;
  const endY = areaY + areaHeight;

  for (let y = areaY; y < endY; y += frame.h) {
    for (let x = areaX; x < endX; x += frame.w) {
      const width = Math.min(frame.w, endX - x);
      const height = Math.min(frame.h, endY - y);

      if (width > 0 && height > 0) {
        instructions.push({
          imageUrl,
          source: [frame.x, frame.y, width, height],
          dest: [x, y, width, height],
        });
      }
    }
  }

  return instructions;
}

function rectToDest(rectangle: Rectangle): DrawRect {
  return [rectangle.x, rectangle.y, rectangle.width, rectangle.height];
}
