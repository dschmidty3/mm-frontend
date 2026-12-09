import { readImageDpi } from './imageDpi';

// --- test fixture builders: real PNG/JPEG byte-level encoders, no external deps ---

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    let c = (crc ^ buf[i]) & 0xff;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u32be(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0, 0);
  return b;
}

function pngChunk(type, data) {
  const typeData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  return Buffer.concat([u32be(data.length), typeData, u32be(crc32(typeData))]);
}

// Builds a minimal valid 1x1 RGB PNG, optionally with a pHYs chunk declaring a
// given DPI (unit=meter) so readImageDpi has real density metadata to parse.
function buildPng({ dpi } = {}) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); // width
  ihdr.writeUInt32BE(1, 4); // height
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(2, 9); // color type: RGB

  const chunks = [sig, pngChunk('IHDR', ihdr)];

  if (dpi != null) {
    const ppm = Math.round(dpi / 0.0254);
    const phys = Buffer.alloc(9);
    phys.writeUInt32BE(ppm, 0);
    phys.writeUInt32BE(ppm, 4);
    phys.writeUInt8(1, 8); // unit = meter
    chunks.push(pngChunk('pHYs', phys));
  }

  // zlib-deflate a single-pixel raw scanline (filter byte 0 + 1 RGB pixel)
  const zlib = require('zlib');
  const idatData = zlib.deflateSync(Buffer.from([0, 255, 0, 0]));
  chunks.push(pngChunk('IDAT', idatData));
  chunks.push(pngChunk('IEND', Buffer.alloc(0)));

  return Buffer.concat(chunks);
}

// Builds a minimal JPEG with just an SOI marker + JFIF APP0 segment declaring
// a given DPI (units=1) — enough for readImageDpi, which stops at the first
// scan marker and never needs real image data.
function buildJpegWithJfif({ dpi, units = 1 } = {}) {
  const app0 = Buffer.alloc(14);
  app0.write('JFIF', 0, 'ascii');
  app0.writeUInt8(0, 4); // null terminator
  app0.writeUInt8(1, 5); // version major
  app0.writeUInt8(1, 6); // version minor
  app0.writeUInt8(units, 7); // density units (1 = dpi, 2 = dots/cm)
  app0.writeUInt16BE(dpi, 8); // Xdensity
  app0.writeUInt16BE(dpi, 10); // Ydensity
  app0.writeUInt8(0, 12); // thumbnail width
  app0.writeUInt8(0, 13); // thumbnail height

  const segLength = app0.length + 2; // includes the 2 length bytes themselves
  const app0Marker = Buffer.concat([
    Buffer.from([0xff, 0xe0]),
    (() => {
      const b = Buffer.alloc(2);
      b.writeUInt16BE(segLength, 0);
      return b;
    })(),
    app0,
  ]);

  const soi = Buffer.from([0xff, 0xd8]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x02]); // minimal start-of-scan marker to stop the walker

  return Buffer.concat([soi, app0Marker, sos]);
}

function toDataUri(buf, mime) {
  return `data:${mime};base64,${buf.toString('base64')}`;
}

describe('readImageDpi — PNG', () => {
  it('reads DPI from a pHYs chunk with unit=meter', () => {
    const dpi = readImageDpi(toDataUri(buildPng({ dpi: 300 }), 'image/png'));
    expect(dpi).toBe(300);
  });

  it('reads a low DPI value correctly (72 DPI, the classic "web image" case)', () => {
    const dpi = readImageDpi(toDataUri(buildPng({ dpi: 72 }), 'image/png'));
    expect(dpi).toBe(72);
  });

  it('returns null when there is no pHYs chunk at all', () => {
    const dpi = readImageDpi(toDataUri(buildPng({}), 'image/png'));
    expect(dpi).toBeNull();
  });
});

describe('readImageDpi — JPEG', () => {
  it('reads DPI from a JFIF APP0 segment with units=1 (dots per inch)', () => {
    const dpi = readImageDpi(toDataUri(buildJpegWithJfif({ dpi: 300, units: 1 }), 'image/jpeg'));
    expect(dpi).toBe(300);
  });

  it('converts units=2 (dots per cm) to DPI', () => {
    const dpi = readImageDpi(toDataUri(buildJpegWithJfif({ dpi: 100, units: 2 }), 'image/jpeg'));
    expect(dpi).toBe(Math.round(100 * 2.54));
  });

  it('returns null when density units is 0 (aspect-ratio only, no real DPI)', () => {
    const dpi = readImageDpi(toDataUri(buildJpegWithJfif({ dpi: 1, units: 0 }), 'image/jpeg'));
    expect(dpi).toBeNull();
  });
});

describe('readImageDpi — edge cases', () => {
  it('returns null for a non-data: URI', () => {
    expect(readImageDpi('https://example.com/image.png')).toBeNull();
  });

  it('returns null for an unsupported mime type (e.g. SVG)', () => {
    expect(readImageDpi('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBeNull();
  });

  it('returns null (not a throw) for malformed base64 data', () => {
    expect(() => readImageDpi('data:image/png;base64,!!!not-base64!!!')).not.toThrow();
    expect(readImageDpi('data:image/png;base64,!!!not-base64!!!')).toBeNull();
  });

  it('returns null for empty/missing input', () => {
    expect(readImageDpi('')).toBeNull();
    expect(readImageDpi(undefined)).toBeNull();
  });
});
