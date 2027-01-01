import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open, rm, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { createDeflateRaw, crc32, deflateRawSync } from 'node:zlib';
import { Problem } from '../http/problem.ts';

const LIMIT = 0xffffffff;
const MAX_ENTRIES = 65_535;

function dosDateTime(date: Date) {
  const dosTime = ((date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)) & 0xffff;
  const dosDate = (((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xffff;
  return { dosTime, dosDate };
}

function buildLocalHeader(name: Buffer, dosTime: number, dosDate: number, crc: number, compressedSize: number, uncompressedSize: number) {
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names, exact sizes (no data descriptor)
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc >>> 0, 14);
  local.writeUInt32LE(compressedSize, 18);
  local.writeUInt32LE(uncompressedSize, 22);
  local.writeUInt16LE(name.length, 26);
  return local;
}

function buildCentralHeader(name: Buffer, dosTime: number, dosDate: number, crc: number, compressedSize: number, uncompressedSize: number, offset: number) {
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0);
  c.writeUInt16LE(20, 4);
  c.writeUInt16LE(20, 6);
  c.writeUInt16LE(0x0800, 8);
  c.writeUInt16LE(8, 10);
  c.writeUInt16LE(dosTime, 12);
  c.writeUInt16LE(dosDate, 14);
  c.writeUInt32LE(crc >>> 0, 16);
  c.writeUInt32LE(compressedSize, 20);
  c.writeUInt32LE(uncompressedSize, 24);
  c.writeUInt16LE(name.length, 28);
  c.writeUInt32LE(offset, 42);
  return c;
}

function buildEndHeader(count: number, cdLength: number, cdOffset: number) {
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(cdLength, 12);
  end.writeUInt32LE(cdOffset, 16);
  return end;
}

/** Minimal ZIP writer (deflate, no ZIP64): enough for small in-memory export packages well below 4 GB. */
export function zip(files: { name: string; data: Buffer }[], date = new Date()) {
  const { dosTime, dosDate } = dosDateTime(date);
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const body = deflateRawSync(f.data);
    // No ZIP64: refuse clearly instead of failing on a 32-bit field (Buffer would throw a RangeError).
    if (f.data.length > LIMIT || offset + 30 + name.length + body.length > LIMIT) throw new Problem(413, 'export-too-large', 'Der Export ist größer als 4 GB.', 'Exporte dieser Größe gehen noch nicht; melde Dich bei der Betreuung der Installation.');
    const crc = crc32(f.data);
    parts.push(buildLocalHeader(name, dosTime, dosDate, crc, body.length, f.data.length), name, body);
    central.push(buildCentralHeader(name, dosTime, dosDate, crc, body.length, f.data.length, offset), name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  return Buffer.concat([...parts, cd, buildEndHeader(files.length, cd.length, offset)]);
}

/**
 * Streaming ZIP writer backed by a file on disk (constant memory for large exports).
 * Always writes exact CRC/sizes in the local file header (via a staging temp file for file entries),
 * so every standard reader and test unzipper works without data descriptor handling.
 */
export class ZipFileWriter {
  private readonly outPath: string;
  private readonly tempDir: string;
  private readonly dosTime: number;
  private readonly dosDate: number;
  private readonly central: Buffer[] = [];
  private handle: FileHandle | null = null;
  private offset = 0;
  private count = 0;
  private stageSeq = 0;

  constructor(outPath: string, tempDir: string, date = new Date()) {
    this.outPath = outPath;
    this.tempDir = tempDir;
    const dt = dosDateTime(date);
    this.dosTime = dt.dosTime;
    this.dosDate = dt.dosDate;
  }

  private async fh(): Promise<FileHandle> {
    if (!this.handle) this.handle = await open(this.outPath, 'w', 0o600);
    return this.handle;
  }

  private async writeAll(buf: Buffer) {
    const fh = await this.fh();
    let written = 0;
    while (written < buf.length) {
      const { bytesWritten } = await fh.write(buf, written, buf.length - written);
      written += bytesWritten;
    }
  }

  private assertFits(uncompressedSize: number, nameLen: number, compressedSize: number) {
    if (this.count + 1 > MAX_ENTRIES) {
      throw new Problem(413, 'too-large', 'Der Export ist für diese Version zu groß (über 65.535 Dateien).');
    }
    if (uncompressedSize > LIMIT || this.offset + 30 + nameLen + compressedSize > LIMIT) {
      throw new Problem(413, 'export-too-large', 'Der Export ist größer als 4 GB.', 'Exporte dieser Größe gehen noch nicht; melde Dich bei der Betreuung der Installation.');
    }
  }

  async addBuffer(entryName: string, data: Buffer): Promise<{ sha256: string }> {
    const name = Buffer.from(entryName, 'utf8');
    const body = deflateRawSync(data);
    this.assertFits(data.length, name.length, body.length);
    const crc = crc32(data);
    const sha256 = createHash('sha256').update(data).digest('hex');
    await this.writeAll(buildLocalHeader(name, this.dosTime, this.dosDate, crc, body.length, data.length));
    await this.writeAll(name);
    await this.writeAll(body);
    this.central.push(buildCentralHeader(name, this.dosTime, this.dosDate, crc, body.length, data.length, this.offset), name);
    this.offset += 30 + name.length + body.length;
    this.count++;
    return { sha256 };
  }

  async addFile(entryName: string, sourcePath: string, expectedSha256?: string): Promise<{ sha256: string }> {
    const name = Buffer.from(entryName, 'utf8');
    const stagePath = join(this.tempDir, `zip-stage-${this.stageSeq++}.tmp`);
    const deflate = createDeflateRaw();
    const stageOut = createWriteStream(stagePath);
    const hash = createHash('sha256');
    let crc = 0;
    let uncompressedSize = 0;
    let compressedSize = 0;
    let deflateErr: unknown = null;
    const deflateDone = new Promise<void>((resolve, reject) => {
      deflate.on('data', (chunk: Buffer) => {
        compressedSize += chunk.length;
        if (!stageOut.write(chunk)) {
          deflate.pause();
          stageOut.once('drain', () => deflate.resume());
        }
      });
      deflate.once('end', () => {
        stageOut.end();
      });
      deflate.once('error', reject);
      stageOut.once('finish', resolve);
      stageOut.once('error', reject);
    }).catch((err: unknown) => {
      deflateErr = err;
    });
    const src = createReadStream(sourcePath);
    try {
      for await (const chunk of src) {
        if (deflateErr) throw deflateErr;
        const b = chunk as Buffer;
        hash.update(b);
        crc = crc32(b, crc);
        uncompressedSize += b.length;
        if (!deflate.write(b)) {
          await new Promise<void>((resolve) => {
            const onDrain = () => {
              deflate.off('error', onErr);
              stageOut.off('error', onErr);
              resolve();
            };
            const onErr = (err: unknown) => {
              deflate.off('drain', onDrain);
              stageOut.off('error', onErr);
              deflateErr ??= err;
              resolve();
            };
            deflate.once('drain', onDrain);
            deflate.once('error', onErr);
            stageOut.once('error', onErr);
          });
          if (deflateErr) throw deflateErr;
        }
      }
      deflate.end();
      await deflateDone;
      if (deflateErr) throw deflateErr;
      const sha256 = hash.digest('hex');
      if (expectedSha256 && sha256 !== expectedSha256) {
        throw new Problem(500, 'integrity', 'Die gespeicherte Datei ist beschädigt (Prüfsumme stimmt nicht).');
      }
      this.assertFits(uncompressedSize, name.length, compressedSize);
      await this.writeAll(buildLocalHeader(name, this.dosTime, this.dosDate, crc, compressedSize, uncompressedSize));
      await this.writeAll(name);
      for await (const chunk of createReadStream(stagePath)) {
        await this.writeAll(chunk as Buffer);
      }
      this.central.push(buildCentralHeader(name, this.dosTime, this.dosDate, crc, compressedSize, uncompressedSize, this.offset), name);
      this.offset += 30 + name.length + compressedSize;
      this.count++;
      return { sha256 };
    } finally {
      src.destroy();
      deflate.destroy();
      stageOut.destroy();
      await rm(stagePath, { force: true });
    }
  }

  async finalize(): Promise<void> {
    const cd = Buffer.concat(this.central);
    await this.writeAll(cd);
    await this.writeAll(buildEndHeader(this.count, cd.length, this.offset));
    await this.handle?.close();
    this.handle = null;
  }

  async abort(): Promise<void> {
    await this.handle?.close().catch(() => undefined);
    this.handle = null;
  }
}

// Windows-1252 differs from Latin-1 only in 0x80–0x9F; these are the printable ones DATEV texts may contain.
const CP1252: Record<string, number> = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
/** Encodes text as Windows-1252 (DATEV's ANSI); characters it cannot hold become "?". */
export function cp1252(text: string) {
  const out = Buffer.alloc(text.length * 2);
  let n = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    out[n++] = CP1252[ch] ?? (code < 0x80 || (code >= 0xa0 && code <= 0xff) ? code : 0x3f);
  }
  return out.subarray(0, n);
}
