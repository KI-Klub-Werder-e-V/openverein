import { crc32, deflateSync, inflateSync } from 'node:zlib';

export const MAX_SIGNATURE_BYTES = 200_000;
const MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_W = 2000;
const MAX_H = 1000;

function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(4 + body.length + 4);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 4 + body.length);
  return out;
}

/**
 * Checks a drawn signature at the trust boundary: a PNG data URL of at most 200 KB that the signature pad could have
 * made (8-bit RGBA, not interlaced, sane size, valid chunk order and checksums, nothing after IEND) and that is not
 * blank. Returns a canonical re-encoding (IHDR, IDAT, IEND only), so no other reader ever sees the sender's bytes,
 * or a German reason.
 */
export function parseSignature(dataUrl: string): { png: Buffer } | { error: string } {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) return { error: 'Die Unterschrift muss ein PNG-Bild sein.' };
  const png = Buffer.from(m[1]!, 'base64');
  if (png.length > MAX_SIGNATURE_BYTES) return { error: 'Die Unterschrift ist zu groß.' };
  const invalid = { error: 'Die Unterschrift ist kein gültiges PNG-Bild.' };
  if (png.length < 8 || !png.subarray(0, 8).equals(MAGIC)) return invalid;
  let ihdr: Buffer | undefined;
  const idat: Buffer[] = [];
  let idatDone = false;
  let off = 8;
  for (let ended = false; !ended; ) {
    if (off + 12 > png.length) return invalid;
    const len = png.readUInt32BE(off);
    if (off + 12 + len > png.length) return invalid;
    const type = png.toString('latin1', off + 4, off + 8);
    if (crc32(png.subarray(off + 4, off + 8 + len)) !== png.readUInt32BE(off + 8 + len)) return invalid;
    const data = png.subarray(off + 8, off + 8 + len);
    // IHDR exactly once and first; IDAT chunks back to back; IEND last.
    if ((off === 8) !== (type === 'IHDR')) return invalid;
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') {
      if (idatDone) return invalid;
      idat.push(data);
    } else {
      if (idat.length) idatDone = true;
      if (type === 'IEND') { if (len !== 0) return invalid; ended = true; }
      // An unknown critical chunk (upper-case first letter) changes how the image reads; ancillary ones are dropped.
      else if (type.charCodeAt(0) < 0x61) return invalid;
    }
    off += 12 + len;
  }
  if (off !== png.length || !ihdr || ihdr.length !== 13 || !idat.length) return invalid;
  const w = ihdr.readUInt32BE(0);
  const h = ihdr.readUInt32BE(4);
  // 8 bit, RGBA, deflate, standard filters, not interlaced: what a canvas exports.
  if (!w || !h || w > MAX_W || h > MAX_H || ihdr[8] !== 8 || ihdr[9] !== 6 || ihdr[10] !== 0 || ihdr[11] !== 0 || ihdr[12] !== 0) return invalid;
  const stride = 1 + w * 4;
  let raw: Buffer;
  try {
    // The cap stops a small file from inflating into gigabytes.
    raw = inflateSync(Buffer.concat(idat), { maxOutputLength: stride * h });
  } catch {
    return invalid;
  }
  if (raw.length !== stride * h) return invalid;
  // The first non-zero pixel byte passes every PNG filter unchanged (all its neighbours are zero), so an image is
  // fully transparent exactly when every filtered pixel byte is zero.
  let blank = true;
  for (let y = 0; y < h; y++) {
    if (raw[y * stride]! > 4) return invalid;
    for (let i = y * stride + 1; blank && i < (y + 1) * stride; i++) if (raw[i] !== 0) blank = false;
  }
  if (blank) return { error: 'Die Unterschrift ist leer.' };
  return { png: Buffer.concat([MAGIC, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]) };
}
