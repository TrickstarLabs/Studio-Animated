import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE_FRAMES, JUMP_FRAMES, RUN_FRAMES, VICTORY_FRAMES } from '../data/frames';
import {
  clampJoystickVector,
  createInitialPlaytestState,
  DEFAULT_PLAYTEST_CONFIG,
  resolvePlaytestFrame,
  stepPlaytestPhysics,
} from './playtestLogic';

test('clampJoystickVector handles zero input and radial deadzone', () => {
  const zero = clampJoystickVector(0, 0, 50, 0.12);
  assert.equal(zero.active, false);
  assert.equal(zero.magnitude, 0);
  assert.equal(zero.x, 0);
  assert.equal(zero.y, 0);

  const insideDeadzone = clampJoystickVector(4, 2, 50, 0.12);
  assert.equal(insideDeadzone.active, false);
  assert.equal(insideDeadzone.x, 0);
  assert.equal(insideDeadzone.magnitude, 0);
  assert.equal(insideDeadzone.knobX, 4);
  assert.equal(insideDeadzone.knobY, 2);
});

test('clampJoystickVector clamps deflection strictly to maxRadius', () => {
  const clamped = clampJoystickVector(120, 0, 50, 0.1);
  assert.equal(clamped.active, true);
  assert.ok(Math.abs(clamped.x - 1) < 1e-6);
  assert.ok(Math.abs(clamped.y) < 1e-6);
  assert.equal(clamped.magnitude, 1);
  assert.equal(clamped.knobX, 50);
  assert.equal(clamped.knobY, 0);

  const diag = clampJoystickVector(100, 100, 50, 0);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - 50) < 1e-6);
  assert.ok(Math.abs(diag.magnitude - 1) < 1e-6);
});

test('stepPlaytestPhysics moves character right/left and clamps to arena bounds', () => {
  const config = { ...DEFAULT_PLAYTEST_CONFIG, boundsHalfWidth: 100 };
  const counts = {
    runFrames: RUN_FRAMES.length,
    jumpFrames: JUMP_FRAMES.length,
    victoryFrames: VICTORY_FRAMES.length,
  };
  let state = createInitialPlaytestState();

  for (let i = 0; i < 40; i++) {
    state = stepPlaytestPhysics(state, { moveX: 1, moveY: 0, jumpPressed: false }, config, 0.03, counts);
  }
  assert.equal(state.direction, 'right');
  assert.equal(state.action, 'run');
  assert.equal(state.x, 100);

  for (let i = 0; i < 60; i++) {
    state = stepPlaytestPhysics(state, { moveX: -1, moveY: 0, jumpPressed: false }, config, 0.03, counts);
  }
  assert.equal(state.direction, 'left');
  assert.equal(state.action, 'run');
  assert.equal(state.x, -100);
});

test('stepPlaytestPhysics executes jump arc using directional Jump frames and lands cleanly', () => {
  const counts = {
    runFrames: RUN_FRAMES.length,
    jumpFrames: JUMP_FRAMES.length,
    victoryFrames: VICTORY_FRAMES.length,
  };
  let state = createInitialPlaytestState();

  state = stepPlaytestPhysics(
    state,
    { moveX: 0, moveY: 0, jumpPressed: true },
    DEFAULT_PLAYTEST_CONFIG,
    0.016,
    counts,
  );
  assert.equal(state.grounded, false);
  assert.equal(state.action, 'jump');
  assert.ok(state.y < 0);
  assert.ok(state.frameIndex >= 1 && state.frameIndex <= 6);

  let reachedApex = state.y;
  for (let i = 0; i < 80; i++) {
    state = stepPlaytestPhysics(
      state,
      { moveX: 0, moveY: 0, jumpPressed: false },
      DEFAULT_PLAYTEST_CONFIG,
      0.02,
      counts,
    );
    if (state.y < reachedApex) reachedApex = state.y;
  }

  assert.ok(reachedApex < -60);
  assert.equal(state.grounded, true);
  assert.equal(state.y, 0);
  assert.equal(state.action, 'idle');
});

test('stepPlaytestPhysics triggers jump when joystick is pushed upward and supports victory pose', () => {
  const counts = {
    runFrames: RUN_FRAMES.length,
    jumpFrames: JUMP_FRAMES.length,
    victoryFrames: VICTORY_FRAMES.length,
  };
  const start = createInitialPlaytestState();
  const victory = stepPlaytestPhysics(
    start,
    { moveX: 0, moveY: 0, jumpPressed: false, victoryActive: true },
    DEFAULT_PLAYTEST_CONFIG,
    0.15,
    counts,
  );
  assert.equal(victory.action, 'victory');

  const jump = stepPlaytestPhysics(
    start,
    { moveX: 0.2, moveY: -0.9, jumpPressed: false },
    DEFAULT_PLAYTEST_CONFIG,
    0.016,
    counts,
  );
  assert.equal(jump.grounded, false);
  assert.equal(jump.action, 'jump');
  assert.equal(jump.direction, 'right');
});

test('stepPlaytestPhysics runs victory pose once and returns to idle instead of looping infinitely', () => {
  const counts = {
    runFrames: RUN_FRAMES.length,
    jumpFrames: JUMP_FRAMES.length,
    victoryFrames: VICTORY_FRAMES.length,
    idleFrames: IDLE_FRAMES.length,
  };
  let state = createInitialPlaytestState();
  let sawVictory = false;
  let sawFinished = false;
  for (let i = 0; i < 40; i++) {
    state = stepPlaytestPhysics(
      state,
      { moveX: 0, moveY: 0, jumpPressed: false, victoryActive: !sawFinished },
      DEFAULT_PLAYTEST_CONFIG,
      0.04,
      counts,
    );
    if (state.action === 'victory') sawVictory = true;
    if (state.victoryFinished) {
      sawFinished = true;
      assert.equal(state.action, 'idle');
      break;
    }
  }
  assert.equal(sawVictory, true);
  assert.equal(sawFinished, true);
});

test('stepPlaytestPhysics animates idle cycle across IDLE_FRAMES when stopped', () => {
  const counts = {
    runFrames: RUN_FRAMES.length,
    jumpFrames: JUMP_FRAMES.length,
    victoryFrames: VICTORY_FRAMES.length,
    idleFrames: IDLE_FRAMES.length,
  };
  let state = createInitialPlaytestState();
  for (let i = 0; i < 12; i++) {
    state = stepPlaytestPhysics(
      state,
      { moveX: 0, moveY: 0, jumpPressed: false },
      DEFAULT_PLAYTEST_CONFIG,
      0.05,
      counts,
    );
  }
  assert.equal(state.action, 'idle');
  assert.ok(state.frameIndex > 0 && state.frameIndex < IDLE_FRAMES.length);
});

test('resolvePlaytestFrame selects victory, idle, run, and directional jump frames with defaultFlip support', () => {
  // IDLE_FRAMES and VICTORY_FRAMES have defaultFlip: true because raw artwork faces left
  const idleRight = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), frameIndex: 2 },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
    IDLE_FRAMES,
  );
  assert.equal(idleRight.frame.id, IDLE_FRAMES[2].id);
  assert.equal(idleRight.flipHorizontal, true);

  const idleLeft = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), direction: 'left', frameIndex: 2 },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
    IDLE_FRAMES,
  );
  assert.equal(idleLeft.frame.id, IDLE_FRAMES[2].id);
  assert.equal(idleLeft.flipHorizontal, false);

  const victoryRight = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'victory', direction: 'right', frameIndex: 4 },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
    IDLE_FRAMES,
  );
  assert.equal(victoryRight.frame.id, VICTORY_FRAMES[4].id);
  assert.equal(victoryRight.flipHorizontal, true);

  const victoryLeft = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'victory', direction: 'left', frameIndex: 4 },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
    IDLE_FRAMES,
  );
  assert.equal(victoryLeft.frame.id, VICTORY_FRAMES[4].id);
  assert.equal(victoryLeft.flipHorizontal, false);

  const runningLeft = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'run', direction: 'left', frameIndex: 2 },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
  );
  assert.equal(runningLeft.frame.id, RUN_FRAMES[2].id);
  assert.equal(runningLeft.flipHorizontal, true);

  // jump-03 has defaultFlip: true because raw image faces left
  const jumpRiseRight = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'jump', direction: 'right', frameIndex: 2, grounded: false },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
  );
  assert.equal(jumpRiseRight.frame.id, JUMP_FRAMES[2].id);
  assert.equal(jumpRiseRight.flipHorizontal, true);

  const jumpRiseLeft = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'jump', direction: 'left', frameIndex: 2, grounded: false },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
  );
  assert.equal(jumpRiseLeft.frame.id, JUMP_FRAMES[2].id);
  assert.equal(jumpRiseLeft.flipHorizontal, false);

  const jumpApexLeft = resolvePlaytestFrame(
    { ...createInitialPlaytestState(), action: 'jump', direction: 'left', frameIndex: 3, grounded: false },
    VICTORY_FRAMES,
    RUN_FRAMES,
    JUMP_FRAMES,
  );
  assert.equal(jumpApexLeft.frame.id, JUMP_FRAMES[3].id);
  assert.equal(jumpApexLeft.flipHorizontal, true);
});
