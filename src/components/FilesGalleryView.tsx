import { ArrowLeft, ArrowRight, Download, Loader2, Play } from 'lucide-react';
import type { AnimationFrame, SequenceFrameState } from '../data/frames';
import {
  formatDirectionalFilename,
  formatDurationMs,
  resolveFrameFlip,
  type SpriteDirection,
} from '../utils/animationLogic';

interface FilesGalleryViewProps {
  spriteTitle: string;
  isDirectional: boolean;
  direction: SpriteDirection;
  sequence: SequenceFrameState[];
  fps: number;
  exportTransparent: boolean;
  transparentMap: Record<string, string>;
  transparentLoading: boolean;
  downloadingId: string | null;
  isExportingZip: boolean;
  onDirectionChange: (direction: SpriteDirection) => void;
  onToggleExportTransparent: (value: boolean) => void;
  onDownloadFrame: (frame: AnimationFrame, transparent: boolean) => void;
  onDownloadZip: () => void;
  onInspectFrame: (sequenceIndex: number) => void;
}

export function FilesGalleryView({
  spriteTitle,
  isDirectional,
  direction,
  sequence,
  fps,
  exportTransparent,
  transparentMap,
  transparentLoading,
  downloadingId,
  isExportingZip,
  onDirectionChange,
  onToggleExportTransparent,
  onDownloadFrame,
  onDownloadZip,
  onInspectFrame,
}: FilesGalleryViewProps) {
  const enabledCount = sequence.filter((s) => s.enabled).length;
  const totalZipFiles = isDirectional ? enabledCount * 2 : enabledCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E4EC] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171620] sm:text-3xl">
            Archivos — {spriteTitle}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#5A586B]">
            {isDirectional
              ? 'Cada movimiento está disponible como archivo PNG separado de 1024 × 1024 px para la dirección derecha y espejado para la izquierda.'
              : 'Cada movimiento de Zephyra se entrega como un archivo PNG separado de 1024 × 1024 px para importarlo directamente en motores 2D, editores de vídeo o CSS.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isDirectional && (
            <div
              className="flex items-center gap-1 rounded-lg bg-[#EFEFF5] p-1"
              role="group"
              aria-label="Dirección de los archivos"
            >
              <button
                type="button"
                onClick={() => onDirectionChange('left')}
                aria-pressed={direction === 'left'}
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  direction === 'left'
                    ? 'bg-white text-[#171620] shadow-xs'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Izquierda
              </button>
              <button
                type="button"
                onClick={() => onDirectionChange('right')}
                aria-pressed={direction === 'right'}
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  direction === 'right'
                    ? 'bg-white text-[#171620] shadow-xs'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                Derecha
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div
            className="flex items-center gap-1 rounded-lg bg-[#EFEFF5] p-1"
            role="group"
            aria-label="Formato de fondo para descarga"
          >
            <button
              type="button"
              onClick={() => onToggleExportTransparent(true)}
              aria-pressed={exportTransparent}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                exportTransparent
                  ? 'bg-white text-[#171620] shadow-xs'
                  : 'text-[#5A586B] hover:text-[#171620]'
              }`}
            >
              PNG transparente
            </button>
            <button
              type="button"
              onClick={() => onToggleExportTransparent(false)}
              aria-pressed={!exportTransparent}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                !exportTransparent
                  ? 'bg-white text-[#171620] shadow-xs'
                  : 'text-[#5A586B] hover:text-[#171620]'
              }`}
            >
              Fondo blanco
            </button>
          </div>

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={isExportingZip}
            className="inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-lg border border-[#DCDCE6] bg-white px-4 py-2 text-sm font-medium text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {isExportingZip ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Descargar los {totalZipFiles} en ZIP
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sequence.map((item, idx) => {
          const { frame } = item;
          const displaySrc =
            exportTransparent && transparentMap[frame.id]
              ? transparentMap[frame.id]
              : frame.src;
          const displayFilename = isDirectional
            ? formatDirectionalFilename(frame.filename, direction, false)
            : frame.filename;

          return (
            <article
              key={frame.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#E4E4EC] bg-white"
            >
              <div
                className={`relative aspect-square w-full overflow-hidden border-b border-[#ECECF2] p-4 ${
                  exportTransparent ? 'checkerboard-surface-sm' : 'bg-white'
                }`}
              >
                <img
                  src={displaySrc}
                  alt={`Fotograma ${idx + 1}: ${frame.title}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                  style={{
                    transform: (
                      isDirectional
                        ? resolveFrameFlip(frame.defaultFlip, direction)
                        : Boolean(frame.defaultFlip)
                    )
                      ? 'scaleX(-1)'
                      : undefined,
                  }}
                />
                {exportTransparent && transparentLoading && !transparentMap[frame.id] && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/75">
                    <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <div>
                  <p className="font-mono text-xs text-[#6B687D] tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {frame.phase} · {formatDurationMs(fps, item.hold)} ms
                  </p>
                  <h2 className="font-display mt-1 text-base font-semibold text-[#171620]">
                    {frame.title}
                  </h2>
                  <p className="mt-0.5 truncate font-mono text-xs text-[#5A586B]">
                    {displayFilename}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#5A586B]">
                    {frame.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onDownloadFrame(frame, exportTransparent)}
                    disabled={downloadingId === frame.id}
                    className="inline-flex flex-1 whitespace-nowrap shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#171620] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2B2938] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] disabled:opacity-50"
                  >
                    {downloadingId === frame.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Descargar PNG
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspectFrame(idx)}
                    aria-label={`Ver ${frame.title} en el escenario`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCDCE6] bg-white text-[#3F3D52] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
