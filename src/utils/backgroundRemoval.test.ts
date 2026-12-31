import test from 'node:test';
import assert from 'node:assert/strict';
import { removeConnectedWhiteBackground } from './backgroundRemoval';

test('removeConnectedWhiteBackground removes outer white while preserving enclosed white pixels', () => {
  // 5x5 image:
  // Border: pure white (255,255,255)
  // Ring (1..3,1..3) except center: dark purple outline (80, 40, 140)
  // Center (2,2): pure white (255,255,255) — simulates white boot panel / eye highlight
  const w = 5;
  const h = 5;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const isRing = x >= 1 && x <= 3 && y >= 1 && y <= 3 && !(x === 2 && y === 2);
      if (isRing) {
        rgba[p] = 80;
        rgba[p + 1] = 40;
        rgba[p + 2] = 140;
        rgba[p + 3] = 255;
      } else {
        rgba[p] = 255;
        rgba[p + 1] = 255;
        rgba[p + 2] = 255;
        rgba[p + 3] = 255;
      }
    }
  }

  const out = removeConnectedWhiteBackground(rgba, w, h);

  // Outer corner (0,0) must become fully transparent
  assert.equal(out[3], 0);
  // Purple outline (1,1) must stay fully opaque
  assert.equal(out[(1 * w + 1) * 4 + 3], 255);
  // Enclosed interior white (2,2) MUST remain fully opaque!
  assert.equal(out[(2 * w + 2) * 4 + 3], 255);
});

test('removeConnectedWhiteBackground feathers anti-aliased edge gray pixels softly', () => {
  // 3x3 image with white border, mid-bright anti-aliased pixel at (1,0), purple center
  const w = 3;
  const h = 3;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    rgba[p] = 255;
    rgba[p + 1] = 255;
    rgba[p + 2] = 255;
    rgba[p + 3] = 255;
  }
  // Soft gray anti-aliased pixel on top edge (1,0)
  rgba[(0 * w + 1) * 4] = 222;
  rgba[(0 * w + 1) * 4 + 1] = 222;
  rgba[(0 * w + 1) * 4 + 2] = 222;
  // Dark center (1,1)
  rgba[(1 * w + 1) * 4] = 40;
  rgba[(1 * w + 1) * 4 + 1] = 20;
  rgba[(1 * w + 1) * 4 + 2] = 90;

  const out = removeConnectedWhiteBackground(rgba, w, h);
  const edgeAlpha = out[(0 * w + 1) * 4 + 3];
  assert.ok(edgeAlpha > 0 && edgeAlpha < 255, `Expected partial alpha, got ${edgeAlpha}`);
  assert.equal(out[(1 * w + 1) * 4 + 3], 255);
});
