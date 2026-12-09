// mm/src/utils/imageDpi.js
// Minimal PNG/JPEG DPI readers, used to flag images against KDP's stated
// image-resolution rule (300 DPI required; under 200 DPI is explicitly
// "low resolution" per KDP's Format Images in Your Book guide). Reads the
// density metadata embedded in the image bytes themselves — no network,
// no canvas upscaling tricks. Returns null (unknown), never a guess, when
// a file has no density metadata — extremely common for web-sourced images
// that were never DPI-tagged, so null must not be treated as "violates".

function dataUriToBytes(dataUri) {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUri || '');
  if (!match) return null;
  try {
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return { mime: match[1], bytes };
  } catch {
    return null;
  }
}

function readUint32BE(bytes, offset) {
  return (bytes[offset] * 0x1000000) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
}

// PNG: an optional pHYs chunk stores pixels-per-unit for X/Y and a unit flag
// (1 = meters). DPI = pixelsPerMeter * 0.0254. No pHYs chunk => unknown DPI.
function readPngDpi(bytes) {
  let offset = 8; // past the 8-byte PNG signature
  while (offset + 8 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const dataStart = offset + 8;

    if (type === 'pHYs' && dataStart + 9 <= bytes.length) {
      const ppuX = readUint32BE(bytes, dataStart);
      const unit = bytes[dataStart + 8];
      return unit === 1 ? Math.round(ppuX * 0.0254) : null;
    }
    if (type === 'IDAT') return null; // pHYs always precedes IDAT if present at all

    offset = dataStart + length + 4; // + 4 for the chunk's trailing CRC
  }
  return null;
}

// JPEG: the JFIF APP0 segment (marker 0xFFE0) stores density units (1 = DPI,
// 2 = dots/cm) and X/Y density. Some JPEGs carry Exif resolution instead of
// JFIF — this reader only covers JFIF, the more common case for stock photos.
function readJpegDpi(bytes) {
  let offset = 2; // past SOI marker (0xFFD8)
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    const segLength = (bytes[offset + 2] << 8) | bytes[offset + 3];

    if (marker === 0xe0 && segLength >= 14) {
      const identifier = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
      if (identifier === 'JFIF') {
        const units = bytes[offset + 11];
        const xDensity = (bytes[offset + 12] << 8) | bytes[offset + 13];
        if (units === 1) return xDensity;
        if (units === 2) return Math.round(xDensity * 2.54);
        return null;
      }
    }
    if (marker === 0xda) return null; // start of scan — no more metadata segments follow
    offset += 2 + segLength;
  }
  return null;
}

/**
 * Reads embedded DPI from a data: URI image. Supports PNG and JPEG; any
 * other format (or a PNG/JPEG with no density metadata) returns null.
 * Callers must treat null as "unknown resolution", not as a violation.
 */
export function readImageDpi(dataUri) {
  const parsed = dataUriToBytes(dataUri);
  if (!parsed) return null;

  try {
    if (parsed.mime.includes('png')) return readPngDpi(parsed.bytes);
    if (parsed.mime.includes('jpeg') || parsed.mime.includes('jpg')) return readJpegDpi(parsed.bytes);
  } catch (err) {
    console.warn('[imageDpi] Could not parse image metadata:', err);
  }
  return null;
}
