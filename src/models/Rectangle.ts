import type { HydrationContext } from "./DocumentChild";
import type { SourceRect, Tile, TileFrameData } from "./Tile";

export type DrawRect = [x: number, y: number, width: number, height: number];

export interface DrawInstruction {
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
    if (!this.tile || this.tile.frames.length === 0) {
      return [];
    }

    const patternType = this.tile.patternType ?? "Stamp";

    switch (patternType) {
      case "NineSlice":
        return getNineSliceInstructions(this, this.tile.frames);
      case "VerticalThree":
        return getVerticalThreeInstructions(this, this.tile.frames);
      case "HorizontalThree":
        return getHorizontalThreeInstructions(this, this.tile.frames);
      case "Stamp":
        return [createInstruction(this.tile.frames[0], rectToDest(this))];
    }
  }
}

function getNineSliceInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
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

  return compactInstructions([
    createInstruction(tl, [rectangle.x, rectangle.y, leftWidth, topHeight]),
    createInstruction(tm, [middleX, rectangle.y, middleWidth, topHeight]),
    createInstruction(tr, [rightX, rectangle.y, rightWidth, topHeight]),
    createInstruction(l, [rectangle.x, middleY, leftWidth, middleHeight]),
    createInstruction(m, [middleX, middleY, middleWidth, middleHeight]),
    createInstruction(r, [rightX, middleY, rightWidth, middleHeight]),
    createInstruction(bl, [rectangle.x, bottomY, leftWidth, bottomHeight]),
    createInstruction(bm, [middleX, bottomY, middleWidth, bottomHeight]),
    createInstruction(br, [rightX, bottomY, rightWidth, bottomHeight]),
  ]);
}

function getVerticalThreeInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
): DrawInstruction[] {
  const [top, middle, bottom] = getVerticalThreeFrames(frames);

  if (!top || !middle || !bottom) {
    return [];
  }

  const middleHeight = Math.max(0, rectangle.height - top.h - bottom.h);
  const middleY = rectangle.y + top.h;
  const bottomY = rectangle.y + rectangle.height - bottom.h;

  return compactInstructions([
    createInstruction(top, [rectangle.x, rectangle.y, rectangle.width, top.h]),
    createInstruction(middle, [
      rectangle.x,
      middleY,
      rectangle.width,
      middleHeight,
    ]),
    createInstruction(bottom, [
      rectangle.x,
      bottomY,
      rectangle.width,
      bottom.h,
    ]),
  ]);
}

function getHorizontalThreeInstructions(
  rectangle: Rectangle,
  frames: TileFrameData[],
): DrawInstruction[] {
  const [left, middle, right] = frames;

  if (!left || !middle || !right) {
    return [];
  }

  const middleWidth = Math.max(0, rectangle.width - left.w - right.w);
  const middleX = rectangle.x + left.w;
  const rightX = rectangle.x + rectangle.width - right.w;

  return compactInstructions([
    createInstruction(left, [
      rectangle.x,
      rectangle.y,
      left.w,
      rectangle.height,
    ]),
    createInstruction(middle, [
      middleX,
      rectangle.y,
      middleWidth,
      rectangle.height,
    ]),
    createInstruction(right, [rightX, rectangle.y, right.w, rectangle.height]),
  ]);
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

function createInstruction(
  frame: TileFrameData,
  dest: DrawRect,
): DrawInstruction {
  return {
    source: [frame.x, frame.y, frame.w, frame.h],
    dest,
  };
}

function rectToDest(rectangle: Rectangle): DrawRect {
  return [rectangle.x, rectangle.y, rectangle.width, rectangle.height];
}

function compactInstructions(
  instructions: DrawInstruction[],
): DrawInstruction[] {
  return instructions.filter(({ dest }) => dest[2] > 0 && dest[3] > 0);
}
