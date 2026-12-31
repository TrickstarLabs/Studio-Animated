import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipBytes, crc32 } from './zipBuilder';

test('crc32 computes standard IEEE checksum for known vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('buildZipBytes produces valid PK headers and exact entry count', () => {
  const entries = [
    { filename: 'zephyra_01.txt', data: new TextEncoder().encode('frame1') },
    { filename: 'manifest.json', data: new TextEncoder().encode('{"ok":true}') },
  ];
  const zip = buildZipBytes(entries);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Local file header signature at byte 0: PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);

  // End of central directory signature at last 22 bytes: PK\x05\x06
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
});
