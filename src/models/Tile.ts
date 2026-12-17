import type { TileSet } from "./TileSet";

export type PatternType =
  | "NineSlice"
  | "Stamp"
  | "VerticalThree"
  | "HorizontalThree"
  | "Adaptive";

export type SourceRect = [x: number, y: number, width: number, height: number];

export type AdaptiveTileSlot =
  | "solo"
  | "v3b"
  | "h3l"
  | "bl"
  | "v3t"
  | "v3m"
  | "tl"
  | "l"
  | "h3r"
  | "br"
  | "h3m"
  | "bm"
  | "tr"
  | "r"
  | "tm"
  | "m"
  | "tl_se"
  | "tr_sw"
  | "br_nw"
  | "bl_ne"
  | "tm_se"
  | "tm_sw"
  | "tm_se_sw"
  | "r_nw"
  | "r_sw"
  | "r_nw_sw"
  | "bm_nw"
  | "bm_ne"
  | "bm_nw_ne"
  | "l_ne"
  | "l_se"
  | "l_ne_se"
  | "m_nw"
  | "m_ne"
  | "m_se"
  | "m_sw"
  | "m_nw_ne"
  | "m_nw_se"
  | "m_nw_sw"
  | "m_ne_se"
  | "m_ne_sw"
  | "m_se_sw"
  | "m_nw_ne_se"
  | "m_nw_ne_sw"
  | "m_nw_se_sw"
  | "m_ne_se_sw"
  | "m_nw_ne_se_sw";

export interface TileSourceData {
  x: number;
  y: number;
  w: number;
  h: number;
}

type AdaptiveTileSources = Partial<Record<AdaptiveTileSlot, SourceRect>>;

export interface TileFrameLayerData extends AdaptiveTileSources {}

export interface TileAnimationFrameData {
  delayAfter?: number;
  layers?: TileFrameLayerData[];
}

export type TileFrameData = TileAnimationFrameData | TileSourceData;

export const DEFAULT_TILE_FRAME_DURATION = 200;

export interface TileAnimationFrame {
  duration: number;
  layers: TileFrameLayerData[];
}

export interface TileAnimation {
  frames: TileAnimationFrame[];
  totalDuration: number;
  playback: "loop";
}

export interface TileData {
  tileSet: string;
  patternType?: PatternType;
  drawLayer?: number;
  tags?: string[];
  frames?: TileFrameData[];
}

export class Tile {
  readonly id: string;
  readonly tileSet?: TileSet;
  readonly patternType?: PatternType;
  readonly drawLayer?: number;
  readonly tags: string[];
  readonly frames: TileFrameData[];
  readonly animation: TileAnimation;

  constructor(id: string, data: TileData, tileSets: Record<string, TileSet>) {
    this.id = id;
    this.tileSet = tileSets[data.tileSet];
    this.patternType = data.patternType;
    this.drawLayer = data.drawLayer;
    this.tags = data.tags ?? [];
    this.frames = data.frames ?? [];
    const frames = normalizeAnimationFrames(this.frames, this.patternType);
    this.animation = {
      frames,
      totalDuration: frames.reduce((total, frame) => total + frame.duration, 0),
      playback: "loop",
    };
  }
}

function normalizeAnimationFrames(
  frames: TileFrameData[],
  patternType: PatternType = "Stamp",
): TileAnimationFrame[] {
  if (frames.length === 0) {
    return [];
  }

  if (frames.every(isTileSourceData)) {
    return [
      {
        duration: DEFAULT_TILE_FRAME_DURATION,
        layers: [legacySourcesToLayer(frames, patternType)],
      },
    ];
  }

  return frames.map((frame) => {
    if (isTileSourceData(frame)) {
      return {
        duration: DEFAULT_TILE_FRAME_DURATION,
        layers: [{ solo: sourceDataToRect(frame) }],
      };
    }

    return {
      duration: normalizeFrameDuration(frame.delayAfter),
      layers: frame.layers ?? [],
    };
  });
}

function legacySourcesToLayer(
  sources: TileSourceData[],
  patternType: PatternType,
): TileFrameLayerData {
  const rects = sources.map(sourceDataToRect);

  switch (patternType) {
    case "NineSlice":
      return mapSources(rects, [
        "tl",
        "tm",
        "tr",
        "l",
        "m",
        "r",
        "bl",
        "bm",
        "br",
      ]);
    case "VerticalThree":
      return mapSources(rects, ["tl", "l", "bl"]);
    case "HorizontalThree":
      return mapSources(rects, ["tl", "tm", "tr"]);
    case "Adaptive":
      return rects.length === 1
        ? { solo: rects[0] }
        : mapSources(rects, [
            "tl",
            "tm",
            "tr",
            "l",
            "m",
            "r",
            "bl",
            "bm",
            "br",
          ]);
    case "Stamp":
      return { solo: rects[0] };
  }
}

function mapSources(
  sources: SourceRect[],
  keys: (keyof TileFrameLayerData)[],
): TileFrameLayerData {
  const layer: TileFrameLayerData = {};
  keys.forEach((key, index) => {
    const source = sources[index];
    if (source) {
      layer[key] = source;
    }
  });
  return layer;
}

function sourceDataToRect({ x, y, w, h }: TileSourceData): SourceRect {
  return [x, y, w, h];
}

function isTileSourceData(frame: TileFrameData): frame is TileSourceData {
  return "x" in frame && "y" in frame && "w" in frame && "h" in frame;
}

function normalizeFrameDuration(duration: number | undefined): number {
  if (duration === undefined || !Number.isFinite(duration) || duration <= 0) {
    return DEFAULT_TILE_FRAME_DURATION;
  }

  return duration;
}
