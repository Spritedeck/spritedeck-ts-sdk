import { DEFAULT_TILE_FRAME_DURATION } from "./models/Tile";

export function getFrameIndexAt(
  frames: readonly { duration: number }[],
  timeMs: number,
): number {
  if (frames.length === 0) {
    return -1;
  }

  if (frames.length === 1) {
    return 0;
  }

  const durations = frames.map(normalizeDuration);
  const totalDuration = durations.reduce(
    (total, duration) => total + duration,
    0,
  );
  const safeTime = Number.isFinite(timeMs) ? timeMs : 0;
  const loopTime = ((safeTime % totalDuration) + totalDuration) % totalDuration;
  let elapsed = 0;

  for (let index = 0; index < durations.length; index += 1) {
    elapsed += durations[index]!;
    if (loopTime < elapsed) {
      return index;
    }
  }

  return frames.length - 1;
}

function normalizeDuration({ duration }: { duration: number }): number {
  return Number.isFinite(duration) && duration > 0
    ? duration
    : DEFAULT_TILE_FRAME_DURATION;
}
