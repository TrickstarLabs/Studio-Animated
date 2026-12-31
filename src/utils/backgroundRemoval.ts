/**
 * Edge-connected flood-fill removal for flat solid white backgrounds.
 * Preserves interior white details (boots, eyes, clothing highlights) because
 * only pixels connected to the outer border of the frame are keyed out.
 */
export interface BackgroundRemovalOptions {
  /** Minimum per-channel brightness (0-255) considered clearly background white. Default 238. */
  hardThreshold?: number;
  /** Minimum per-channel brightness (0-255) for soft anti-aliased edge feathering. Default 205. */
  softThreshold?: number;
  /** Maximum RGB channel spread (max - min) allowed for neutral white/light gray. Default 24. */
  maxChroma?: number;
}

export function removeConnectedWhiteBackground(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: BackgroundRemovalOptions = {},
): Uint8ClampedArray {
  const hardThreshold = options.hardThreshold ?? 238;
  const softThreshold = options.softThreshold ?? 205;
  const maxChroma = options.maxChroma ?? 24;

  const out = new Uint8ClampedArray(rgba);
  const totalPixels = width * height;
  if (totalPixels === 0) return out;

  const visited = new Uint8Array(totalPixels);
  // 1 = strictly background, 2 = soft feathered boundary
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx: number): boolean => {
    const p = idx * 4;
    const a = out[p + 3];
    if (a === 0) return true;
    const r = out[p];
    const g = out[p + 1];
    const b = out[p + 2];
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    return min >= softThreshold && max - min <= maxChroma;
  };

  const isHardBg = (idx: number): boolean => {
    const p = idx * 4;
    const a = out[p + 3];
    if (a === 0) return true;
    const r = out[p];
    const g = out[p + 1];
    const b = out[p + 2];
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    return min >= hardThreshold && max - min <= maxChroma;
  };

  const pushIfValid = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (!isBgCandidate(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  // Seed flood fill from all 4 borders
  for (let x = 0; x < width; x++) {
    pushIfValid(x, 0);
    pushIfValid(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    pushIfValid(0, y);
    pushIfValid(width - 1, y);
  }

  const range = Math.max(1, hardThreshold - softThreshold);

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    const r = out[p];
    const g = out[p + 1];
    const b = out[p + 2];
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const spread = max - min;

    if (isHardBg(idx)) {
      out[p + 3] = 0;
      const x = idx % width;
      const y = (idx - x) / width;
      pushIfValid(x - 1, y);
      pushIfValid(x + 1, y);
      pushIfValid(x, y - 1);
      pushIfValid(x, y + 1);
    } else if (min >= softThreshold && spread <= maxChroma) {
      // Soft feather anti-aliased fringe pixel
      const ratio = (hardThreshold - min) / range;
      const nextAlpha = Math.round(Math.max(0, Math.min(1, ratio)) * out[p + 3]);
      out[p + 3] = nextAlpha;
    }
  }

  return out;
}
