import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSequenceState, SPRITE_COLLECTIONS } from '../data/frames';
import {
  buildAnimationManifest,
  buildCssKeyframesSnippet,
  buildDirectionalManifest,
  calculateDirectionalSheetLayout,
  calculateSpriteSheetLayout,
  expandSequenceSlots,
  findFirstSlotForSequenceIndex,
  formatDirectionalFilename,
  getNextPlaybackStep,
  reorderSequence,
} from './animationLogic';

test('expandSequenceSlots skips disabled frames and expands holds', () => {
  const seq = createInitialSequenceState();
  seq[0].hold = 2;
  seq[1].enabled = false;
  seq[2].hold = 3;
  const slots = expandSequenceSlots(seq.slice(0, 3));
  assert.equal(slots.length, 5);
  assert.deepEqual(
    slots.map((s) => s.sequenceIndex),
    [0, 0, 2, 2, 2],
  );
});

test('getNextPlaybackStep loops cleanly', () => {
  const s1 = getNextPlaybackStep({ slotIndex: 2, direction: 1, playing: true }, 3, 'loop');
  assert.equal(s1.slotIndex, 0);
  assert.equal(s1.playing, true);
});

test('getNextPlaybackStep reverses cleanly in ping-pong mode', () => {
  const atEnd = getNextPlaybackStep(
    { slotIndex: 2, direction: 1, playing: true },
    3,
    'ping-pong',
  );
  assert.equal(atEnd.slotIndex, 1);
  assert.equal(atEnd.direction, -1);

  const atStart = getNextPlaybackStep(
    { slotIndex: 0, direction: -1, playing: true },
    3,
    'ping-pong',
  );
  assert.equal(atStart.slotIndex, 1);
  assert.equal(atStart.direction, 1);
});

test('getNextPlaybackStep stops on final frame in once mode', () => {
  const step = getNextPlaybackStep({ slotIndex: 2, direction: 1, playing: true }, 3, 'once');
  assert.equal(step.slotIndex, 2);
  assert.equal(step.playing, false);
});

test('findFirstSlotForSequenceIndex finds matching slot or falls back to 0', () => {
  const slots = [
    { sequenceIndex: 0, frameId: 'a' },
    { sequenceIndex: 0, frameId: 'a' },
    { sequenceIndex: 2, frameId: 'c' },
  ];
  assert.equal(findFirstSlotForSequenceIndex(slots, 2), 2);
  assert.equal(findFirstSlotForSequenceIndex(slots, 99), 0);
});

test('reorderSequence moves frame cleanly without mutating input', () => {
  const original = ['a', 'b', 'c', 'd'];
  const moved = reorderSequence(original, 0, 2);
  assert.deepEqual(original, ['a', 'b', 'c', 'd']);
  assert.deepEqual(moved, ['b', 'c', 'a', 'd']);
});

test('calculateSpriteSheetLayout computes dimensions and cell rectangles accurately', () => {
  const layout = calculateSpriteSheetLayout(['a.png', 'b.png', 'c.png', 'd.png', 'e.png'], 3, 200, 10);
  assert.equal(layout.columns, 3);
  assert.equal(layout.rows, 2);
  assert.equal(layout.width, 3 * 200 + 4 * 10);
  assert.equal(layout.height, 2 * 200 + 3 * 10);
  assert.equal(layout.placements[4].x, 10 + 1 * 210);
  assert.equal(layout.placements[4].y, 10 + 1 * 210);
});

test('buildAnimationManifest and buildCssKeyframesSnippet produce valid exports', () => {
  const seq = createInitialSequenceState();
  const manifest = buildAnimationManifest(seq, 6, 'loop', true, 4, 512, 8);
  assert.equal(manifest.totalFrames, 7);
  assert.equal(manifest.spriteSheet.columns, 4);
  assert.equal(manifest.spriteSheet.rows, 2);
  assert.equal(manifest.frames[0].filename, 'zephyra_01_saludo.png');

  const css = buildCssKeyframesSnippet(seq, 6);
  assert.match(css, /@keyframes zephyra-ciclo/);
  assert.match(css, /zephyra_01_saludo\.png/);
  assert.match(css, /zephyra_07_regreso\.png/);
});

test('sprite collections include Pose de victoria, directional idle (5x2), directional run (5x2), and directional jump (8x2)', () => {
  assert.equal(SPRITE_COLLECTIONS.length, 4);
  assert.equal(SPRITE_COLLECTIONS[0].id, 'victory');
  assert.equal(SPRITE_COLLECTIONS[0].name, 'Pose de victoria');
  assert.equal(SPRITE_COLLECTIONS[0].frames.length, 7);
  assert.ok(SPRITE_COLLECTIONS[0].frames.every((frame) => frame.defaultFlip === true));
  assert.ok(SPRITE_COLLECTIONS[0].frames.every((frame) => Math.abs(frame.offsetY) <= 4));

  const idleSeq = createInitialSequenceState('idle');
  assert.equal(idleSeq.length, 5);
  assert.equal(SPRITE_COLLECTIONS[1].id, 'idle');
  assert.equal(SPRITE_COLLECTIONS[1].isDirectional, true);
  assert.ok(idleSeq.every((item) => item.frame.defaultFlip === true));
  assert.equal(idleSeq[2].frame.title, 'Parpadeo');

  const idleManifest = buildDirectionalManifest(idleSeq, 5, true, 256, 8, 'reposo');
  assert.equal(idleManifest.sprite, 'reposo_bidireccional');
  assert.equal(idleManifest.spriteSheet.image, 'zephyra_reposo_direcciones.png');
  assert.equal(idleManifest.spriteSheet.columns, 5);
  assert.equal(idleManifest.spriteSheet.rows, 2);

  const runSeq = createInitialSequenceState('run');
  assert.equal(runSeq.length, 5);

  const jumpSeq = createInitialSequenceState('jump');
  assert.equal(jumpSeq.length, 8);
  assert.equal(jumpSeq[2].frame.defaultFlip, true);
  assert.equal(jumpSeq[5].frame.title, 'Preparación de toque');
  assert.equal(jumpSeq[6].frame.title, 'Primer contacto');
  assert.equal(jumpSeq[7].frame.title, 'Aterrizaje');

  assert.equal(
    formatDirectionalFilename('zephyra_correr_01_contacto.png', 'right', false),
    'zephyra_correr_01_contacto_der.png',
  );
  assert.equal(
    formatDirectionalFilename('zephyra_salto_03_ascenso.png', 'left', true),
    'zephyra_salto_03_ascenso_izq_transparente.png',
  );

  const layout = calculateDirectionalSheetLayout(
    runSeq.map((item) => item.frame.filename),
    256,
    8,
  );
  assert.equal(layout.columns, 5);
  assert.equal(layout.rows, 2);
  assert.equal(layout.right.length, 5);
  assert.equal(layout.left.length, 5);
  assert.equal(layout.left[0].y, 8 + 256 + 8);

  const jumpManifest = buildDirectionalManifest(jumpSeq, 10, true, 256, 8, 'salto');
  assert.equal(jumpManifest.sprite, 'salto_bidireccional');
  assert.equal(jumpManifest.spriteSheet.image, 'zephyra_salto_direcciones.png');
  assert.equal(jumpManifest.spriteSheet.columns, 8);
  assert.equal(jumpManifest.spriteSheet.rows, 2);
  assert.equal(jumpManifest.directions.right.length, 8);
  assert.equal(jumpManifest.directions.left.length, 8);
});
