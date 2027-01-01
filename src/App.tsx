import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilesGalleryView } from './components/FilesGalleryView';
import { Header, type StudioTab } from './components/Header';
import { PlaytestView } from './components/PlaytestView';
import { SpriteSheetView } from './components/SpriteSheetView';
import { SpriteSwitcher } from './components/SpriteSwitcher';
import { StageView, type StageBackdrop } from './components/StageView';
import {
  createInitialSequenceState,
  getSpriteDefinition,
  SPRITE_COLLECTIONS,
  type AnimationFrame,
  type SequenceFrameState,
  type SpriteId,
} from './data/frames';
import {
  expandSequenceSlots,
  findFirstSlotForSequenceIndex,
  formatDirectionalFilename,
  getNextPlaybackStep,
  reorderSequence,
  type PlaybackMode,
  type SpriteDirection,
} from './utils/animationLogic';
import {
  downloadAllFramesZip,
  downloadSingleFramePng,
  getTransparentFrameDataUrl,
} from './utils/imageExport';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('escenario');
  const [activeSpriteId, setActiveSpriteId] = useState<SpriteId>('victory');
  const [sequencesBySprite, setSequencesBySprite] = useState<Record<SpriteId, SequenceFrameState[]>>(() => ({
    victory: createInitialSequenceState('victory'),
    idle: createInitialSequenceState('idle'),
    run: createInitialSequenceState('run'),
    jump: createInitialSequenceState('jump'),
  }));
  const [fpsBySprite, setFpsBySprite] = useState<Record<SpriteId, number>>(() => ({
    victory: getSpriteDefinition('victory').defaultFps,
    idle: getSpriteDefinition('idle').defaultFps,
    run: getSpriteDefinition('run').defaultFps,
    jump: getSpriteDefinition('jump').defaultFps,
  }));

  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState<PlaybackMode>('loop');
  const [backdrop, setBackdrop] = useState<StageBackdrop>('white');
  const [onionSkin, setOnionSkin] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [verticalMotion, setVerticalMotion] = useState(true);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [runDirection, setRunDirection] = useState<SpriteDirection>('right');
  const [runnerOffsetX, setRunnerOffsetX] = useState(0);
  const [isKeyMoving, setIsKeyMoving] = useState(false);
  const [exportTransparent, setExportTransparent] = useState(true);
  const [slotIndex, setSlotIndex] = useState(0);
  const [playDirection, setPlayDirection] = useState<1 | -1>(1);
  const [transparentMap, setTransparentMap] = useState<Record<string, string>>({});
  const [transparentLoading, setTransparentLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const heldDirRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  const activeSprite = getSpriteDefinition(activeSpriteId);
  const sequence = sequencesBySprite[activeSpriteId];
  const fps = fpsBySprite[activeSpriteId];

  const slots = useMemo(() => expandSequenceSlots(sequence), [sequence]);
  const safeSlotIndex = slots.length === 0 ? 0 : Math.min(slotIndex, slots.length - 1);
  const activeSequenceIndex = slots[safeSlotIndex]?.sequenceIndex ?? 0;

  const previousFrame = useMemo<AnimationFrame | null>(() => {
    if (slots.length <= 1) return null;
    for (let step = 1; step < slots.length; step++) {
      const idx = (safeSlotIndex - step + slots.length) % slots.length;
      const seqIdx = slots[idx].sequenceIndex;
      if (seqIdx !== activeSequenceIndex) {
        return sequence[seqIdx]?.frame ?? null;
      }
    }
    return null;
  }, [slots, safeSlotIndex, activeSequenceIndex, sequence]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Playback timer
  useEffect(() => {
    if (!playing || activeTab !== 'escenario' || slots.length <= 1) return;
    const intervalMs = Math.max(40, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setSlotIndex((prevIdx) => {
        const next = getNextPlaybackStep(
          { slotIndex: prevIdx, direction: playDirection, playing: true },
          slots.length,
          mode,
        );
        setPlayDirection(next.direction);
        if (!next.playing) setPlaying(false);
        return next.slotIndex;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [playing, activeTab, slots.length, fps, mode, playDirection]);

  // Smooth horizontal runner movement when holding Left/Right or A/D on Correr sprite
  useEffect(() => {
    if (!activeSprite.isDirectional || activeTab !== 'escenario') {
      heldDirRef.current = { left: false, right: false };
      setIsKeyMoving(false);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { left, right } = heldDirRef.current;
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      if (moveDir !== 0) {
        const speedPxPerSec = Math.max(140, fps * 28);
        setRunnerOffsetX((prev) => {
          const next = prev + moveDir * speedPxPerSec * dt;
          return Math.max(-220, Math.min(220, next));
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeSprite.isDirectional, activeTab, fps]);

  // Pre-compute transparent data URLs only when needed
  const needsTransparencyPreview =
    backdrop !== 'white' || (activeTab === 'archivos' && exportTransparent);

  const transparencyTargets = useMemo(() => {
    if (activeTab === 'prueba') {
      return [
        ...sequencesBySprite.victory,
        ...sequencesBySprite.idle,
        ...sequencesBySprite.run,
        ...sequencesBySprite.jump,
      ];
    }
    return sequence;
  }, [activeTab, sequencesBySprite.victory, sequencesBySprite.idle, sequencesBySprite.run, sequencesBySprite.jump, sequence]);

  useEffect(() => {
    if (!needsTransparencyPreview) return;
    const missing = transparencyTargets.filter((item) => !transparentMap[item.frame.id]);
    if (missing.length === 0) return;

    let cancelled = false;
    setTransparentLoading(true);

    Promise.all(
      missing.map(async (item) => {
        const dataUrl = await getTransparentFrameDataUrl(item.frame.src, 768);
        return [item.frame.id, dataUrl] as const;
      }),
    )
      .then((pairs) => {
        if (cancelled) return;
        setTransparentMap((prev) => {
          const next = { ...prev };
          for (const [id, url] of pairs) next[id] = url;
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) {
          showToast('No se pudo procesar la transparencia automática en este navegador.');
        }
      })
      .finally(() => {
        if (!cancelled) setTransparentLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [needsTransparencyPreview, transparencyTargets, transparentMap, showToast]);

  const handleTogglePlay = useCallback(() => {
    if (slots.length === 0) return;
    setPlaying((prev) => {
      if (!prev && mode === 'once' && safeSlotIndex >= slots.length - 1) {
        setSlotIndex(0);
      }
      return !prev;
    });
  }, [slots.length, mode, safeSlotIndex]);

  const handleStepFrame = useCallback(
    (delta: 1 | -1) => {
      if (sequence.length === 0) return;
      setPlaying(false);
      const nextSeqIdx = (activeSequenceIndex + delta + sequence.length) % sequence.length;
      if (!sequence[nextSeqIdx].enabled) {
        for (let step = 1; step <= sequence.length; step++) {
          const candidate =
            (activeSequenceIndex + delta * step + sequence.length) % sequence.length;
          if (sequence[candidate].enabled) {
            setSlotIndex(findFirstSlotForSequenceIndex(slots, candidate));
            return;
          }
        }
      }
      setSlotIndex(findFirstSlotForSequenceIndex(slots, nextSeqIdx));
    },
    [sequence, activeSequenceIndex, slots],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'),
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || activeTab !== 'escenario') return;

      if (activeSprite.isDirectional) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          heldDirRef.current.left = true;
          setRunDirection('left');
          setIsKeyMoving(true);
          setPlaying(true);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          heldDirRef.current.right = true;
          setRunDirection('right');
          setIsKeyMoving(true);
          setPlaying(true);
          return;
        }
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (!activeSprite.isDirectional && e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(1);
      } else if (!activeSprite.isDirectional && e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(-1);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!activeSprite.isDirectional) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        heldDirRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        heldDirRef.current.right = false;
      }
      if (!heldDirRef.current.left && !heldDirRef.current.right) {
        setIsKeyMoving(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTab, activeSprite.isDirectional, handleTogglePlay, handleStepFrame]);

  const handleSelectSprite = (nextId: SpriteId) => {
    setActiveSpriteId(nextId);
    setSlotIndex(0);
    setPlayDirection(1);
    setRunnerOffsetX(0);
    setIsKeyMoving(false);
    heldDirRef.current = { left: false, right: false };
    setPlaying(true);
  };

  const handleFpsChange = (nextFps: number) => {
    setFpsBySprite((prev) => ({ ...prev, [activeSpriteId]: nextFps }));
  };

  const updateCurrentSequence = (updater: (prev: SequenceFrameState[]) => SequenceFrameState[]) => {
    setSequencesBySprite((prev) => ({
      ...prev,
      [activeSpriteId]: updater(prev[activeSpriteId]),
    }));
  };

  const handleSelectFrame = (seqIdx: number) => {
    setPlaying(false);
    setSlotIndex(findFirstSlotForSequenceIndex(slots, seqIdx));
  };

  const handleToggleFrameEnabled = (seqIdx: number) => {
    updateCurrentSequence((prev) => {
      const target = prev[seqIdx];
      const enabledCount = prev.filter((item) => item.enabled).length;
      if (target.enabled && enabledCount <= 1) {
        showToast('Debes mantener al menos un fotograma activo.');
        return prev;
      }
      return prev.map((item, idx) =>
        idx === seqIdx ? { ...item, enabled: !item.enabled } : item,
      );
    });
  };

  const handleChangeFrameHold = (seqIdx: number, hold: number) => {
    updateCurrentSequence((prev) =>
      prev.map((item, idx) => (idx === seqIdx ? { ...item, hold } : item)),
    );
  };

  const handleMoveFrame = (fromIndex: number, toIndex: number) => {
    updateCurrentSequence((prev) => reorderSequence(prev, fromIndex, toIndex));
    setSlotIndex(0);
  };

  const handleResetSequence = () => {
    updateCurrentSequence(() => createInitialSequenceState(activeSpriteId));
    setFpsBySprite((prev) => ({ ...prev, [activeSpriteId]: activeSprite.defaultFps }));
    setSlotIndex(0);
    setPlayDirection(1);
    setRunnerOffsetX(0);
    setMode('loop');
    setPlaying(true);
    showToast('Secuencia restablecida al orden original.');
  };

  const handleDownloadFrame = async (frame: AnimationFrame, transparent: boolean) => {
    setDownloadingId(frame.id);
    try {
      await downloadSingleFramePng(frame, {
        transparentBackground: transparent,
        size: 1024,
        flipHorizontal: activeSprite.isDirectional ? runDirection === 'left' : flipHorizontal,
        direction: activeSprite.isDirectional ? runDirection : undefined,
      });
      const outName = activeSprite.isDirectional
        ? formatDirectionalFilename(frame.filename, runDirection, transparent)
        : transparent
          ? frame.filename.replace('.png', '_transparente.png')
          : frame.filename;
      showToast(`Descargado ${outName}`);
    } catch {
      showToast('No se pudo exportar este fotograma.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadZip = async () => {
    setIsExportingZip(true);
    try {
      const spriteSlug =
        activeSpriteId === 'run'
          ? 'correr'
          : activeSpriteId === 'jump'
            ? 'salto'
            : activeSpriteId === 'idle'
              ? 'reposo'
              : 'victoria';
      const count = await downloadAllFramesZip(sequence, {
        fps,
        mode,
        transparentBackground: exportTransparent,
        flipHorizontal,
        cellSize: 1024,
        columns: Math.min(4, Math.max(1, sequence.filter((s) => s.enabled).length)),
        padding: 8,
        includeSpriteSheet: true,
        isDirectional: activeSprite.isDirectional,
        spriteSlug,
        zipName: activeSprite.isDirectional
          ? `zephyra_${spriteSlug}_izq_der`
          : 'zephyra_pose_victoria',
      });
      showToast(
        activeSprite.isDirectional
          ? `ZIP descargado con ${count} archivos PNG (derecha e izquierda), hoja ${enabledCount}×2 y manifest JSON.`
          : `ZIP descargado con ${count} archivos PNG, hoja de sprites y manifest JSON.`,
      );
    } catch {
      showToast('No se pudo crear el archivo ZIP.');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleInspectFrame = (seqIdx: number) => {
    setActiveTab('escenario');
    setPlaying(false);
    setSlotIndex(findFirstSlotForSequenceIndex(slots, seqIdx));
  };

  const enabledCount = sequence.filter((s) => s.enabled).length;
  const totalUniqueFiles = useMemo(
    () => new Set(SPRITE_COLLECTIONS.flatMap((s) => s.frames.map((f) => f.src))).size,
    [],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F6F9] text-[#171620]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onDownloadZip={handleDownloadZip}
        isExportingZip={isExportingZip}
        enabledCount={enabledCount}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
        {activeTab !== 'prueba' && (
          <SpriteSwitcher
            activeSpriteId={activeSpriteId}
            onSelectSprite={handleSelectSprite}
          />
        )}

        {activeTab === 'escenario' && (
          <StageView
            spriteTitle={activeSprite.name}
            isDirectional={activeSprite.isDirectional}
            direction={runDirection}
            runnerOffsetX={runnerOffsetX}
            isKeyMoving={isKeyMoving}
            sequence={sequence}
            slots={slots}
            activeSlotIndex={safeSlotIndex}
            activeSequenceIndex={activeSequenceIndex}
            previousFrame={previousFrame}
            playing={playing}
            fps={fps}
            mode={mode}
            backdrop={backdrop}
            onionSkin={onionSkin}
            showGrid={showGrid}
            verticalMotion={verticalMotion}
            flipHorizontal={flipHorizontal}
            transparentMap={transparentMap}
            transparentLoading={transparentLoading}
            downloadingId={downloadingId}
            onDirectionChange={setRunDirection}
            onResetRunnerPosition={() => setRunnerOffsetX(0)}
            onTogglePlay={handleTogglePlay}
            onStepPrev={() => handleStepFrame(-1)}
            onStepNext={() => handleStepFrame(1)}
            onSelectFrame={handleSelectFrame}
            onFpsChange={handleFpsChange}
            onModeChange={(nextMode) => {
              setMode(nextMode);
              setPlayDirection(1);
            }}
            onBackdropChange={setBackdrop}
            onToggleOnionSkin={() => setOnionSkin((v) => !v)}
            onToggleGrid={() => setShowGrid((v) => !v)}
            onToggleVerticalMotion={() => setVerticalMotion((v) => !v)}
            onToggleFlipHorizontal={() => setFlipHorizontal((v) => !v)}
            onToggleFrameEnabled={handleToggleFrameEnabled}
            onChangeFrameHold={handleChangeFrameHold}
            onMoveFrame={handleMoveFrame}
            onResetSequence={handleResetSequence}
            onDownloadFrame={handleDownloadFrame}
          />
        )}

        {activeTab === 'archivos' && (
          <FilesGalleryView
            spriteTitle={activeSprite.name}
            isDirectional={activeSprite.isDirectional}
            direction={runDirection}
            sequence={sequence}
            fps={fps}
            exportTransparent={exportTransparent}
            transparentMap={transparentMap}
            transparentLoading={transparentLoading}
            downloadingId={downloadingId}
            isExportingZip={isExportingZip}
            onDirectionChange={setRunDirection}
            onToggleExportTransparent={setExportTransparent}
            onDownloadFrame={handleDownloadFrame}
            onDownloadZip={handleDownloadZip}
            onInspectFrame={handleInspectFrame}
          />
        )}

        {activeTab === 'spritesheet' && (
          <SpriteSheetView
            spriteTitle={activeSprite.name}
            spriteSlug={
              activeSpriteId === 'run'
                ? 'correr'
                : activeSpriteId === 'jump'
                  ? 'salto'
                  : activeSpriteId === 'idle'
                    ? 'reposo'
                    : 'victoria'
            }
            isDirectional={activeSprite.isDirectional}
            direction={runDirection}
            sequence={sequence}
            fps={fps}
            mode={mode}
            flipHorizontal={flipHorizontal}
            onNotify={showToast}
          />
        )}

        {activeTab === 'prueba' && (
          <PlaytestView
            victoryFrames={sequencesBySprite.victory.filter((s) => s.enabled).map((s) => s.frame)}
            idleFrames={sequencesBySprite.idle.filter((s) => s.enabled).map((s) => s.frame)}
            runFrames={sequencesBySprite.run.filter((s) => s.enabled).map((s) => s.frame)}
            jumpFrames={sequencesBySprite.jump.filter((s) => s.enabled).map((s) => s.frame)}
            backdrop={backdrop}
            transparentMap={transparentMap}
            transparentLoading={transparentLoading}
            onBackdropChange={setBackdrop}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E4EC] bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[#6B687D] sm:px-6 lg:px-8">
          <span>Estudio Zephyra · {SPRITE_COLLECTIONS.length} sprites · {totalUniqueFiles} imágenes base</span>
          <span>Exportación local en PNG, ZIP y JSON</span>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-lg bg-[#171620] px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
