import type { AnimationFrame } from '../data/frames';
import { resolveFrameFlip, type SpriteDirection } from './animationLogic';

export type PlaytestAction = 'idle' | 'run' | 'jump' | 'victory';

export interface JoystickVector {
  /** Normalized horizontal deflection in [-1, 1] */
  x: number;
  /** Normalized vertical deflection in [-1, 1] (negative is up) */
  y: number;
  /** Magnitude in [0, 1] after deadzone scaling */
  magnitude: number;
  /** True when stick is pushed outside deadzone */
  active: boolean;
  /** Clamped pixel offset from center for visual knob rendering */
  knobX: number;
  knobY: number;
}

export interface PlaytestState {
  /** Horizontal position in px relative to arena center */
  x: number;
  /** Vertical offset in px relative to ground (<= 0 when airborne) */
  y: number;
  /** Horizontal velocity in px/s */
  vx: number;
  /** Vertical velocity in px/s (negative moves upward) */
  vy: number;
  /** Facing direction used for horizontal mirroring */
  direction: SpriteDirection;
  /** Current animation state */
  action: PlaytestAction;
  /** True when feet are resting on the ground line */
  grounded: boolean;
  /** Accumulated animation phase (frames) for current action */
  animTime: number;
  /** Active frame index within the current action sequence */
  frameIndex: number;
}

export interface PlaytestInput {
  /** Normalized joystick X in [-1, 1] */
  moveX: number;
  /** Normalized joystick Y in [-1, 1] (negative = up) */
  moveY: number;
  /** Explicit jump trigger (button / Space / W / ArrowUp) */
  jumpPressed: boolean;
  /** Optional victory celebration hold/toggle when grounded and idle */
  victoryActive?: boolean;
}

export interface PlaytestConfig {
  /** Maximum horizontal distance from center (px) */
  boundsHalfWidth: number;
  /** Maximum run speed at full deflection (px/s) */
  maxSpeedX: number;
  /** Upward jump impulse velocity (px/s, positive magnitude) */
  jumpSpeed: number;
  /** Downward gravity acceleration (px/s^2) */
  gravity: number;
  /** Horizontal acceleration response (px/s^2) */
  acceleration: number;
  /** Horizontal deceleration when idle (px/s^2) */
  friction: number;
  /** Base run cycle FPS at full speed */
  runFps: number;
  /** Base idle breathing cycle FPS */
  idleFps: number;
  /** Jump animation FPS */
  jumpFps: number;
  /** Vertical stick threshold (negative) that triggers jump */
  stickJumpThreshold: number;
}

export const DEFAULT_PLAYTEST_CONFIG: PlaytestConfig = {
  boundsHalfWidth: 320,
  maxSpeedX: 340,
  jumpSpeed: 540,
  gravity: 1480,
  acceleration: 2200,
  friction: 2400,
  runFps: 12,
  idleFps: 2,
  jumpFps: 12,
  stickJumpThreshold: -0.58,
};

export function createInitialPlaytestState(): PlaytestState {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    direction: 'right',
    action: 'idle',
    grounded: true,
    animTime: 0,
    frameIndex: 0,
  };
}

/**
 * Clamps raw pointer delta to a circular joystick boundary and applies a radial deadzone.
 */
export function clampJoystickVector(
  rawDx: number,
  rawDy: number,
  maxRadius: number,
  deadzone = 0.12,
): JoystickVector {
  const safeRadius = Math.max(1, maxRadius);
  const safeDeadzone = Math.max(0, Math.min(0.8, deadzone));
  const dist = Math.hypot(rawDx, rawDy);

  if (dist === 0) {
    return { x: 0, y: 0, magnitude: 0, active: false, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, safeRadius);
  const dirX = rawDx / dist;
  const dirY = rawDy / dist;
  const rawMag = clampedDist / safeRadius;

  if (rawMag <= safeDeadzone) {
    return {
      x: 0,
      y: 0,
      magnitude: 0,
      active: false,
      knobX: dirX * clampedDist,
      knobY: dirY * clampedDist,
    };
  }

  const scaledMag = (rawMag - safeDeadzone) / (1 - safeDeadzone);
  return {
    x: dirX * scaledMag,
    y: dirY * scaledMag,
    magnitude: scaledMag,
    active: true,
    knobX: dirX * clampedDist,
    knobY: dirY * clampedDist,
  };
}

/**
 * Advances playtest character physics and animation frame index for one delta-time tick.
 */
export function stepPlaytestPhysics(
  state: PlaytestState,
  input: PlaytestInput,
  config: PlaytestConfig,
  dtRaw: number,
  counts: { runFrames: number; jumpFrames: number; victoryFrames?: number },
): PlaytestState {
  const dt = Math.max(0, Math.min(0.05, dtRaw));
  const moveX = Math.max(-1, Math.min(1, input.moveX));
  const moveY = Math.max(-1, Math.min(1, input.moveY));
  const targetVx = moveX * config.maxSpeedX;

  let vx = state.vx;
  if (Math.abs(moveX) > 0.01) {
    const accelStep = config.acceleration * dt;
    if (vx < targetVx) {
      vx = Math.min(targetVx, vx + accelStep);
    } else if (vx > targetVx) {
      vx = Math.max(targetVx, vx - accelStep);
    }
  } else {
    const frictionStep = config.friction * dt;
    if (Math.abs(vx) <= frictionStep) {
      vx = 0;
    } else {
      vx -= Math.sign(vx) * frictionStep;
    }
  }

  let direction: SpriteDirection = state.direction;
  if (moveX < -0.05) direction = 'left';
  else if (moveX > 0.05) direction = 'right';

  let x = state.x + vx * dt;
  const half = Math.max(40, config.boundsHalfWidth);
  if (x < -half) {
    x = -half;
    if (vx < 0) vx = 0;
  } else if (x > half) {
    x = half;
    if (vx > 0) vx = 0;
  }

  let y = state.y;
  let vy = state.vy;
  let grounded = state.grounded;
  const wantsJump = input.jumpPressed || moveY <= config.stickJumpThreshold;

  if (grounded && wantsJump) {
    vy = -config.jumpSpeed;
    grounded = false;
  }

  if (!grounded) {
    vy += config.gravity * dt;
    y += vy * dt;
    if (y >= 0) {
      y = 0;
      vy = 0;
      grounded = true;
    }
  }

  const isMoving = Math.abs(vx) > 14 || Math.abs(moveX) > 0.06;
  const action: PlaytestAction = !grounded
    ? 'jump'
    : isMoving
      ? 'run'
      : input.victoryActive
        ? 'victory'
        : 'idle';

  let animTime = state.action === action ? state.animTime : 0;
  let frameIndex = 0;

  if (action === 'run') {
    const speedRatio = Math.max(0.45, Math.min(1.4, Math.abs(vx) / Math.max(1, config.maxSpeedX)));
    animTime += dt * config.runFps * speedRatio;
    const count = Math.max(1, counts.runFrames);
    frameIndex = Math.floor(animTime) % count;
  } else if (action === 'jump') {
    // Map vertical velocity arc directly across airborne jump frames (despegue -> ascenso -> ápice -> caída)
    const totalJumpCount = Math.max(1, counts.jumpFrames);
    const airtimeProgress = Math.max(
      0,
      Math.min(0.999, (vy + config.jumpSpeed) / Math.max(1, config.jumpSpeed * 2)),
    );
    const startIdx = totalJumpCount >= 6 ? 1 : 0;
    const endIdx = totalJumpCount >= 6 ? totalJumpCount - 2 : totalJumpCount - 1;
    const span = Math.max(1, endIdx - startIdx + 1);
    frameIndex = Math.min(totalJumpCount - 1, startIdx + Math.floor(airtimeProgress * span));
    animTime += dt * config.jumpFps;
  } else if (action === 'victory') {
    const count = Math.max(1, counts.victoryFrames ?? 12);
    animTime += dt * 8;
    frameIndex = Math.floor(animTime) % count;
  } else {
    animTime += dt * config.idleFps;
    frameIndex = 0;
  }

  return {
    x,
    y,
    vx,
    vy,
    direction,
    action,
    grounded,
    animTime,
    frameIndex,
  };
}

export function resolvePlaytestFrame(
  state: PlaytestState,
  victoryFrames: AnimationFrame[],
  runFrames: AnimationFrame[],
  jumpFrames: AnimationFrame[],
): { frame: AnimationFrame; flipHorizontal: boolean } {
  if (state.action === 'run' && runFrames.length > 0) {
    const idx = Math.max(0, Math.min(runFrames.length - 1, state.frameIndex));
    const frame = runFrames[idx];
    return { frame, flipHorizontal: resolveFrameFlip(frame.defaultFlip, state.direction) };
  }

  if (state.action === 'jump' && jumpFrames.length > 0) {
    const idx = Math.max(0, Math.min(jumpFrames.length - 1, state.frameIndex));
    const frame = jumpFrames[idx];
    return { frame, flipHorizontal: resolveFrameFlip(frame.defaultFlip, state.direction) };
  }

  if (state.action === 'victory' && victoryFrames.length > 0) {
    const idx = Math.max(0, Math.min(victoryFrames.length - 1, state.frameIndex));
    return { frame: victoryFrames[idx], flipHorizontal: state.direction === 'left' };
  }

  // Idle defaults to the opening salute frame of Pose de victoria
  return {
    frame: victoryFrames[0] ?? runFrames[0] ?? jumpFrames[0],
    flipHorizontal: state.direction === 'left',
  };
}
