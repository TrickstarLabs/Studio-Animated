import type { AnimationFrame, SequenceFrameState } from '../data/frames';
import {
  buildAnimationManifest,
  buildDirectionalManifest,
  calculateDirectionalSheetLayout,
  calculateSpriteSheetLayout,
  formatDirectionalFilename,
  resolveFrameFlip,
  type PlaybackMode,
  type SpriteDirection,
} from './animationLogic';
import { removeConnectedWhiteBackground } from './backgroundRemoval';
import { buildZipBlob, type ZipFileEntry } from './zipBuilder';

const imageElementCache = new Map<string, Promise<HTMLImageElement>>();
const transparentDataUrlCache = new Map<string, Promise<string>>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const existing = imageElementCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageElementCache.delete(src);
      reject(new Error(`No se pudo cargar la imagen: ${src}`));
    };
    img.src = src;
  });

  imageElementCache.set(src, promise);
  return promise;
}

export async function renderFrameToCanvas(
  src: string,
  options: {
    size?: number;
    transparentBackground?: boolean;
    flipHorizontal?: boolean;
  } = {},
): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(src);
  const targetSize = options.size ?? Math.max(img.naturalWidth, img.naturalHeight, 1024);

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el contexto 2D del lienzo.');
  }

  if (!options.transparentBackground) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetSize, targetSize);
  }

  // Fit preserving aspect ratio centered inside target square
  const ratio = Math.min(targetSize / img.naturalWidth, targetSize / img.naturalHeight);
  const drawW = img.naturalWidth * ratio;
  const drawH = img.naturalHeight * ratio;
  const dx = (targetSize - drawW) / 2;
  const dy = (targetSize - drawH) / 2;

  ctx.save();
  if (options.flipHorizontal) {
    ctx.translate(targetSize, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  if (options.transparentBackground) {
    const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
    const processed = removeConnectedWhiteBackground(
      imageData.data,
      targetSize,
      targetSize,
    );
    ctx.putImageData(new ImageData(new Uint8ClampedArray(processed), targetSize, targetSize), 0, 0);
  }

  return canvas;
}

export function getTransparentFrameDataUrl(src: string, previewSize = 768): Promise<string> {
  const key = `${src}::${previewSize}`;
  const cached = transparentDataUrlCache.get(key);
  if (cached) return cached;

  const promise = renderFrameToCanvas(src, {
    size: previewSize,
    transparentBackground: true,
  }).then((canvas) => canvas.toDataURL('image/png'));

  transparentDataUrlCache.set(key, promise);
  return promise;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('No se pudo convertir el fotograma a PNG.'));
      }
    }, 'image/png');
  });
}

export function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadSingleFramePng(
  frame: AnimationFrame,
  options: {
    transparentBackground: boolean;
    size?: number;
    flipHorizontal?: boolean;
    direction?: SpriteDirection;
  },
): Promise<void> {
  const effectiveFlip = options.direction
    ? resolveFrameFlip(frame.defaultFlip, options.direction)
    : Boolean(frame.defaultFlip) !== Boolean(options.flipHorizontal);
  const canvas = await renderFrameToCanvas(frame.src, {
    size: options.size ?? 1024,
    transparentBackground: options.transparentBackground,
    flipHorizontal: effectiveFlip,
  });
  const blob = await canvasToBlob(canvas);
  const outName = options.direction
    ? formatDirectionalFilename(frame.filename, options.direction, options.transparentBackground)
    : options.transparentBackground
      ? frame.filename.replace(/\.png$/i, '_transparente.png')
      : frame.filename;
  triggerDownloadBlob(blob, outName);
}

export async function renderSpriteSheetCanvas(
  items: SequenceFrameState[],
  options: {
    columns: number;
    cellSize: number;
    padding: number;
    transparentBackground: boolean;
    flipHorizontal?: boolean;
  },
): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  rows: number;
  columns: number;
}> {
  const active = items.filter((item) => item.enabled);
  const layout = calculateSpriteSheetLayout(
    active.map((item) => item.frame.filename),
    options.columns,
    options.cellSize,
    options.padding,
  );

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el lienzo para la hoja de sprites.');
  }

  if (!options.transparentBackground) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  const renderedFrames = await Promise.all(
    active.map((item) =>
      renderFrameToCanvas(item.frame.src, {
        size: layout.cellSize,
        transparentBackground: options.transparentBackground,
        flipHorizontal: Boolean(item.frame.defaultFlip) !== Boolean(options.flipHorizontal),
      }),
    ),
  );

  renderedFrames.forEach((frameCanvas, index) => {
    const placement = layout.placements[index];
    ctx.drawImage(frameCanvas, placement.x, placement.y, placement.width, placement.height);
  });

  return {
    canvas,
    width: layout.width,
    height: layout.height,
    rows: layout.rows,
    columns: layout.columns,
  };
}

export async function downloadSpriteSheetPng(
  items: SequenceFrameState[],
  options: {
    columns: number;
    cellSize: number;
    padding: number;
    transparentBackground: boolean;
    flipHorizontal?: boolean;
  },
): Promise<void> {
  const { canvas } = await renderSpriteSheetCanvas(items, options);
  const blob = await canvasToBlob(canvas);
  const suffix = options.transparentBackground ? '_transparente' : '';
  triggerDownloadBlob(blob, `zephyra_spritesheet${suffix}.png`);
}

export async function renderDirectionalSpriteSheetCanvas(
  items: SequenceFrameState[],
  options: {
    cellSize: number;
    padding: number;
    transparentBackground: boolean;
  },
): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  rows: number;
  columns: number;
}> {
  const active = items.filter((item) => item.enabled);
  const layout = calculateDirectionalSheetLayout(
    active.map((item) => item.frame.filename),
    options.cellSize,
    options.padding,
  );

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el lienzo para la hoja direccional.');
  }

  if (!options.transparentBackground) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  const rightFrames = await Promise.all(
    active.map((item) =>
      renderFrameToCanvas(item.frame.src, {
        size: layout.cellSize,
        transparentBackground: options.transparentBackground,
        flipHorizontal: resolveFrameFlip(item.frame.defaultFlip, 'right'),
      }),
    ),
  );

  const leftFrames = await Promise.all(
    active.map((item) =>
      renderFrameToCanvas(item.frame.src, {
        size: layout.cellSize,
        transparentBackground: options.transparentBackground,
        flipHorizontal: resolveFrameFlip(item.frame.defaultFlip, 'left'),
      }),
    ),
  );

  rightFrames.forEach((frameCanvas, index) => {
    const placement = layout.right[index];
    ctx.drawImage(frameCanvas, placement.x, placement.y, placement.width, placement.height);
  });

  leftFrames.forEach((frameCanvas, index) => {
    const placement = layout.left[index];
    ctx.drawImage(frameCanvas, placement.x, placement.y, placement.width, placement.height);
  });

  return {
    canvas,
    width: layout.width,
    height: layout.height,
    rows: layout.rows,
    columns: layout.columns,
  };
}

export async function downloadDirectionalSpriteSheetPng(
  items: SequenceFrameState[],
  options: {
    cellSize: number;
    padding: number;
    transparentBackground: boolean;
    spriteSlug?: string;
  },
): Promise<void> {
  const { canvas } = await renderDirectionalSpriteSheetCanvas(items, options);
  const blob = await canvasToBlob(canvas);
  const suffix = options.transparentBackground ? '_transparente' : '';
  const slug = options.spriteSlug ?? 'correr';
  triggerDownloadBlob(blob, `zephyra_${slug}_direcciones${suffix}.png`);
}

export async function downloadAllFramesZip(
  items: SequenceFrameState[],
  options: {
    fps: number;
    mode: PlaybackMode;
    transparentBackground: boolean;
    flipHorizontal?: boolean;
    cellSize?: number;
    columns?: number;
    padding?: number;
    includeSpriteSheet?: boolean;
    zipName?: string;
    isDirectional?: boolean;
    spriteSlug?: string;
  },
): Promise<number> {
  const active = items.filter((item) => item.enabled);
  const entries: ZipFileEntry[] = [];
  const size = options.cellSize ?? 1024;
  const slug = options.spriteSlug ?? 'correr';

  if (options.isDirectional) {
    for (const dir of ['right', 'left'] as SpriteDirection[]) {
      const folder = dir === 'right' ? 'derecha' : 'izquierda';
      for (const item of active) {
        const canvas = await renderFrameToCanvas(item.frame.src, {
          size,
          transparentBackground: options.transparentBackground,
          flipHorizontal: resolveFrameFlip(item.frame.defaultFlip, dir),
        });
        const blob = await canvasToBlob(canvas);
        const buffer = await blob.arrayBuffer();
        entries.push({
          filename: `${folder}/${formatDirectionalFilename(item.frame.filename, dir, false)}`,
          data: new Uint8Array(buffer),
        });
      }
    }

    const dirManifest = buildDirectionalManifest(
      items,
      options.fps,
      options.transparentBackground,
      Math.min(512, size),
      options.padding ?? 8,
      slug,
    );
    entries.push({
      filename: 'animacion_manifest.json',
      data: new TextEncoder().encode(JSON.stringify(dirManifest, null, 2)),
    });

    if (options.includeSpriteSheet && active.length > 0) {
      const { canvas } = await renderDirectionalSpriteSheetCanvas(items, {
        cellSize: Math.min(512, size),
        padding: options.padding ?? 8,
        transparentBackground: options.transparentBackground,
      });
      const sheetBlob = await canvasToBlob(canvas);
      const sheetBuffer = await sheetBlob.arrayBuffer();
      entries.push({
        filename: `zephyra_${slug}_direcciones.png`,
        data: new Uint8Array(sheetBuffer),
      });
    }

    const zipBlob = buildZipBlob(entries);
    const suffix = options.transparentBackground ? '_transparente' : '';
    triggerDownloadBlob(zipBlob, `${options.zipName ?? `zephyra_${slug}_izq_der`}${suffix}.zip`);
    return active.length * 2;
  }

  for (const item of active) {
    const canvas = await renderFrameToCanvas(item.frame.src, {
      size,
      transparentBackground: options.transparentBackground,
      flipHorizontal: options.flipHorizontal,
    });
    const blob = await canvasToBlob(canvas);
    const buffer = await blob.arrayBuffer();
    entries.push({
      filename: item.frame.filename,
      data: new Uint8Array(buffer),
    });
  }

  const manifest = buildAnimationManifest(
    items,
    options.fps,
    options.mode,
    options.transparentBackground,
    options.columns ?? 7,
    size,
    options.padding ?? 8,
  );

  entries.push({
    filename: 'animacion_manifest.json',
    data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
  });

  if (options.includeSpriteSheet && active.length > 0) {
    const { canvas } = await renderSpriteSheetCanvas(items, {
      columns: options.columns ?? Math.min(4, active.length),
      cellSize: Math.min(512, size),
      padding: options.padding ?? 8,
      transparentBackground: options.transparentBackground,
      flipHorizontal: options.flipHorizontal,
    });
    const sheetBlob = await canvasToBlob(canvas);
    const sheetBuffer = await sheetBlob.arrayBuffer();
    entries.push({
      filename: 'zephyra_spritesheet.png',
      data: new Uint8Array(sheetBuffer),
    });
  }

  const zipBlob = buildZipBlob(entries);
  const suffix = options.transparentBackground ? '_transparente' : '';
  triggerDownloadBlob(zipBlob, `${options.zipName ?? 'zephyra_animacion_2d'}${suffix}.zip`);
  return active.length;
}
