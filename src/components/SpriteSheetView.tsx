import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2 } from 'lucide-react';
import type { SequenceFrameState } from '../data/frames';
import {
  buildAnimationManifest,
  buildCssKeyframesSnippet,
  buildDirectionalManifest,
  calculateDirectionalSheetLayout,
  calculateSpriteSheetLayout,
  type PlaybackMode,
  type SpriteDirection,
} from '../utils/animationLogic';
import {
  downloadDirectionalSpriteSheetPng,
  downloadSpriteSheetPng,
  renderDirectionalSpriteSheetCanvas,
  renderSpriteSheetCanvas,
  triggerDownloadBlob,
} from '../utils/imageExport';

interface SpriteSheetViewProps {
  spriteTitle: string;
  spriteSlug: string;
  isDirectional: boolean;
  direction: SpriteDirection;
  sequence: SequenceFrameState[];
  fps: number;
  mode: PlaybackMode;
  flipHorizontal: boolean;
  onNotify: (message: string) => void;
}

type SheetMode = 'both' | 'right' | 'left';

export function SpriteSheetView({
  spriteTitle,
  spriteSlug,
  isDirectional,
  direction,
  sequence,
  fps,
  mode,
  flipHorizontal,
  onNotify,
}: SpriteSheetViewProps) {
  const activeItems = useMemo(() => sequence.filter((item) => item.enabled), [sequence]);
  const [columns, setColumns] = useState(4);
  const [cellSize, setCellSize] = useState(512);
  const [padding, setPadding] = useState(8);
  const [transparent, setTransparent] = useState(true);
  const [sheetMode, setSheetMode] = useState<SheetMode>(isDirectional ? 'both' : 'right');
  const [isRendering, setIsRendering] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedType, setCopiedType] = useState<'json' | 'css' | null>(null);
  const [codeTab, setCodeTab] = useState<'json' | 'css'>('css');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setSheetMode(isDirectional ? 'both' : 'right');
  }, [isDirectional]);

  const useDualDirection = isDirectional && sheetMode === 'both';
  const effectiveFlip = isDirectional
    ? sheetMode === 'left' || (sheetMode !== 'right' && direction === 'left')
    : flipHorizontal;

  const layout = useMemo(() => {
    if (useDualDirection) {
      return calculateDirectionalSheetLayout(
        activeItems.map((item) => item.frame.filename),
        cellSize,
        padding,
      );
    }
    return calculateSpriteSheetLayout(
      activeItems.map((item) => item.frame.filename),
      columns,
      cellSize,
      padding,
    );
  }, [useDualDirection, activeItems, columns, cellSize, padding]);

  const manifestJson = useMemo(() => {
    if (useDualDirection) {
      return JSON.stringify(
        buildDirectionalManifest(sequence, fps, transparent, cellSize, padding, spriteSlug),
        null,
        2,
      );
    }
    return JSON.stringify(
      buildAnimationManifest(sequence, fps, mode, transparent, columns, cellSize, padding),
      null,
      2,
    );
  }, [useDualDirection, sequence, fps, mode, transparent, columns, cellSize, padding, spriteSlug]);

  const cssSnippet = useMemo(
    () => buildCssKeyframesSnippet(sequence, fps),
    [sequence, fps],
  );

  useEffect(() => {
    let cancelled = false;
    if (activeItems.length === 0) return;

    const previewCellSize = Math.min(256, cellSize);
    const previewPadding = Math.round((padding / cellSize) * previewCellSize);
    setIsRendering(true);

    const task = useDualDirection
      ? renderDirectionalSpriteSheetCanvas(sequence, {
          cellSize: previewCellSize,
          padding: previewPadding,
          transparentBackground: transparent,
        })
      : renderSpriteSheetCanvas(sequence, {
          columns,
          cellSize: previewCellSize,
          padding: previewPadding,
          transparentBackground: transparent,
          flipHorizontal: effectiveFlip,
        });

    task
      .then(({ canvas }) => {
        if (cancelled || !previewCanvasRef.current) return;
        const target = previewCanvasRef.current;
        target.width = canvas.width;
        target.height = canvas.height;
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, target.width, target.height);
          ctx.drawImage(canvas, 0, 0);
        }
      })
      .catch(() => {
        if (!cancelled) {
          onNotify('No se pudo renderizar la vista previa de la hoja de sprites.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    useDualDirection,
    sequence,
    activeItems.length,
    columns,
    cellSize,
    padding,
    transparent,
    effectiveFlip,
    onNotify,
  ]);

  const handleDownloadSheet = async () => {
    if (activeItems.length === 0) return;
    setIsDownloading(true);
    try {
      if (useDualDirection) {
        await downloadDirectionalSpriteSheetPng(sequence, {
          cellSize,
          padding,
          transparentBackground: transparent,
          spriteSlug,
        });
      } else {
        await downloadSpriteSheetPng(sequence, {
          columns,
          cellSize,
          padding,
          transparentBackground: transparent,
          flipHorizontal: effectiveFlip,
        });
      }
      onNotify(`Hoja de sprites descargada (${layout.width} × ${layout.height} px).`);
    } catch {
      onNotify('No se pudo generar la descarga de la hoja de sprites.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadManifest = () => {
    const blob = new Blob([manifestJson], { type: 'application/json' });
    triggerDownloadBlob(blob, 'animacion_manifest.json');
    onNotify('Archivo animacion_manifest.json descargado.');
  };

  const handleCopyCode = async (type: 'json' | 'css') => {
    const content = type === 'json' ? manifestJson : cssSnippet;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      onNotify('No se pudo copiar al portapapeles.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E4E4EC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171620] sm:text-3xl">
            Hoja de sprites — {spriteTitle}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#5A586B] tabular-nums">
            {useDualDirection ? `${activeItems.length * 2} celdas (Der + Izq)` : `${activeItems.length} fotogramas`} · {layout.columns} × {layout.rows} celdas · {layout.width} × {layout.height} px
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadManifest}
            disabled={activeItems.length === 0}
            className="inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-lg border border-[#DCDCE6] bg-white px-3.5 py-2 text-sm font-medium text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar JSON
          </button>

          <button
            type="button"
            onClick={handleDownloadSheet}
            disabled={isDownloading || activeItems.length === 0}
            className="inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-lg bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#5B21B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] disabled:opacity-50"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Descargar PNG
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Sheet preview */}
        <section className="overflow-hidden rounded-xl border border-[#E4E4EC] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECECF2] px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-[#171620]">
              {useDualDirection
                ? 'Fila 1: Derecha · Fila 2: Izquierda'
                : 'Vista previa de la hoja'}
            </h2>
            {isRendering && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#6B687D]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Actualizando...
              </span>
            )}
          </div>

          <div
            className={`flex min-h-[340px] items-center justify-center overflow-auto p-6 ${
              transparent ? 'checkerboard-surface' : 'bg-white'
            }`}
          >
            {activeItems.length === 0 ? (
              <p className="text-sm text-[#5A586B]">
                Activa al menos un fotograma en el escenario para generar la hoja de sprites.
              </p>
            ) : (
              <canvas
                ref={previewCanvasRef}
                data-testid="spritesheet-canvas"
                className="max-h-[480px] max-w-full object-contain"
              />
            )}
          </div>
        </section>

        {/* Export configuration panel */}
        <aside className="space-y-5 rounded-xl border border-[#E4E4EC] bg-white p-5">
          <h2 className="font-display text-base font-semibold text-[#171620]">
            Ajustes de exportación
          </h2>

          {isDirectional && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#4A485C]">Direcciones</span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F3F8] p-1">
                {([
                  { id: 'both', label: 'Ambas' },
                  { id: 'right', label: 'Derecha' },
                  { id: 'left', label: 'Izquierda' },
                ] as Array<{ id: SheetMode; label: string }>).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSheetMode(opt.id)}
                    aria-pressed={sheetMode === opt.id}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                      sheetMode === opt.id
                        ? 'bg-white text-[#171620] shadow-xs'
                        : 'text-[#5A586B] hover:text-[#171620]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!useDualDirection && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sheet-columns" className="font-medium text-[#4A485C]">
                  Columnas
                </label>
                <span className="font-mono font-medium text-[#171620] tabular-nums">{columns}</span>
              </div>
              <input
                id="sheet-columns"
                type="range"
                min={1}
                max={Math.max(1, activeItems.length)}
                value={Math.min(columns, Math.max(1, activeItems.length))}
                onChange={(e) => setColumns(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sheet-padding" className="font-medium text-[#4A485C]">
                Separación
              </label>
              <span className="font-mono font-medium text-[#171620] tabular-nums">{padding} px</span>
            </div>
            <input
              id="sheet-padding"
              type="range"
              min={0}
              max={48}
              step={4}
              value={padding}
              onChange={(e) => setPadding(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#4A485C]">Tamaño por fotograma</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F3F8] p-1">
              {[256, 512, 1024].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setCellSize(sz)}
                  aria-pressed={cellSize === sz}
                  className={`rounded-md py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                    cellSize === sz
                      ? 'bg-white text-[#171620] shadow-xs'
                      : 'text-[#5A586B] hover:text-[#171620]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#4A485C]">Fondo</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F3F3F8] p-1">
              <button
                type="button"
                onClick={() => setTransparent(true)}
                aria-pressed={transparent}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  transparent
                    ? 'bg-white text-[#171620] shadow-xs'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                Transparente
              </button>
              <button
                type="button"
                onClick={() => setTransparent(false)}
                aria-pressed={!transparent}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  !transparent
                    ? 'bg-white text-[#171620] shadow-xs'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                Blanco
              </button>
            </div>
          </div>

          <dl className="divide-y divide-[#ECECF2] border-t border-[#ECECF2] pt-2 text-xs">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B687D]">Resolución final</dt>
              <dd className="font-mono font-medium text-[#171620] tabular-nums">
                {layout.width} × {layout.height} px
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B687D]">Filas</dt>
              <dd className="font-mono font-medium text-[#171620] tabular-nums">{layout.rows}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B687D]">Velocidad</dt>
              <dd className="font-mono font-medium text-[#171620] tabular-nums">{fps} FPS</dd>
            </div>
          </dl>
        </aside>
      </div>

      {/* Code snippets panel */}
      <section className="overflow-hidden rounded-xl border border-[#E4E4EC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECECF2] px-4 py-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#F3F3F8] p-1" role="tablist" aria-label="Código de integración">
            <button
              type="button"
              role="tab"
              aria-selected={codeTab === 'css'}
              onClick={() => setCodeTab('css')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                codeTab === 'css'
                  ? 'bg-white text-[#171620] shadow-xs'
                  : 'text-[#5A586B] hover:text-[#171620]'
              }`}
            >
              CSS @keyframes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={codeTab === 'json'}
              onClick={() => setCodeTab('json')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                codeTab === 'json'
                  ? 'bg-white text-[#171620] shadow-xs'
                  : 'text-[#5A586B] hover:text-[#171620]'
              }`}
            >
              Manifest JSON
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCopyCode(codeTab)}
            className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-[#DCDCE6] bg-white px-3 py-1.5 text-xs font-medium text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
          >
            {copiedType === codeTab ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar código
              </>
            )}
          </button>
        </div>

        <pre className="max-h-72 overflow-auto bg-[#171622] p-4 font-mono text-xs leading-relaxed text-[#E7E5F4]">
          <code>{codeTab === 'css' ? cssSnippet : manifestJson}</code>
        </pre>
      </section>
    </div>
  );
}
