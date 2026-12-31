import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Grid2x2,
  Layers,
  Loader2,
  MoveVertical,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { AnimationFrame, SequenceFrameState } from '../data/frames';
import {
  formatDirectionalFilename,
  formatDurationMs,
  resolveFrameFlip,
  type PlaybackMode,
  type SpriteDirection,
  type TimelineSlot,
} from '../utils/animationLogic';

export type StageBackdrop = 'white' | 'transparent' | 'dark';

interface StageViewProps {
  spriteTitle: string;
  isDirectional: boolean;
  direction: SpriteDirection;
  runnerOffsetX: number;
  isKeyMoving: boolean;
  sequence: SequenceFrameState[];
  slots: TimelineSlot[];
  activeSlotIndex: number;
  activeSequenceIndex: number;
  previousFrame: AnimationFrame | null;
  playing: boolean;
  fps: number;
  mode: PlaybackMode;
  backdrop: StageBackdrop;
  onionSkin: boolean;
  showGrid: boolean;
  verticalMotion: boolean;
  flipHorizontal: boolean;
  transparentMap: Record<string, string>;
  transparentLoading: boolean;
  downloadingId: string | null;
  onDirectionChange: (direction: SpriteDirection) => void;
  onResetRunnerPosition: () => void;
  onTogglePlay: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onSelectFrame: (sequenceIndex: number) => void;
  onFpsChange: (fps: number) => void;
  onModeChange: (mode: PlaybackMode) => void;
  onBackdropChange: (backdrop: StageBackdrop) => void;
  onToggleOnionSkin: () => void;
  onToggleGrid: () => void;
  onToggleVerticalMotion: () => void;
  onToggleFlipHorizontal: () => void;
  onToggleFrameEnabled: (sequenceIndex: number) => void;
  onChangeFrameHold: (sequenceIndex: number, hold: number) => void;
  onMoveFrame: (fromIndex: number, toIndex: number) => void;
  onResetSequence: () => void;
  onDownloadFrame: (frame: AnimationFrame, transparent: boolean) => void;
}

const MODE_OPTIONS: Array<{ id: PlaybackMode; label: string }> = [
  { id: 'loop', label: 'Bucle' },
  { id: 'ping-pong', label: 'Ida y vuelta' },
  { id: 'once', label: 'Una vez' },
];

const BACKDROP_OPTIONS: Array<{ id: StageBackdrop; label: string }> = [
  { id: 'white', label: 'Blanco' },
  { id: 'transparent', label: 'Sin fondo' },
  { id: 'dark', label: 'Oscuro' },
];

export function StageView({
  spriteTitle,
  isDirectional,
  direction,
  runnerOffsetX,
  isKeyMoving,
  sequence,
  slots,
  activeSlotIndex,
  activeSequenceIndex,
  previousFrame,
  playing,
  fps,
  mode,
  backdrop,
  onionSkin,
  showGrid,
  verticalMotion,
  flipHorizontal,
  transparentMap,
  transparentLoading,
  downloadingId,
  onDirectionChange,
  onResetRunnerPosition,
  onTogglePlay,
  onStepPrev,
  onStepNext,
  onSelectFrame,
  onFpsChange,
  onModeChange,
  onBackdropChange,
  onToggleOnionSkin,
  onToggleGrid,
  onToggleVerticalMotion,
  onToggleFlipHorizontal,
  onToggleFrameEnabled,
  onChangeFrameHold,
  onMoveFrame,
  onResetSequence,
  onDownloadFrame,
}: StageViewProps) {
  const activeItem = sequence[activeSequenceIndex] ?? sequence[0];
  const activeFrame = activeItem?.frame;
  const useTransparentSrc = backdrop !== 'white';
  const enabledCount = sequence.filter((item) => item.enabled).length;
  const totalDurationMs = formatDurationMs(fps, Math.max(1, slots.length));

  const getFrameSrc = (frame: AnimationFrame) => {
    if (useTransparentSrc && transparentMap[frame.id]) {
      return transparentMap[frame.id];
    }
    return frame.src;
  };

  const backdropClasses =
    backdrop === 'transparent'
      ? 'checkerboard-surface'
      : backdrop === 'dark'
        ? 'bg-[#171622]'
        : 'bg-white';

  const effectiveFlip = isDirectional
    ? resolveFrameFlip(activeFrame?.defaultFlip, direction)
    : Boolean(activeFrame?.defaultFlip) !== flipHorizontal;
  const previousFlip = isDirectional
    ? resolveFrameFlip(previousFrame?.defaultFlip, direction)
    : Boolean(previousFrame?.defaultFlip) !== flipHorizontal;
  const translateY = verticalMotion && activeFrame ? activeFrame.offsetY : 0;
  const translateX = isDirectional ? runnerOffsetX : 0;
  const scaleX = effectiveFlip ? -1 : 1;
  const prevScaleX = previousFlip ? -1 : 1;
  const scaleY = verticalMotion && activeFrame ? activeFrame.scaleHint : 1;
  const displayFilename =
    activeFrame && isDirectional
      ? formatDirectionalFilename(activeFrame.filename, direction, false)
      : activeFrame?.filename ?? '';

  return (
    <div className="space-y-4">
      {/* Compact editorial intro strip */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#171620] sm:text-2xl">
            {spriteTitle}
          </h1>
          <p className="mt-0.5 text-sm text-[#5A586B] tabular-nums">
            {enabledCount} de {sequence.length} archivos activos · {totalDurationMs} ms por ciclo · {fps} FPS
            {isDirectional ? ` · Dirección: ${direction === 'left' ? 'Izquierda' : 'Derecha'}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isDirectional && Math.abs(runnerOffsetX) > 2 && (
            <button
              type="button"
              onClick={onResetRunnerPosition}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-[#DCDCE6] bg-white px-3 py-1.5 text-xs font-medium text-[#3F3D52] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
            >
              Centrar
            </button>
          )}
          <button
            type="button"
            onClick={onResetSequence}
            className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-[#DCDCE6] bg-white px-3 py-1.5 text-xs font-medium text-[#3F3D52] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restablecer orden
          </button>
        </div>
      </div>

      {/* Main 2-column studio split: Stage + Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-stretch">
        {/* Stage panel */}
        <section
          aria-label="Escenario de reproducción 2D"
          className="flex flex-col overflow-hidden rounded-xl border border-[#E4E4EC] bg-white"
        >
          {/* Stage toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECECF2] px-4 py-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#F3F3F8] p-1" role="group" aria-label="Fondo del escenario">
              {BACKDROP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onBackdropChange(opt.id)}
                  aria-pressed={backdrop === opt.id}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                    backdrop === opt.id
                      ? 'bg-white text-[#171620] shadow-xs'
                      : 'text-[#5A586B] hover:text-[#171620]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleOnionSkin}
                aria-pressed={onionSkin}
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                  onionSkin
                    ? 'border-[#6D28D9]/40 bg-[#6D28D9]/8 text-[#5B21B6]'
                    : 'border-[#E4E4EC] bg-white text-[#4A485C] hover:bg-[#F6F6FA]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Papel cebolla
              </button>

              <button
                type="button"
                onClick={onToggleVerticalMotion}
                aria-pressed={verticalMotion}
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                  verticalMotion
                    ? 'border-[#6D28D9]/40 bg-[#6D28D9]/8 text-[#5B21B6]'
                    : 'border-[#E4E4EC] bg-white text-[#4A485C] hover:bg-[#F6F6FA]'
                }`}
              >
                <MoveVertical className="h-3.5 w-3.5" aria-hidden="true" />
                Movimiento Y
              </button>

              <button
                type="button"
                onClick={onToggleGrid}
                aria-pressed={showGrid}
                aria-label="Mostrar cuadrícula guía"
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                  showGrid
                    ? 'border-[#6D28D9]/40 bg-[#6D28D9]/8 text-[#5B21B6]'
                    : 'border-[#E4E4EC] bg-white text-[#4A485C] hover:bg-[#F6F6FA]'
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
                Guía
              </button>

              {isDirectional ? (
                <div className="flex items-center gap-1 rounded-lg bg-[#F3F3F8] p-1" role="group" aria-label="Dirección del sprite">
                  <button
                    type="button"
                    onClick={() => onDirectionChange('left')}
                    aria-pressed={direction === 'left'}
                    className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                      direction === 'left'
                        ? 'bg-[#6D28D9] text-white'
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
                    className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                      direction === 'right'
                        ? 'bg-[#6D28D9] text-white'
                        : 'text-[#5A586B] hover:text-[#171620]'
                    }`}
                  >
                    Derecha
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onToggleFlipHorizontal}
                  aria-pressed={flipHorizontal}
                  aria-label="Voltear horizontalmente"
                  className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                    flipHorizontal
                      ? 'border-[#6D28D9]/40 bg-[#6D28D9]/8 text-[#5B21B6]'
                      : 'border-[#E4E4EC] bg-white text-[#4A485C] hover:bg-[#F6F6FA]'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Voltear
                </button>
              )}
            </div>
          </div>

          {/* Preview viewport */}
          <div
            data-testid="animation-stage"
            data-playing={playing ? 'true' : 'false'}
            data-active-frame={activeFrame?.filename ?? ''}
            className={`relative flex min-h-[340px] flex-1 items-center justify-center overflow-hidden px-4 pt-4 pb-11 transition-colors duration-200 sm:min-h-[365px] sm:px-6 ${backdropClasses}`}
          >
            {showGrid && (
              <>
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${
                    backdrop === 'dark' ? 'stage-grid-overlay-dark' : 'stage-grid-overlay'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-[13%] border-t border-dashed ${
                    backdrop === 'dark' ? 'border-white/25' : 'border-[#6D28D9]/30'
                  }`}
                />
              </>
            )}

            {/* Soft ground contact shadow when vertical motion is enabled */}
            {verticalMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[11.5%] h-3.5 rounded-full transition-transform duration-75"
                style={{
                  width: '160px',
                  background:
                    backdrop === 'dark'
                      ? 'radial-gradient(ellipse at center, rgba(167,139,250,0.28) 0%, rgba(167,139,250,0) 72%)'
                      : 'radial-gradient(ellipse at center, rgba(23,22,32,0.14) 0%, rgba(23,22,32,0) 72%)',
                  transform: `translateX(${translateX}px) scaleX(${activeFrame ? Math.max(0.65, 1 + activeFrame.offsetY / 80) : 1})`,
                }}
              />
            )}

            <div
              className="relative h-[270px] w-[270px] sm:h-[310px] sm:w-[310px]"
              style={{
                transform: `translateX(${translateX}px)`,
              }}
            >
              {/* Onion skin previous frame */}
              {onionSkin && previousFrame && previousFrame.id !== activeFrame?.id && (
                <img
                  src={getFrameSrc(previousFrame)}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain opacity-25"
                  style={{
                    mixBlendMode: useTransparentSrc ? 'normal' : 'multiply',
                    transform: `translateY(${verticalMotion ? previousFrame.offsetY : 0}px) scaleX(${prevScaleX})`,
                  }}
                />
              )}

              {/* Active animation frame */}
              {activeFrame && (
                <img
                  src={getFrameSrc(activeFrame)}
                  alt={`Fotograma ${activeSequenceIndex + 1}: ${activeFrame.title}`}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full select-none object-contain motion-safe-only transition-transform duration-75"
                  style={{
                    mixBlendMode: useTransparentSrc ? 'normal' : 'multiply',
                    transform: `translateY(${translateY}px) scale(${scaleX}, ${scaleY})`,
                  }}
                />
              )}

              {useTransparentSrc && transparentLoading && (
                <div
                  className={`absolute inset-0 z-20 flex items-center justify-center rounded-lg ${
                    backdrop === 'dark' ? 'bg-[#171622]/70 text-white' : 'bg-white/75 text-[#171620]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Limpiando fondo blanco...
                  </span>
                </div>
              )}
            </div>

            {/* Quiet frame position overlay text */}
            {activeFrame && (
              <div
                className={`pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 font-mono text-xs tabular-nums ${
                  backdrop === 'dark' ? 'text-white/75' : 'text-[#5A586B]'
                }`}
              >
                <span className="truncate">
                  {String(activeSequenceIndex + 1).padStart(2, '0')} / {String(sequence.length).padStart(2, '0')} · {displayFilename}
                </span>
                {isDirectional && (
                  <span className="hidden shrink-0 font-sans text-[11px] sm:inline">
                    {isKeyMoving
                      ? `Moviendo hacia la ${direction === 'left' ? 'izquierda' : 'derecha'}`
                      : 'Mantén ← / → o A / D para mover'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Transport controls bar */}
          <div className="flex flex-col gap-4 border-t border-[#ECECF2] bg-[#FCFCFE] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onStepPrev}
                aria-label="Fotograma anterior"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCDCE6] bg-white text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
              >
                <SkipBack className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={playing ? 'Pausar animación' : 'Reproducir animación'}
                className="inline-flex h-10 min-w-[126px] items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-4 text-sm font-medium text-white transition-colors hover:bg-[#5B21B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2"
              >
                {playing ? (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Reproducir
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onStepNext}
                aria-label="Siguiente fotograma"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCDCE6] bg-white text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="ml-2 hidden font-mono text-xs text-[#6B687D] tabular-nums xl:inline">
                Paso {Math.min(activeSlotIndex + 1, Math.max(1, slots.length))}/{Math.max(1, slots.length)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2.5">
                <label htmlFor="fps-slider" className="text-xs font-medium text-[#4A485C]">
                  Velocidad
                </label>
                <input
                  id="fps-slider"
                  type="range"
                  min={1}
                  max={16}
                  step={1}
                  value={fps}
                  onChange={(e) => onFpsChange(Number(e.target.value))}
                  className="studio-slider w-24 sm:w-28"
                />
                <span className="w-12 font-mono text-xs font-medium text-[#171620] tabular-nums">
                  {fps} FPS
                </span>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#EFEFF5] p-1" role="group" aria-label="Modo de reproducción">
                {MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onModeChange(opt.id)}
                    aria-pressed={mode === opt.id}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                      mode === opt.id
                        ? 'bg-white text-[#171620] shadow-xs'
                        : 'text-[#5A586B] hover:text-[#171620]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Side inspector panel */}
        <aside
          aria-label="Detalles del fotograma actual"
          className="flex flex-col justify-between rounded-xl border border-[#E4E4EC] bg-white p-4"
        >
          {activeFrame && activeItem && (
            <>
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#6D28D9]">
                      Fotograma {String(activeSequenceIndex + 1).padStart(2, '0')} · {activeFrame.phase}
                    </p>
                    <h2 className="font-display mt-1 text-xl font-semibold text-[#171620]">
                      {activeFrame.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFrameEnabled(activeSequenceIndex)}
                    aria-label={activeItem.enabled ? 'Omitir este fotograma del ciclo' : 'Incluir este fotograma en el ciclo'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4EC] text-[#4A485C] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
                  >
                    {activeItem.enabled ? (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-[#4A485C]">
                  {activeFrame.description}
                </p>

                <dl className="divide-y divide-[#ECECF2] border-y border-[#ECECF2] text-sm">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#6B687D]">Archivo</dt>
                    <dd className="truncate font-mono text-xs font-medium text-[#171620]">
                      {displayFilename}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#6B687D]">Origen</dt>
                    <dd className="font-medium text-[#171620]">
                      {activeFrame.isOriginal
                        ? 'Imagen original'
                        : activeFrame.isInBetween
                          ? 'Fotograma intermedio'
                          : 'Pose clave'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#6B687D]">Duración</dt>
                    <dd className="font-mono text-xs font-medium text-[#171620] tabular-nums">
                      {formatDurationMs(fps, activeItem.hold)} ms ({activeItem.hold}×)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#6B687D]">Desplazamiento Y</dt>
                    <dd className="font-mono text-xs font-medium text-[#171620] tabular-nums">
                      {activeFrame.offsetY > 0 ? `+${activeFrame.offsetY}` : activeFrame.offsetY} px
                    </dd>
                  </div>
                </dl>

                {/* Hold multiplier control */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#4A485C]">
                    Mantener fotograma (ritmo)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#F3F3F8] p-1">
                    {[1, 2, 3, 4].map((holdVal) => (
                      <button
                        key={holdVal}
                        type="button"
                        onClick={() => onChangeFrameHold(activeSequenceIndex, holdVal)}
                        aria-pressed={activeItem.hold === holdVal}
                        className={`rounded-md py-1.5 font-mono text-xs font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                          activeItem.hold === holdVal
                            ? 'bg-white text-[#171620] shadow-xs'
                            : 'text-[#5A586B] hover:text-[#171620]'
                        }`}
                      >
                        {holdVal}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-[#ECECF2] pt-4">
                <button
                  type="button"
                  onClick={() => onDownloadFrame(activeFrame, true)}
                  disabled={downloadingId === activeFrame.id}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#171620] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2B2938] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] disabled:opacity-50"
                >
                  {downloadingId === activeFrame.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  Descargar PNG sin fondo
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadFrame(activeFrame, false)}
                  disabled={downloadingId === activeFrame.id}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#DCDCE6] bg-white px-4 py-2 text-sm font-medium text-[#171620] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] disabled:opacity-50"
                >
                  Descargar con fondo blanco
                </button>
                <p className="pt-1 text-center text-xs text-[#6B687D]">
                  {isDirectional ? (
                    <>
                      Mantén <kbd className="font-mono text-[#3F3D52]">←</kbd>/<kbd className="font-mono text-[#3F3D52]">→</kbd> o{' '}
                      <kbd className="font-mono text-[#3F3D52]">A</kbd>/<kbd className="font-mono text-[#3F3D52]">D</kbd> para mover
                    </>
                  ) : (
                    <>
                      Atajos: <kbd className="font-mono text-[#3F3D52]">Espacio</kbd> reproducir ·{' '}
                      <kbd className="font-mono text-[#3F3D52]">←</kbd> /{' '}
                      <kbd className="font-mono text-[#3F3D52]">→</kbd> mover
                    </>
                  )}
                </p>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Horizontal interactive frame timeline */}
      <section aria-label="Línea de tiempo de fotogramas" className="rounded-xl border border-[#E4E4EC] bg-white p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#171620]">
            Línea de tiempo ({sequence.length} archivos individuales)
          </h2>
          <p className="text-xs text-[#6B687D]">
            Haz clic en un fotograma para inspeccionarlo o usa las flechas para cambiar el orden
          </p>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x">
          {sequence.map((item, idx) => {
            const isSelected = idx === activeSequenceIndex;
            const thumbSrc = useTransparentSrc && transparentMap[item.frame.id]
              ? transparentMap[item.frame.id]
              : item.frame.src;

            return (
              <div
                key={item.frame.id}
                className={`group flex w-[124px] shrink-0 snap-start flex-col overflow-hidden rounded-lg border transition-colors duration-150 ${
                  isSelected
                    ? 'border-[#6D28D9] bg-[#6D28D9]/[0.03]'
                    : 'border-[#E4E4EC] bg-[#FCFCFE] hover:border-[#C7C5D8]'
                } ${!item.enabled ? 'opacity-50' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFrame(idx)}
                  aria-label={`Seleccionar fotograma ${idx + 1}: ${item.frame.title}`}
                  aria-pressed={isSelected}
                  className={`relative aspect-square w-full overflow-hidden p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6D28D9] ${
                    backdrop === 'dark'
                      ? 'bg-[#171622]'
                      : backdrop === 'transparent'
                        ? 'checkerboard-surface-sm'
                        : 'bg-white'
                  }`}
                >
                  <img
                    src={thumbSrc}
                    alt={item.frame.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                    style={{
                      transform: (
                        isDirectional
                          ? resolveFrameFlip(item.frame.defaultFlip, direction)
                          : Boolean(item.frame.defaultFlip) !== flipHorizontal
                      )
                        ? 'scaleX(-1)'
                        : undefined,
                    }}
                  />
                </button>

                <div className="flex flex-1 flex-col justify-between gap-2 border-t border-[#ECECF2] px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-1 font-mono text-[11px] text-[#6B687D] tabular-nums">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span>{item.hold}×</span>
                    </div>
                    <p className="truncate text-xs font-medium text-[#171620]">
                      {item.frame.title}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onMoveFrame(idx, idx - 1)}
                        disabled={idx === 0}
                        aria-label={`Mover ${item.frame.title} a la izquierda`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded text-[#5A586B] hover:bg-[#ECECF4] hover:text-[#171620] disabled:opacity-30"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveFrame(idx, idx + 1)}
                        disabled={idx === sequence.length - 1}
                        aria-label={`Mover ${item.frame.title} a la derecha`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded text-[#5A586B] hover:bg-[#ECECF4] hover:text-[#171620] disabled:opacity-30"
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFrameEnabled(idx)}
                      aria-label={
                        item.enabled
                          ? `Omitir ${item.frame.title}`
                          : `Activar ${item.frame.title}`
                      }
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-[#5A586B] hover:bg-[#ECECF4] hover:text-[#171620]"
                    >
                      {item.enabled ? (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
