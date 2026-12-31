export interface ZipFileEntry {
  filename: string;
  data: Uint8Array;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value & 0xffff, true);
}

function writeU32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value >>> 0, true);
}

/**
 * Pure TypeScript zero-dependency ZIP generator (STORE method, UTF-8 names).
 * PNG images are already compressed so STORE keeps packaging instant and lossless.
 */
export function buildZipBytes(entries: ZipFileEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.filename);
    const data = entry.data;
    const checksum = crc32(data);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    writeU32(lv, 0, 0x04034b50); // Local file header signature
    writeU16(lv, 4, 20); // Version needed
    writeU16(lv, 6, 0x0800); // UTF-8 filename flag
    writeU16(lv, 8, 0); // Method: STORE
    writeU16(lv, 10, 0); // Mod time
    writeU16(lv, 12, 0x5421); // Mod date
    writeU32(lv, 14, checksum);
    writeU32(lv, 18, data.length);
    writeU32(lv, 22, data.length);
    writeU16(lv, 26, nameBytes.length);
    writeU16(lv, 28, 0); // Extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    writeU32(cv, 0, 0x02014b50); // Central directory signature
    writeU16(cv, 4, 20); // Version made by
    writeU16(cv, 6, 20); // Version needed
    writeU16(cv, 8, 0x0800); // UTF-8 flag
    writeU16(cv, 10, 0); // Method: STORE
    writeU16(cv, 12, 0); // Mod time
    writeU16(cv, 14, 0x5421); // Mod date
    writeU32(cv, 16, checksum);
    writeU32(cv, 20, data.length);
    writeU32(cv, 24, data.length);
    writeU16(cv, 28, nameBytes.length);
    writeU16(cv, 30, 0); // Extra length
    writeU16(cv, 32, 0); // Comment length
    writeU16(cv, 34, 0); // Disk start
    writeU16(cv, 36, 0); // Internal attrs
    writeU32(cv, 38, 0); // External attrs
    writeU32(cv, 42, offset); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  writeU32(ev, 0, 0x06054b50); // End of central directory signature
  writeU16(ev, 4, 0); // Disk number
  writeU16(ev, 6, 0); // Start disk
  writeU16(ev, 8, entries.length);
  writeU16(ev, 10, entries.length);
  writeU32(ev, 12, centralSize);
  writeU32(ev, 16, offset);
  writeU16(ev, 20, 0); // Comment length

  const totalLength = offset + centralSize + endRecord.length;
  const output = new Uint8Array(totalLength);
  let writePos = 0;
  for (const part of localParts) {
    output.set(part, writePos);
    writePos += part.length;
  }
  for (const part of centralParts) {
    output.set(part, writePos);
    writePos += part.length;
  }
  output.set(endRecord, writePos);

  return output;
}

export function buildZipBlob(entries: ZipFileEntry[]): Blob {
  const bytes = buildZipBytes(entries);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buffer], { type: 'application/zip' });
}
