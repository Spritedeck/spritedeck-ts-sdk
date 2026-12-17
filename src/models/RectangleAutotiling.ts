import { Rectangle, type RenderFrame, type RenderImageData } from "./Rectangle";
import type {
  AdaptiveTileSlot,
  SourceRect,
  Tile,
  TileFrameLayerData,
} from "./Tile";

const CARDINAL_SLOT_BY_MASK: Record<number, AdaptiveTileSlot> = {
  0: "solo",
  1: "v3b",
  4: "h3l",
  5: "bl",
  16: "v3t",
  17: "v3m",
  20: "tl",
  21: "l",
  64: "h3r",
  65: "br",
  68: "h3m",
  69: "bm",
  80: "tr",
  81: "r",
  84: "tm",
  85: "m",
};

const N = 1;
const NE = 2;
const E = 4;
const SE = 8;
const S = 16;
const SW = 32;
const W = 64;
const NW = 128;

interface Candidate {
  rectangle: Rectangle;
  tile: Tile;
  cellWidth: number;
  cellHeight: number;
  offsetX: number;
  offsetY: number;
}

interface Cell {
  column: number;
  row: number;
  owner: Rectangle;
}

interface ResolvedCell {
  cell: Cell;
  source: SourceRect;
}

/** Returns the Spritedeck 47-slot key for an eight-neighbor bit mask. */
export function getAdaptiveTileSlot(mask: number): AdaptiveTileSlot {
  const normalizedMask = mask & 255;
  const base = getAdaptiveTileBaseSlot(normalizedMask);
  const suffixes: string[] = [];

  if (!(normalizedMask & NW) && normalizedMask & N && normalizedMask & W) {
    suffixes.push("nw");
  }
  if (!(normalizedMask & NE) && normalizedMask & N && normalizedMask & E) {
    suffixes.push("ne");
  }
  if (!(normalizedMask & SE) && normalizedMask & E && normalizedMask & S) {
    suffixes.push("se");
  }
  if (!(normalizedMask & SW) && normalizedMask & S && normalizedMask & W) {
    suffixes.push("sw");
  }

  return (
    suffixes.length > 0 ? `${base}_${suffixes.join("_")}` : base
  ) as AdaptiveTileSlot;
}

export function getAdaptiveTileBaseSlot(mask: number): AdaptiveTileSlot {
  return CARDINAL_SLOT_BY_MASK[mask & 85]!;
}

/**
 * Builds connected autotile frames for eligible Rectangles in one parent and
 * one effective document layer. Rectangles omitted from the result stay on the
 * existing per-Rectangle renderer.
 */
export function getConnectedRectangleRenderFrames(
  rectangles: readonly Rectangle[],
): Map<Rectangle, RenderFrame<RenderImageData>[]> {
  const result = new Map<Rectangle, RenderFrame<RenderImageData>[]>();
  const candidateBuckets: Candidate[][] = [];

  for (const rectangle of rectangles) {
    const candidate = createCandidate(rectangle);
    if (!candidate) {
      continue;
    }

    const bucket = candidateBuckets.find(
      ([other]) =>
        other?.tile === candidate.tile &&
        other.cellWidth === candidate.cellWidth &&
        other.cellHeight === candidate.cellHeight &&
        other.offsetX === candidate.offsetX &&
        other.offsetY === candidate.offsetY,
    );

    if (bucket) {
      bucket.push(candidate);
    } else {
      candidateBuckets.push([candidate]);
    }
  }

  for (const bucket of candidateBuckets) {
    for (const group of connectedComponents(bucket)) {
      if (group.length < 2) {
        continue;
      }

      const frames = buildGroupFrames(group);
      for (const [rectangle, rectangleFrames] of frames) {
        result.set(rectangle, rectangleFrames);
      }
    }
  }

  return result;
}

function createCandidate(rectangle: Rectangle): Candidate | undefined {
  const tile = rectangle.tile;
  const sizeSource = tile?.animation.frames[0]?.layers[0];
  const cellSource = sizeSource?.tl ?? sizeSource?.solo;

  if (
    !rectangle.autoTileWithNeighbors ||
    tile?.patternType !== "Adaptive" ||
    !tile.tileSet?.image ||
    !isValidSource(cellSource)
  ) {
    return undefined;
  }

  const cellWidth = cellSource[2];
  const cellHeight = cellSource[3];
  if (
    !Number.isInteger(cellWidth) ||
    !Number.isInteger(cellHeight) ||
    !Number.isFinite(rectangle.x) ||
    !Number.isFinite(rectangle.y) ||
    rectangle.width <= 0 ||
    rectangle.height <= 0 ||
    !Number.isInteger(rectangle.width / cellWidth) ||
    !Number.isInteger(rectangle.height / cellHeight)
  ) {
    return undefined;
  }

  return {
    rectangle,
    tile,
    cellWidth,
    cellHeight,
    offsetX: positiveModulo(rectangle.x, cellWidth),
    offsetY: positiveModulo(rectangle.y, cellHeight),
  };
}

function connectedComponents(candidates: Candidate[]): Candidate[][] {
  const remaining = new Set(candidates);
  const components: Candidate[][] = [];

  while (remaining.size > 0) {
    const first = remaining.values().next().value as Candidate;
    remaining.delete(first);
    const component: Candidate[] = [];
    const queue = [first];

    while (queue.length > 0) {
      const candidate = queue.shift()!;
      component.push(candidate);

      for (const other of remaining) {
        if (touchesAlongEdgeOrOverlaps(candidate.rectangle, other.rectangle)) {
          remaining.delete(other);
          queue.push(other);
        }
      }
    }

    components.push(
      component.sort(
        (left, right) => candidates.indexOf(left) - candidates.indexOf(right),
      ),
    );
  }

  return components;
}

function touchesAlongEdgeOrOverlaps(a: Rectangle, b: Rectangle): boolean {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);

  return (overlapX > 0 && overlapY >= 0) || (overlapY > 0 && overlapX >= 0);
}

function buildGroupFrames(
  group: Candidate[],
): Map<Rectangle, RenderFrame<RenderImageData>[]> {
  const tile = group[0]!.tile;
  const cellWidth = group[0]!.cellWidth;
  const cellHeight = group[0]!.cellHeight;
  const originX = group[0]!.rectangle.x;
  const originY = group[0]!.rectangle.y;
  const rectangles = group.map(({ rectangle }) => rectangle);
  const cells = buildCells(rectangles, originX, originY, cellWidth, cellHeight);
  const fallbackFrames = new Map(
    rectangles.map((rectangle) => [rectangle, rectangle.getRenderFrames()]),
  );
  const framesByRectangle = new Map(
    rectangles.map((rectangle) => [
      rectangle,
      [] as RenderFrame<RenderImageData>[],
    ]),
  );

  tile.animation.frames.forEach((frame, frameIndex) => {
    const resolvedLayers = frame.layers.map((layer) =>
      resolveLayerCells(layer, cells),
    );
    const hasMissingSlice = resolvedLayers.some((layer) => layer === undefined);

    for (const rectangle of rectangles) {
      const rectangleFrames = framesByRectangle.get(rectangle)!;
      if (hasMissingSlice) {
        const fallback = fallbackFrames.get(rectangle)?.[frameIndex];
        rectangleFrames.push(
          fallback ?? { duration: frame.duration, renderData: [] },
        );
        continue;
      }

      const renderData = resolvedLayers.flatMap((layer) =>
        groupResolvedCells(
          layer!.filter(({ cell }) => cell.owner === rectangle),
          tile,
          originX,
          originY,
          cellWidth,
          cellHeight,
        ),
      );
      renderData.push(...rectangle.getStampRenderData());
      rectangleFrames.push({ duration: frame.duration, renderData });
    }
  });

  return framesByRectangle;
}

function buildCells(
  rectangles: Rectangle[],
  originX: number,
  originY: number,
  cellWidth: number,
  cellHeight: number,
): Map<string, Cell> {
  const cells = new Map<string, Cell>();

  // Rectangles arrive in existing back-to-front paint order. Overwriting makes
  // the final owner the frontmost Rectangle covering a cell.
  for (const rectangle of rectangles) {
    const startColumn = Math.round((rectangle.x - originX) / cellWidth);
    const startRow = Math.round((rectangle.y - originY) / cellHeight);
    const columns = rectangle.width / cellWidth;
    const rows = rectangle.height / cellHeight;

    for (let row = startRow; row < startRow + rows; row += 1) {
      for (
        let column = startColumn;
        column < startColumn + columns;
        column += 1
      ) {
        cells.set(cellKey(column, row), { column, row, owner: rectangle });
      }
    }
  }

  return cells;
}

function resolveLayerCells(
  layer: TileFrameLayerData,
  cells: Map<string, Cell>,
): ResolvedCell[] | undefined {
  const resolved: ResolvedCell[] = [];

  for (const cell of cells.values()) {
    const mask = getNeighborMask(cells, cell.column, cell.row);
    const exactSlot = getAdaptiveTileSlot(mask);
    const baseSlot = getAdaptiveTileBaseSlot(mask);
    const source = isValidSource(layer[exactSlot])
      ? layer[exactSlot]
      : isValidSource(layer[baseSlot])
        ? layer[baseSlot]
        : undefined;

    if (!source) {
      return undefined;
    }
    resolved.push({ cell, source });
  }

  return resolved;
}

function getNeighborMask(
  cells: Map<string, Cell>,
  column: number,
  row: number,
): number {
  let mask = 0;
  if (cells.has(cellKey(column, row - 1))) mask |= N;
  if (cells.has(cellKey(column + 1, row - 1))) mask |= NE;
  if (cells.has(cellKey(column + 1, row))) mask |= E;
  if (cells.has(cellKey(column + 1, row + 1))) mask |= SE;
  if (cells.has(cellKey(column, row + 1))) mask |= S;
  if (cells.has(cellKey(column - 1, row + 1))) mask |= SW;
  if (cells.has(cellKey(column - 1, row))) mask |= W;
  if (cells.has(cellKey(column - 1, row - 1))) mask |= NW;
  return mask;
}

function groupResolvedCells(
  cells: ResolvedCell[],
  tile: Tile,
  originX: number,
  originY: number,
  cellWidth: number,
  cellHeight: number,
): RenderImageData[] {
  const image = tile.tileSet!.image!;
  const imageUrl = tile.tileSet!.url;
  const groups = new Map<string, RenderImageData>();

  for (const { cell, source } of cells) {
    const key = source.join(",");
    let renderData = groups.get(key);
    if (!renderData) {
      renderData = { image, imageUrl, source, dests: [] };
      groups.set(key, renderData);
    }
    renderData.dests.push([
      originX + cell.column * cellWidth,
      originY + cell.row * cellHeight,
      cellWidth,
      cellHeight,
    ]);
  }

  return [...groups.values()];
}

function isValidSource(source: SourceRect | undefined): source is SourceRect {
  return Boolean(
    Array.isArray(source) &&
    source.length === 4 &&
    source.every(Number.isFinite) &&
    source[2] > 0 &&
    source[3] > 0,
  );
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function cellKey(column: number, row: number): string {
  return `${column},${row}`;
}
