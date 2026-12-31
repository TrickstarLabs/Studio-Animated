import type { SequenceFrameState } from '../data/frames';

export type PlaybackMode = 'loop' | 'ping-pong' | 'once';

export interface TimelineSlot {
  sequenceIndex: number;
  frameId: string;
}

export interface PlaybackState {
  slotIndex: number;
  direction: 1 | -1;
  playing: boolean;
}

export interface SpriteSheetLayout {
  columns: number;
  rows: number;
  cellSize: number;
  padding: number;
  width: number;
  height: number;
  placements: Array<{
    index: number;
    filename: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
}

export function expandSequenceSlots(items: SequenceFrameState[]): TimelineSlot[] {
  const slots: TimelineSlot[] = [];
  items.forEach((item, sequenceIndex) => {
    if (!item.enabled) return;
    const count = Math.max(1, Math.min(8, Math.round(item.hold)));
    for (let i = 0; i < count; i++) {
      slots.push({ sequenceIndex, frameId: item.frame.id });
    }
  });
  return slots;
}

export function getNextPlaybackStep(
  current: PlaybackState,
  slotCount: number,
  mode: PlaybackMode,
): PlaybackState {
  if (slotCount <= 1) {
    return {
      slotIndex: 0,
      direction: 1,
      playing: mode === 'once' ? false : current.playing,
    };
  }

  const clampedIndex = Math.max(0, Math.min(slotCount - 1, current.slotIndex));

  if (mode === 'loop') {
    return {
      slotIndex: (clampedIndex + 1) % slotCount,
      direction: 1,
      playing: true,
    };
  }

  if (mode === 'once') {
    if (clampedIndex + 1 >= slotCount) {
      return {
        slotIndex: slotCount - 1,
        direction: 1,
        playing: false,
      };
    }
    return {
      slotIndex: clampedIndex + 1,
      direction: 1,
      playing: true,
    };
  }

  // ping-pong
  let nextDir: 1 | -1 = current.direction;
  let nextIndex = clampedIndex + nextDir;
  if (nextIndex >= slotCount) {
    nextDir = -1;
    nextIndex = slotCount - 2;
  } else if (nextIndex < 0) {
    nextDir = 1;
    nextIndex = 1;
  }

  return {
    slotIndex: nextIndex,
    direction: nextDir,
    playing: true,
  };
}

export function findFirstSlotForSequenceIndex(
  slots: TimelineSlot[],
  sequenceIndex: number,
): number {
  const idx = slots.findIndex((s) => s.sequenceIndex === sequenceIndex);
  return idx >= 0 ? idx : 0;
}

export function reorderSequence<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const next = items.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function calculateSpriteSheetLayout(
  filenames: string[],
  columnsInput: number,
  cellSizeInput: number,
  paddingInput: number,
): SpriteSheetLayout {
  const count = filenames.length;
  const columns = Math.max(1, Math.min(Math.max(1, count), Math.round(columnsInput)));
  const cellSize = Math.max(64, Math.min(1024, Math.round(cellSizeInput)));
  const padding = Math.max(0, Math.min(64, Math.round(paddingInput)));
  const rows = count === 0 ? 1 : Math.ceil(count / columns);
  const width = columns * cellSize + (columns + 1) * padding;
  const height = rows * cellSize + (rows + 1) * padding;

  const placements = filenames.map((filename, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    return {
      index,
      filename,
      x: padding + col * (cellSize + padding),
      y: padding + row * (cellSize + padding),
      width: cellSize,
      height: cellSize,
    };
  });

  return { columns, rows, cellSize, padding, width, height, placements };
}

export function formatDurationMs(fps: number, hold: number): number {
  const safeFps = Math.max(1, fps);
  const safeHold = Math.max(1, hold);
  return Math.round((1000 / safeFps) * safeHold);
}

export function buildAnimationManifest(
  items: SequenceFrameState[],
  fps: number,
  mode: PlaybackMode,
  transparentBackground: boolean,
  columns: number,
  cellSize: number,
  padding: number,
) {
  const active = items.filter((item) => item.enabled);
  const layout = calculateSpriteSheetLayout(
    active.map((item) => item.frame.filename),
    columns,
    cellSize,
    padding,
  );
  const totalSlots = active.reduce((acc, item) => acc + item.hold, 0);

  return {
    character: 'Zephyra',
    version: '1.0.0',
    fps,
    playbackMode: mode,
    transparentBackground,
    totalFrames: active.length,
    totalDurationMs: formatDurationMs(fps, totalSlots),
    spriteSheet: {
      image: 'zephyra_spritesheet.png',
      width: layout.width,
      height: layout.height,
      columns: layout.columns,
      rows: layout.rows,
      cellSize: layout.cellSize,
      padding: layout.padding,
    },
    frames: active.map((item, idx) => {
      const placement = layout.placements[idx];
      return {
        index: idx + 1,
        filename: item.frame.filename,
        title: item.frame.title,
        phase: item.frame.phase,
        holdUnits: item.hold,
        durationMs: formatDurationMs(fps, item.hold),
        offsetY: item.frame.offsetY,
        rect: {
          x: placement.x,
          y: placement.y,
          w: placement.width,
          h: placement.height,
        },
      };
    }),
  };
}

export function buildCssKeyframesSnippet(items: SequenceFrameState[], fps: number): string {
  const active = items.filter((item) => item.enabled);
  if (active.length === 0) return '/* Activa al menos un fotograma para generar CSS */';

  const totalUnits = active.reduce((sum, item) => sum + item.hold, 0);
  const durationSec = (totalUnits / Math.max(1, fps)).toFixed(2);
  let cursor = 0;

  const stops = active.map((item) => {
    const startPct = ((cursor / totalUnits) * 100).toFixed(2);
    cursor += item.hold;
    return `  ${startPct}% { background-image: url('./${item.frame.filename}'); }`;
  });
  stops.push(`  100% { background-image: url('./${active[0].frame.filename}'); }`);

  return [
    `.zephyra-sprite {`,
    `  width: 512px;`,
    `  height: 512px;`,
    `  background-size: contain;`,
    `  background-repeat: no-repeat;`,
    `  background-position: center;`,
    `  animation: zephyra-ciclo ${durationSec}s steps(1, end) infinite;`,
    `}`,
    ``,
    `@keyframes zephyra-ciclo {`,
    ...stops,
    `}`,
  ].join('\n');
}

export type SpriteDirection = 'right' | 'left';

export function formatDirectionalFilename(
  filename: string,
  direction: SpriteDirection,
  transparent: boolean,
): string {
  const dirSuffix = direction === 'left' ? '_izq' : '_der';
  const alphaSuffix = transparent ? '_transparente' : '';
  return filename.replace(/\.png$/i, `${dirSuffix}${alphaSuffix}.png`);
}

export interface DirectionalSpriteSheetLayout {
  columns: number;
  rows: number;
  cellSize: number;
  padding: number;
  width: number;
  height: number;
  right: Array<{ index: number; filename: string; x: number; y: number; width: number; height: number }>;
  left: Array<{ index: number; filename: string; x: number; y: number; width: number; height: number }>;
}

export function calculateDirectionalSheetLayout(
  filenames: string[],
  cellSizeInput: number,
  paddingInput: number,
): DirectionalSpriteSheetLayout {
  const count = Math.max(1, filenames.length);
  const cellSize = Math.max(64, Math.min(1024, Math.round(cellSizeInput)));
  const padding = Math.max(0, Math.min(64, Math.round(paddingInput)));
  const columns = count;
  const rows = 2;
  const width = columns * cellSize + (columns + 1) * padding;
  const height = rows * cellSize + (rows + 1) * padding;

  const right = filenames.map((filename, index) => ({
    index,
    filename: formatDirectionalFilename(filename, 'right', false),
    x: padding + index * (cellSize + padding),
    y: padding,
    width: cellSize,
    height: cellSize,
  }));

  const left = filenames.map((filename, index) => ({
    index,
    filename: formatDirectionalFilename(filename, 'left', false),
    x: padding + index * (cellSize + padding),
    y: padding + cellSize + padding,
    width: cellSize,
    height: cellSize,
  }));

  return { columns, rows, cellSize, padding, width, height, right, left };
}

export function resolveFrameFlip(
  defaultFlip: boolean | undefined,
  direction: SpriteDirection,
): boolean {
  return Boolean(defaultFlip) !== (direction === 'left');
}

export function buildDirectionalManifest(
  items: SequenceFrameState[],
  fps: number,
  transparentBackground: boolean,
  cellSize: number,
  padding: number,
  spriteSlug = 'correr',
) {
  const active = items.filter((item) => item.enabled);
  const layout = calculateDirectionalSheetLayout(
    active.map((item) => item.frame.filename),
    cellSize,
    padding,
  );

  return {
    character: 'Zephyra',
    sprite: `${spriteSlug}_bidireccional`,
    version: '1.0.0',
    fps,
    transparentBackground,
    spriteSheet: {
      image: `zephyra_${spriteSlug}_direcciones.png`,
      width: layout.width,
      height: layout.height,
      columns: layout.columns,
      rows: layout.rows,
      cellSize: layout.cellSize,
      padding: layout.padding,
    },
    directions: {
      right: layout.right.map((rect, idx) => ({
        index: idx + 1,
        filename: rect.filename,
        title: active[idx].frame.title,
        durationMs: formatDurationMs(fps, active[idx].hold),
        rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
      })),
      left: layout.left.map((rect, idx) => ({
        index: idx + 1,
        filename: rect.filename,
        title: active[idx].frame.title,
        durationMs: formatDurationMs(fps, active[idx].hold),
        rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
      })),
    },
  };
}

