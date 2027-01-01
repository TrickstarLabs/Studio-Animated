import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Star } from 'lucide-react';
import type { AnimationFrame } from '../data/frames';
import type { StageBackdrop } from './StageView';
import {
  clampJoystickVector,
  createInitialPlaytestState,
  DEFAULT_PLAYTEST_CONFIG,
  resolvePlaytestFrame,
  stepPlaytestPhysics,
  type PlaytestAction,
  type PlaytestState,
} from '../utils/playtestLogic';
import type { SpriteDirection } from '../utils/animationLogic';

interface PlaytestViewProps {
  victoryFrames: AnimationFrame[];
  idleFrames: AnimationFrame[];
  runFrames: AnimationFrame[];
  jumpFrames: AnimationFrame[];
  backdrop: StageBackdrop;
  transparentMap: Record<string, string>;
  transparentLoading: boolean;
  onBackdropChange: (backdrop: StageBackdrop) => void;
}

const BACKDROP_OPTIONS: Array<{ id: StageBackdrop; label: string }> = [
  { id: 'white', label: 'Claro' },
  { id: 'transparent', label: 'Transparente' },
  { id: 'dark', label: 'Oscuro' },
];

const SPEED_OPTIONS: Array<{ label: string; multiplier: number }> = [
  { label: '0.75×', multiplier: 0.75 },
  { label: '1×', multiplier: 1 },
  { label: '1.4×', multiplier: 1.4 },
];

const ACTION_LABELS: Record<PlaytestAction, string> = {
  idle: 'Reposo',
  run: 'Corriendo',
  jump: 'Saltando',
  victory: 'Victoria',
};

const JOYSTICK_BASE_SIZE = 136;
const JOYSTICK_KNOB_SIZE = 54;
const JOYSTICK_MAX_RADIUS = (JOYSTICK_BASE_SIZE - JOYSTICK_KNOB_SIZE) / 2;

export function PlaytestView({
  victoryFrames,
  idleFrames,
  runFrames,
  jumpFrames,
  backdrop,
  transparentMap,
  transparentLoading,
  onBackdropChange,
}: PlaytestViewProps) {
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [joystickActive, setJoystickActive] = useState(false);
  const [jumpButtonHeld, setJumpButtonHeld] = useState(false);
  const [victoryActive, setVictoryActive] = useState(false);
  const [uiSnapshot, setUiSnapshot] = useState<{
    action: PlaytestAction;
    direction: SpriteDirection;
    frameId: string;
    frameSrc: string;
    frameTitle: string;
    frameFilename: string;
    flipHorizontal: boolean;
    x: number;
    y: number;
    vx: number;
    stickX: number;
    stickY: number;
  }>(() => {
    const initial = createInitialPlaytestState();
    const resolved = resolvePlaytestFrame(initial, victoryFrames, runFrames, jumpFrames, idleFrames);
    return {
      action: initial.action,
      direction: initial.direction,
      frameId: resolved.frame.id,
      frameSrc: resolved.frame.src,
      frameTitle: resolved.frame.title,
      frameFilename: resolved.frame.filename,
      flipHorizontal: resolved.flipHorizontal,
      x: 0,
      y: 0,
      vx: 0,
      stickX: 0,
      stickY: 0,
    };
  });

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const characterWrapRef = useRef<HTMLDivElement | null>(null);
  const characterImgRef = useRef<HTMLImageElement | null>(null);
  const frameTitleRef = useRef<HTMLSpanElement | null>(null);
  const frameFilenameRef = useRef<HTMLSpanElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);

  const boundsRef = useRef<number>(DEFAULT_PLAYTEST_CONFIG.boundsHalfWidth);
  const speedRef = useRef<number>(speedMultiplier);
  const stateRef = useRef<PlaytestState>(createInitialPlaytestState());
  const stickInputRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const keyStateRef = useRef<{ left: boolean; right: boolean; up: boolean }>({
    left: false,
    right: false,
    up: false,
  });
  const buttonDirRef = useRef<{ left: boolean; right: boolean; pointerId: number | null }>({
    left: false,
    right: false,
    pointerId: null,
  });
  const jumpQueuedRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  const victoryActiveRef = useRef(victoryActive);
  victoryActiveRef.current = victoryActive;

  const victoryFramesRef = useRef(victoryFrames);
  const idleFramesRef = useRef(idleFrames);
  const runFramesRef = useRef(runFrames);
  const jumpFramesRef = useRef(jumpFrames);
  victoryFramesRef.current = victoryFrames;
  idleFramesRef.current = idleFrames;
  runFramesRef.current = runFrames;
  jumpFramesRef.current = jumpFrames;
  speedRef.current = speedMultiplier;

  // Keep transparent URLs accessible via ref so rAF never restarts on map updates
  const transparentMapRef = useRef(transparentMap);
  transparentMapRef.current = transparentMap;
  const backdropRef = useRef(backdrop);
  backdropRef.current = backdrop;

  const allPreloadSrcs = useMemo(() => {
    const set = new Set<string>();
    for (const f of victoryFrames) {
      set.add(backdrop !== 'white' && transparentMap[f.id] ? transparentMap[f.id] : f.src);
    }
    for (const f of idleFrames) {
      set.add(backdrop !== 'white' && transparentMap[f.id] ? transparentMap[f.id] : f.src);
    }
    for (const f of runFrames) {
      set.add(backdrop !== 'white' && transparentMap[f.id] ? transparentMap[f.id] : f.src);
    }
    for (const f of jumpFrames) {
      set.add(backdrop !== 'white' && transparentMap[f.id] ? transparentMap[f.id] : f.src);
    }
    return Array.from(set);
  }, [victoryFrames, idleFrames, runFrames, jumpFrames, backdrop, transparentMap]);

  // Measure arena width so bounds keep Zephyra fully inside on mobile & desktop
  useEffect(() => {
    const node = arenaRef.current;
    if (!node) return;
    const updateBounds = () => {
      const width = node.clientWidth;
      const spriteHalfMargin = width < 520 ? 92 : 132;
      boundsRef.current = Math.max(70, Math.floor(width / 2 - spriteHalfMargin));
      if (Math.abs(stateRef.current.x) > boundsRef.current) {
        const clampedX = Math.max(-boundsRef.current, Math.min(boundsRef.current, stateRef.current.x));
        stateRef.current = { ...stateRef.current, x: clampedX };
        if (characterWrapRef.current) {
          characterWrapRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${stateRef.current.y.toFixed(1)}px, 0)`;
        }
        if (shadowRef.current) {
          shadowRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, 0px, 0) scale(1)`;
        }
      }
    };
    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Preload active frames into browser memory for instant frame swaps
  useEffect(() => {
    for (const src of allPreloadSrcs) {
      const img = new Image();
      img.src = src;
    }
  }, [allPreloadSrcs]);

  const applyKnobVisual = useCallback((knobX: number, knobY: number, immediate: boolean) => {
    const knob = joystickKnobRef.current;
    if (!knob) return;
    knob.style.transition = immediate ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)';
    knob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0)`;
  }, []);

  const updateStickFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const base = joystickBaseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const vec = clampJoystickVector(
        clientX - centerX,
        clientY - centerY,
        JOYSTICK_MAX_RADIUS,
        0.1,
      );
      stickInputRef.current = { x: vec.x, y: vec.y, active: vec.active };
      applyKnobVisual(vec.knobX, vec.knobY, true);
    },
    [applyKnobVisual],
  );

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    stickInputRef.current = { x: 0, y: 0, active: false };
    setJoystickActive(false);
    applyKnobVisual(0, 0, false);
  }, [applyKnobVisual]);

  const clearButtonMove = useCallback(() => {
    buttonDirRef.current = { left: false, right: false, pointerId: null };
  }, []);

  const clearAllInputs = useCallback(() => {
    keyStateRef.current = { left: false, right: false, up: false };
    clearButtonMove();
    jumpQueuedRef.current = false;
    setJumpButtonHeld(false);
    resetStick();
  }, [clearButtonMove, resetStick]);

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    setJoystickActive(true);
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    resetStick();
  };

  const handleDirButtonDown = (dir: 'left' | 'right', e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    buttonDirRef.current = {
      left: dir === 'left',
      right: dir === 'right',
      pointerId: e.pointerId,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handleDirButtonUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (buttonDirRef.current.pointerId === e.pointerId || buttonDirRef.current.pointerId === null) {
      clearButtonMove();
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleTriggerJump = useCallback(() => {
    if (stateRef.current.grounded) {
      jumpQueuedRef.current = true;
    }
  }, []);

  const handleToggleVictory = useCallback(() => {
    if (victoryActiveRef.current || stateRef.current.action === 'victory') {
      victoryActiveRef.current = false;
      setVictoryActive(false);
      stateRef.current = {
        ...stateRef.current,
        action: 'idle',
        animTime: 0,
        frameIndex: 0,
        victoryFinished: false,
      };
      return;
    }
    // Cancel any residual directional input so celebration starts cleanly while grounded
    if (stateRef.current.grounded) {
      stateRef.current = {
        ...stateRef.current,
        vx: 0,
        action: 'victory',
        animTime: 0,
        frameIndex: 0,
        victoryFinished: false,
      };
      victoryActiveRef.current = true;
      setVictoryActive(true);
    }
  }, []);

  const handleResetPosition = useCallback(() => {
    const fresh = createInitialPlaytestState();
    stateRef.current = fresh;
    clearAllInputs();
    victoryActiveRef.current = false;
    setVictoryActive(false);
    if (characterWrapRef.current) {
      characterWrapRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    if (shadowRef.current) {
      shadowRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      shadowRef.current.style.opacity = '0.22';
    }
    const resolved = resolvePlaytestFrame(
      fresh,
      victoryFramesRef.current,
      runFramesRef.current,
      jumpFramesRef.current,
      idleFramesRef.current,
    );
    setUiSnapshot({
      action: fresh.action,
      direction: fresh.direction,
      frameId: resolved.frame.id,
      frameSrc: resolved.frame.src,
      frameTitle: resolved.frame.title,
      frameFilename: resolved.frame.filename,
      flipHorizontal: resolved.flipHorizontal,
      x: 0,
      y: 0,
      vx: 0,
      stickX: 0,
      stickY: 0,
    });
  }, [clearAllInputs]);

  // Keyboard & global pointer safety cleanup (Arrows / WASD / Space)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'),
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keyStateRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keyStateRef.current.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          keyStateRef.current.up = true;
          handleTriggerJump();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keyStateRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keyStateRef.current.right = false;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        keyStateRef.current.up = false;
      }
    };

    const onGlobalPointerUp = (e: PointerEvent) => {
      if (buttonDirRef.current.pointerId === e.pointerId) {
        clearButtonMove();
      }
      if (activePointerIdRef.current === e.pointerId) {
        resetStick();
      }
      setJumpButtonHeld(false);
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onGlobalPointerUp);
    window.addEventListener('pointercancel', onGlobalPointerUp);
    window.addEventListener('blur', clearAllInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onGlobalPointerUp);
      window.removeEventListener('pointercancel', onGlobalPointerUp);
      window.removeEventListener('blur', clearAllInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearAllInputs, clearButtonMove, handleTriggerJump, resetStick]);

  // 60fps requestAnimationFrame physics loop with direct DOM transform writes
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let prevAction: PlaytestAction = stateRef.current.action;
    let prevDir: SpriteDirection = stateRef.current.direction;
    let prevFrameId = '';

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const keys = keyStateRef.current;
      const btn = buttonDirRef.current;
      const stick = stickInputRef.current;
      const inputLeft = keys.left || btn.left;
      const inputRight = keys.right || btn.right;
      const keyMoveX = (inputRight ? 1 : 0) - (inputLeft ? 1 : 0);
      const moveX = stick.active ? stick.x : keyMoveX;
      // Only analog joystick upward deflection triggers continuous stick jump; keyboard/button jump is edge-triggered
      const moveY = stick.active ? stick.y : 0;

      // Mirror keyboard/button input onto joystick knob visually when pointer is idle
      if (!stick.active && activePointerIdRef.current === null) {
        const visualX = keyMoveX * JOYSTICK_MAX_RADIUS;
        const visualY = (keys.up ? -0.75 : 0) * JOYSTICK_MAX_RADIUS;
        const clamped = clampJoystickVector(visualX, visualY, JOYSTICK_MAX_RADIUS, 0);
        applyKnobVisual(clamped.knobX, clamped.knobY, false);
      }

      const jumpPressed = jumpQueuedRef.current;
      jumpQueuedRef.current = false;

      const mult = speedRef.current;
      const next = stepPlaytestPhysics(
        stateRef.current,
        { moveX, moveY, jumpPressed, victoryActive: victoryActiveRef.current },
        {
          ...DEFAULT_PLAYTEST_CONFIG,
          boundsHalfWidth: boundsRef.current,
          maxSpeedX: DEFAULT_PLAYTEST_CONFIG.maxSpeedX * mult,
          runFps: DEFAULT_PLAYTEST_CONFIG.runFps * Math.max(0.85, mult),
        },
        dt,
        {
          runFrames: runFramesRef.current.length,
          jumpFrames: jumpFramesRef.current.length,
          victoryFrames: victoryFramesRef.current.length,
          idleFrames: idleFramesRef.current.length,
        },
      );
      stateRef.current = next;

      // Clear victory toggle automatically when one-shot finishes or when player moves/jumps
      if (victoryActiveRef.current && (next.victoryFinished || next.action === 'run' || next.action === 'jump')) {
        victoryActiveRef.current = false;
        setVictoryActive(false);
      }

      // Direct GPU-composited transform updates (zero React churn at 60Hz)
      if (characterWrapRef.current) {
        characterWrapRef.current.style.transform = `translate3d(${next.x.toFixed(1)}px, ${next.y.toFixed(1)}px, 0)`;
      }
      if (shadowRef.current) {
        const heightRatio = Math.max(0, Math.min(1, Math.abs(next.y) / 140));
        const scale = 1 - heightRatio * 0.42;
        const opacity = 0.22 - heightRatio * 0.12;
        shadowRef.current.style.transform = `translate3d(${next.x.toFixed(1)}px, 0px, 0) scale(${scale.toFixed(3)})`;
        shadowRef.current.style.opacity = opacity.toFixed(3);
      }

      const resolved = resolvePlaytestFrame(
        next,
        victoryFramesRef.current,
        runFramesRef.current,
        jumpFramesRef.current,
        idleFramesRef.current,
      );
      const formattedFilename =
        next.action === 'run' || next.action === 'jump' || next.action === 'idle'
          ? resolved.frame.filename.replace(
              '.png',
              next.direction === 'left' ? '_izq.png' : '_der.png',
            )
          : resolved.frame.filename;

      if (characterImgRef.current) {
        characterImgRef.current.style.transform = resolved.flipHorizontal ? 'scaleX(-1)' : 'scaleX(1)';
        const desiredSrc =
          backdropRef.current !== 'white' && transparentMapRef.current[resolved.frame.id]
            ? transparentMapRef.current[resolved.frame.id]
            : resolved.frame.src;
        if (
          characterImgRef.current.getAttribute('data-frame-id') !== resolved.frame.id ||
          characterImgRef.current.getAttribute('data-resolved-src') !== desiredSrc
        ) {
          characterImgRef.current.setAttribute('data-frame-id', resolved.frame.id);
          characterImgRef.current.setAttribute('data-resolved-src', desiredSrc);
          characterImgRef.current.src = desiredSrc;
        }
      }
      if (frameTitleRef.current && frameTitleRef.current.textContent !== resolved.frame.title) {
        frameTitleRef.current.textContent = resolved.frame.title;
      }
      if (frameFilenameRef.current && frameFilenameRef.current.textContent !== formattedFilename) {
        frameFilenameRef.current.textContent = formattedFilename;
      }

      const discreteChanged =
        next.action !== prevAction ||
        next.direction !== prevDir ||
        resolved.frame.id !== prevFrameId;

      if (discreteChanged || now - lastUiSyncRef.current >= 90) {
        prevAction = next.action;
        prevDir = next.direction;
        prevFrameId = resolved.frame.id;
        lastUiSyncRef.current = now;
        setUiSnapshot({
          action: next.action,
          direction: next.direction,
          frameId: resolved.frame.id,
          frameSrc: resolved.frame.src,
          frameTitle: resolved.frame.title,
          frameFilename: resolved.frame.filename,
          flipHorizontal: resolved.flipHorizontal,
          x: Math.round(next.x),
          y: Math.round(next.y),
          vx: Math.round(next.vx),
          stickX: Number(moveX.toFixed(2)),
          stickY: Number(moveY.toFixed(2)),
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [applyKnobVisual]);

  const activeImgSrc =
    backdrop !== 'white' && transparentMap[uiSnapshot.frameId]
      ? transparentMap[uiSnapshot.frameId]
      : uiSnapshot.frameSrc;

  const isDark = backdrop === 'dark';

  const stageSurfaceClass =
    backdrop === 'dark'
      ? 'bg-[#171620] text-white border-[#2E2C3E]'
      : backdrop === 'transparent'
        ? 'checkerboard-surface text-[#171620] border-[#E4E4EC]'
        : 'bg-white text-[#171620] border-[#E4E4EC]';

  const dirLabel = uiSnapshot.direction === 'right' ? 'Derecha →' : '← Izquierda';
  const displayedFilename =
    uiSnapshot.action === 'run' || uiSnapshot.action === 'jump' || uiSnapshot.action === 'idle'
      ? uiSnapshot.frameFilename.replace(
          '.png',
          uiSnapshot.direction === 'left' ? '_izq.png' : '_der.png',
        )
      : uiSnapshot.frameFilename;

  return (
    <section aria-label="Modo prueba con joystick" className="space-y-4">
      {/* Top bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#171620] sm:text-2xl">
            Modo prueba
          </h1>
          <p className="text-xs text-[#6B687D] sm:text-sm">
            Arrastra el joystick para correr o saltar. También puedes usar las teclas ← → ↑ o A D W.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Fondo del escenario"
            className="inline-flex items-center rounded-lg border border-[#E4E4EC] bg-white p-0.5"
          >
            {BACKDROP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onBackdropChange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                  backdrop === opt.id
                    ? 'bg-[#6D28D9] text-white'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Velocidad de movimiento"
            className="inline-flex items-center rounded-lg border border-[#E4E4EC] bg-white p-0.5"
          >
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setSpeedMultiplier(opt.multiplier)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                  speedMultiplier === opt.multiplier
                    ? 'bg-[#171620] text-white'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetPosition}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4EC] bg-white px-3 py-1.5 text-xs font-medium text-[#363447] transition-colors hover:bg-[#F3F3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Centrar
          </button>
        </div>
      </div>

      {/* Arena Stage */}
      <div
        ref={arenaRef}
        data-testid="playtest-arena"
        className={`relative h-[300px] w-full overflow-hidden rounded-xl border sm:h-[420px] ${stageSurfaceClass}`}
      >
        {/* Subtle grid */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            isDark ? 'stage-grid-overlay-dark' : 'stage-grid-overlay'
          }`}
        />

        {/* Top readout overlay */}
        <div className="pointer-events-none absolute inset-x-4 top-3 z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div
            className={`inline-flex items-center gap-4 font-medium ${
              isDark ? 'text-white/85' : 'text-[#4A485C]'
            }`}
          >
            <span>
              Estado:{' '}
              <strong className={isDark ? 'text-white' : 'text-[#171620]'}>
                {ACTION_LABELS[uiSnapshot.action]}
              </strong>
            </span>
            <span>
              Dirección:{' '}
              <strong className={isDark ? 'text-white' : 'text-[#171620]'}>{dirLabel}</strong>
            </span>
          </div>

          <div
            className={`flex items-center gap-4 font-mono tabular-nums ${
              isDark ? 'text-white/75' : 'text-[#6B687D]'
            }`}
          >
            <span>X: {uiSnapshot.x} px</span>
            <span>V: {Math.abs(uiSnapshot.vx)} px/s</span>
          </div>
        </div>

        {/* Loading indicator for auto transparency */}
        {transparentLoading && backdrop !== 'white' && (
          <div className="pointer-events-none absolute right-4 bottom-12 z-20 rounded-md bg-[#171620]/85 px-2.5 py-1 text-xs font-medium text-white">
            Procesando fondo transparente…
          </div>
        )}

        {/* Ground line and distance markers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-10"
        >
          <div
            className={`h-px w-full ${isDark ? 'bg-white/25' : 'bg-[#6D28D9]/25'}`}
          />
          <div className="relative mx-auto flex max-w-4xl items-center justify-between px-8">
            <span className={`block h-2 w-px ${isDark ? 'bg-white/20' : 'bg-[#171620]/15'}`} />
            <span className={`block h-2 w-px ${isDark ? 'bg-white/20' : 'bg-[#171620]/15'}`} />
            <span className={`block h-3 w-[2px] ${isDark ? 'bg-white/40' : 'bg-[#6D28D9]/45'}`} />
            <span className={`block h-2 w-px ${isDark ? 'bg-white/20' : 'bg-[#171620]/15'}`} />
            <span className={`block h-2 w-px ${isDark ? 'bg-white/20' : 'bg-[#171620]/15'}`} />
          </div>
        </div>

        {/* Ground contact shadow */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          style={{
            transform: 'translate3d(0px, 0px, 0) scale(1)',
            opacity: 0.22,
          }}
          className={`pointer-events-none absolute bottom-[34px] left-1/2 -ml-14 h-3.5 w-28 rounded-full blur-[3px] will-change-transform ${
            isDark ? 'bg-black' : 'bg-[#2A2242]'
          }`}
        />

        {/* Character */}
        <div
          ref={characterWrapRef}
          data-testid="playtest-character"
          data-action={uiSnapshot.action}
          data-direction={uiSnapshot.direction}
          data-x={uiSnapshot.x}
          data-y={uiSnapshot.y}
          style={{
            transform: 'translate3d(0px, 0px, 0)',
          }}
          className={`pointer-events-none absolute bottom-[38px] left-1/2 -ml-[105px] h-[210px] w-[210px] will-change-transform sm:-ml-[145px] sm:h-[290px] sm:w-[290px] ${
            backdrop === 'white' ? 'mix-blend-multiply' : ''
          }`}
        >
          <img
            ref={characterImgRef}
            data-frame-id={uiSnapshot.frameId}
            src={activeImgSrc}
            alt={`Zephyra ${ACTION_LABELS[uiSnapshot.action].toLowerCase()}`}
            draggable={false}
            className="h-full w-full select-none object-contain object-bottom transition-none"
            style={{
              transform: uiSnapshot.flipHorizontal ? 'scaleX(-1)' : 'scaleX(1)',
            }}
          />
        </div>

        {/* Active frame filename footer inside arena */}
        <div
          className={`pointer-events-none absolute inset-x-4 bottom-2.5 flex items-center justify-between text-[11px] ${
            isDark ? 'text-white/65' : 'text-[#6B687D]'
          }`}
        >
          <span ref={frameTitleRef}>{uiSnapshot.frameTitle}</span>
          <span ref={frameFilenameRef} className="font-mono">{displayedFilename}</span>
        </div>
      </div>

      {/* Joystick & Action Controller Deck */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[#E4E4EC] bg-white px-4 py-4 sm:flex-row sm:gap-5 sm:px-10 sm:py-5">
        {/* Left: Virtual Joystick */}
        <div className="flex items-center gap-4 sm:gap-5">
          <div
            ref={joystickBaseRef}
            data-testid="joystick-base"
            role="application"
            aria-label="Joystick de movimiento: arrastra hacia izquierda, derecha o arriba para saltar"
            onPointerDown={handleJoystickPointerDown}
            onPointerMove={handleJoystickPointerMove}
            onPointerUp={handleJoystickPointerUp}
            onPointerCancel={handleJoystickPointerUp}
            style={{ width: JOYSTICK_BASE_SIZE, height: JOYSTICK_BASE_SIZE }}
            className={`relative flex shrink-0 touch-none select-none items-center justify-center rounded-full border-2 bg-[#F6F6FA] transition-colors ${
              joystickActive
                ? 'border-[#6D28D9] bg-[#F1ECFD]'
                : 'border-[#D7D6E4] hover:border-[#ABA7C5]'
            } cursor-grab active:cursor-grabbing`}
          >
            {/* Crosshair guides */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-1/2 h-px -translate-y-1/2 bg-[#E0DFEA]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-5 left-1/2 w-px -translate-x-1/2 bg-[#E0DFEA]"
            />

            {/* Directional ticks */}
            <ArrowUp
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 h-3.5 w-3.5 text-[#8B889E]"
            />
            <ArrowDown
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 h-3.5 w-3.5 text-[#CFCEDA]"
            />
            <ArrowLeft
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8B889E]"
            />
            <ArrowRight
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#8B889E]"
            />

            {/* Draggable thumbstick knob */}
            <div
              ref={joystickKnobRef}
              data-testid="joystick-knob"
              style={{
                width: JOYSTICK_KNOB_SIZE,
                height: JOYSTICK_KNOB_SIZE,
                transform: 'translate3d(0px, 0px, 0)',
              }}
              className={`pointer-events-none flex items-center justify-center rounded-full border-2 shadow-md will-change-transform ${
                joystickActive
                  ? 'border-[#5B21B6] bg-[#6D28D9]'
                  : 'border-white bg-[#6D28D9]'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full bg-white/30"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs text-[#6B687D]">
            <p className="font-display text-sm font-semibold text-[#171620]">
              Control direccional
            </p>
            <p>Izquierda / derecha para correr</p>
            <p>Arriba o botón para saltar</p>
            <p className="pt-1 font-mono text-[11px] tabular-nums text-[#8B889E]">
              Eje X: {uiSnapshot.stickX.toFixed(2)} · Y: {uiSnapshot.stickY.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Right: Quick directional tap + Jump action button */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="playtest-left-btn"
            onPointerDown={(e) => handleDirButtonDown('left', e)}
            onPointerUp={handleDirButtonUp}
            onPointerCancel={handleDirButtonUp}
            onLostPointerCapture={clearButtonMove}
            aria-label="Mantener para mover a la izquierda"
            className="flex h-12 w-12 touch-none select-none items-center justify-center rounded-full border border-[#E4E4EC] bg-[#F6F6FA] text-[#363447] transition-colors hover:bg-[#ECEBF5] active:bg-[#6D28D9] active:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="playtest-right-btn"
            onPointerDown={(e) => handleDirButtonDown('right', e)}
            onPointerUp={handleDirButtonUp}
            onPointerCancel={handleDirButtonUp}
            onLostPointerCapture={clearButtonMove}
            aria-label="Mantener para mover a la derecha"
            className="flex h-12 w-12 touch-none select-none items-center justify-center rounded-full border border-[#E4E4EC] bg-[#F6F6FA] text-[#363447] transition-colors hover:bg-[#ECEBF5] active:bg-[#6D28D9] active:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="playtest-victory-btn"
            aria-pressed={victoryActive}
            onClick={handleToggleVictory}
            className={`ml-1 flex h-12 touch-none select-none items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
              victoryActive
                ? 'border-[#6D28D9] bg-[#F1ECFD] text-[#5B21B6]'
                : 'border-[#E4E4EC] bg-[#F6F6FA] text-[#363447] hover:bg-[#ECEBF5]'
            }`}
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Victoria</span>
          </button>

          <button
            type="button"
            data-testid="playtest-jump-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              setJumpButtonHeld(true);
              handleTriggerJump();
            }}
            onPointerUp={() => setJumpButtonHeld(false)}
            onPointerLeave={() => setJumpButtonHeld(false)}
            onPointerCancel={() => setJumpButtonHeld(false)}
            onClick={(e) => {
              // Only handle synthetic keyboard activation (Enter/Space) to prevent double jump with pointerdown
              if (e.detail === 0) handleTriggerJump();
            }}
            className={`ml-1 flex h-20 w-20 touch-none select-none flex-col items-center justify-center gap-0.5 rounded-full font-display text-sm font-bold text-white shadow-sm transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 ${
              jumpButtonHeld
                ? 'scale-95 bg-[#5B21B6]'
                : 'bg-[#6D28D9] hover:bg-[#5B21B6]'
            }`}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
            <span>Salto</span>
          </button>
        </div>
      </div>
    </section>
  );
}
