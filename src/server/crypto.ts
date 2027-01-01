import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { PassThrough, pipeline as pipelineCb, Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { config } from './config.ts';
import type { Db } from './db.ts';
import { currentOrgKey, runAsSystem, type OrgKey } from './rls.ts';

export type { OrgKey } from './rls.ts';

/**
 * Field encryption for bank data (IBANs, stored SEPA files, secrets) and encrypted exports.
 * Envelope encryption: each club has its own random DEK wrapped with a master KEK derived from DATA_KEY.
 * - Legacy text ciphertexts: "v1:" + base64(iv | tag | ct) with master enc key.
 * - Per-org text ciphertexts: "v2:" + base64(iv | tag | ct) with org DEK.
 * - Legacy byte ciphertexts: iv(12) | tag(16) | ct with master enc key.
 * - Per-org byte ciphertexts: "OV2\0" | iv(12) | tag(16) | ct with org DEK.
 * - Streaming chunked byte ciphertexts: "OVS2" | chunkSize(u32BE) | baseNonce(12) | frames...
 *   where each frame is ctLen(u32BE) | tag(16) | ct, nonce = baseNonce XOR (8×0 || idx u32BE),
 *   and AAD = idx(u32BE) | isFinal(u8). An explicit final frame prevents truncation.
 * `blindIndex` and `dataKeyCheck` stay derived from the master MAC key so existing hashes and tokens stay valid.
 */
function keys() {
  const master = Buffer.from(config.dataKey, 'base64');
  if (master.length < 32) throw new Error('DATA_KEY must be at least 32 bytes, base64 encoded (openssl rand -base64 32)');
  return {
    source: config.dataKey,
    enc: Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'openverein:enc:v1', 32)),
    mac: Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'openverein:mac:v1', 32)),
    kek: Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'openverein:kek:v1', 32)),
  };
}

let cached: ReturnType<typeof keys> | null = null;
const k = () => {
  if (!cached || cached.source !== config.dataKey) {
    cached = keys();
    orgKeyCache.clear();
  }
  return cached;
};

const orgKeyCache = new Map<string, OrgKey>();

const OV2_MAGIC = Buffer.from([0x4f, 0x56, 0x32, 0x00]); // "OV2\0"
const OVS2_MAGIC = Buffer.from([0x4f, 0x56, 0x53, 0x32]); // "OVS2"
const STREAM_CHUNK_SIZE = 64 * 1024;
const STREAM_HEADER_LEN = 4 + 4 + 12;

/** Keyed fingerprint of DATA_KEY (not the key): equal only for the same key. */
export const dataKeyCheck = () => createHmac('sha256', k().mac).update('openverein:data-key-check:v1').digest('hex');

/** Called at startup, so a missing or short DATA_KEY stops the server instead of failing on first use. */
export const assertDataKey = () => void k();

function deriveOrgKey(dek: Buffer): OrgKey {
  if (dek.length !== 32) throw new Error('organization DEK must be 32 bytes');
  return {
    raw: Buffer.from(dek),
    enc: Buffer.from(hkdfSync('sha256', dek, Buffer.alloc(0), 'openverein:org-enc:v2', 32)),
  };
}

/** Wraps a 32-byte DEK with the master KEK: "k1:" + base64(iv | tag | ct). */
export function wrapOrgKey(dek: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k().kek, iv);
  const body = Buffer.concat([c.update(dek), c.final()]);
  return 'k1:' + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}

/** Unwraps a wrapped org DEK ("k1:...") using the master KEK. */
export function unwrapOrgKey(wrapped: string): OrgKey {
  if (!wrapped.startsWith('k1:')) throw new Error('unknown wrapped org key version');
  const raw = Buffer.from(wrapped.slice(3), 'base64');
  if (raw.length !== 12 + 16 + 32) throw new Error('invalid wrapped org key length');
  const d = createDecipheriv('aes-256-gcm', k().kek, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  const dek = Buffer.concat([d.update(raw.subarray(28)), d.final()]);
  return deriveOrgKey(dek);
}

/** Generates a fresh random org DEK along with its KEK-wrapped representation. */
export function generateOrgKey(): { dek: Buffer; wrapped: string; key: OrgKey } {
  const dek = randomBytes(32);
  return { dek, wrapped: wrapOrgKey(dek), key: deriveOrgKey(dek) };
}

/**
 * Loads (and caches) an organization's DEK. If an existing club from before envelope encryption has no
 * `data_key_encrypted` yet, generates one atomically and persists it. Always queries under system scope.
 */
export async function ensureOrgKeyLoaded(db: Db, organizationId: string): Promise<OrgKey> {
  // Ensure cache invalidation if config.dataKey changed.
  k();
  const hit = orgKeyCache.get(organizationId);
  if (hit) return hit;
  return runAsSystem(async () => {
    const inTx = db.isTransaction;
    const row = await db.selectFrom('organization').select('data_key_encrypted').where('id', '=', organizationId).executeTakeFirst();
    if (!row) throw new Error(`organization ${organizationId} not found while loading encryption key`);
    let wrapped = row.data_key_encrypted;
    if (!wrapped) {
      const gen = generateOrgKey();
      const updated = await db
        .updateTable('organization')
        .set({ data_key_encrypted: gen.wrapped })
        .where('id', '=', organizationId)
        .where('data_key_encrypted', 'is', null)
        .returning('data_key_encrypted')
        .executeTakeFirst();
      if (updated?.data_key_encrypted) {
        if (!inTx) orgKeyCache.set(organizationId, gen.key);
        return gen.key;
      }
      const winner = await db.selectFrom('organization').select('data_key_encrypted').where('id', '=', organizationId).executeTakeFirstOrThrow();
      if (!winner.data_key_encrypted) throw new Error(`failed to initialize org key for ${organizationId}`);
      wrapped = winner.data_key_encrypted;
    }
    const key = unwrapOrgKey(wrapped);
    // Never populate the process-wide cache from inside an open transaction that could still roll back.
    if (!inTx) orgKeyCache.set(organizationId, key);
    return key;
  });
}

export function evictOrgKey(organizationId: string) {
  orgKeyCache.delete(organizationId);
}

export function clearOrgKeyCache() {
  orgKeyCache.clear();
}

/**
 * "v2:" + base64(iv | tag | ciphertext) when an org key is available (explicit or via AsyncLocalStorage),
 * otherwise legacy "v1:" with the master enc key.
 */
export function encrypt(plain: string, orgKey?: OrgKey) {
  const key = orgKey ?? currentOrgKey();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key ? key.enc : k().enc, iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return (key ? 'v2:' : 'v1:') + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}

export function decrypt(stored: string, orgKey?: OrgKey) {
  if (stored.startsWith('v2:')) {
    const key = orgKey ?? currentOrgKey();
    if (!key) throw new Error('missing organization key for v2 ciphertext');
    const raw = Buffer.from(stored.slice(3), 'base64');
    const d = createDecipheriv('aes-256-gcm', key.enc, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  }
  if (!stored.startsWith('v1:')) throw new Error('unknown ciphertext version');
  const raw = Buffer.from(stored.slice(3), 'base64');
  const d = createDecipheriv('aes-256-gcm', k().enc, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

function chunkNonce(baseNonce: Buffer, idx: number): Buffer {
  const nonce = Buffer.from(baseNonce);
  const counter = Buffer.alloc(12);
  counter.writeUInt32BE(idx >>> 0, 8);
  for (let i = 0; i < 12; i++) nonce[i] = nonce[i]! ^ counter[i]!;
  return nonce;
}

function chunkAad(idx: number, isFinal: boolean): Buffer {
  const aad = Buffer.alloc(5);
  aad.writeUInt32BE(idx >>> 0, 0);
  aad.writeUInt8(isFinal ? 1 : 0, 4);
  return aad;
}

/** Bytes at rest (XRechnung XML, small blobs): OV2\0 + iv | tag | ct with org DEK, or legacy raw v1. */
export function encryptBytes(plain: Buffer, orgKey?: OrgKey) {
  const key = orgKey ?? currentOrgKey();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key ? key.enc : k().enc, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return key ? Buffer.concat([OV2_MAGIC, iv, c.getAuthTag(), body]) : Buffer.concat([iv, c.getAuthTag(), body]);
}

function decryptStreamBuffer(stored: Buffer, encKey: Buffer): Buffer {
  if (stored.length < STREAM_HEADER_LEN) throw new Error('truncated OVS2 ciphertext');
  const baseNonce = stored.subarray(8, 20);
  let pos = STREAM_HEADER_LEN;
  let idx = 0;
  const out: Buffer[] = [];
  for (;;) {
    if (pos + 20 > stored.length) throw new Error('truncated OVS2 frame header');
    const ctLen = stored.readUInt32BE(pos);
    pos += 4;
    if (pos + 16 + ctLen > stored.length) throw new Error('truncated OVS2 frame body');
    const tag = stored.subarray(pos, pos + 16);
    pos += 16;
    const ct = stored.subarray(pos, pos + ctLen);
    pos += ctLen;
    const isFinal = pos === stored.length;
    const d = createDecipheriv('aes-256-gcm', encKey, chunkNonce(baseNonce, idx));
    d.setAAD(chunkAad(idx, isFinal));
    d.setAuthTag(tag);
    out.push(d.update(ct), d.final());
    idx++;
    if (isFinal) return Buffer.concat(out);
  }
}

export function decryptBytes(stored: Buffer, orgKey?: OrgKey) {
  if (stored.length >= 4 && stored.subarray(0, 4).equals(OVS2_MAGIC)) {
    const key = orgKey ?? currentOrgKey();
    if (!key) throw new Error('missing organization key for OVS2 ciphertext');
    return decryptStreamBuffer(stored, key.enc);
  }
  if (stored.length >= 4 && stored.subarray(0, 4).equals(OV2_MAGIC)) {
    const key = orgKey ?? currentOrgKey();
    if (!key) throw new Error('missing organization key for OV2 ciphertext');
    const d = createDecipheriv('aes-256-gcm', key.enc, stored.subarray(4, 16));
    d.setAuthTag(stored.subarray(16, 32));
    return Buffer.concat([d.update(stored.subarray(32)), d.final()]);
  }
  const d = createDecipheriv('aes-256-gcm', k().enc, stored.subarray(0, 12));
  d.setAuthTag(stored.subarray(12, 28));
  return Buffer.concat([d.update(stored.subarray(28)), d.final()]);
}

/**
 * Encrypts a plaintext file to `destPath` using chunked AES-256-GCM (OVS2) with constant memory usage.
 * Always writes an explicit final frame (AAD flag = 1), even for empty files, so truncation is detected.
 */
export async function encryptFileToFile(srcPath: string, destPath: string, orgKey?: OrgKey): Promise<void> {
  const key = orgKey ?? currentOrgKey();
  if (!key) throw new Error('missing organization key for OVS2 stream encryption');
  const baseNonce = randomBytes(12);
  const header = Buffer.alloc(STREAM_HEADER_LEN);
  OVS2_MAGIC.copy(header, 0);
  header.writeUInt32BE(STREAM_CHUNK_SIZE, 4);
  baseNonce.copy(header, 8);

  const inFh = await open(srcPath, 'r');
  const outStream = createWriteStream(destPath);
  const write = (buf: Buffer) =>
    new Promise<void>((resolve, reject) => {
      if (outStream.write(buf)) return resolve();
      const onDrain = () => {
        outStream.off('error', onError);
        resolve();
      };
      const onError = (err: Error) => {
        outStream.off('drain', onDrain);
        reject(err);
      };
      outStream.once('drain', onDrain);
      outStream.once('error', onError);
    });
  try {
    await write(header);
    const readBuf = Buffer.allocUnsafe(STREAM_CHUNK_SIZE);
    let idx = 0;
    let pending: Buffer | null = null;
    for (;;) {
      let filled = 0;
      while (filled < STREAM_CHUNK_SIZE) {
        const { bytesRead } = await inFh.read(readBuf, filled, STREAM_CHUNK_SIZE - filled, null);
        if (bytesRead === 0) break;
        filled += bytesRead;
      }
      if (filled === 0) {
        // Flush pending chunk (or an empty chunk for a 0-byte file) as the final authenticated frame.
        const plain = pending ?? Buffer.alloc(0);
        await write(sealFrame(key.enc, baseNonce, idx, plain, true));
        break;
      }
      const chunk = Buffer.from(readBuf.subarray(0, filled));
      if (pending !== null) {
        await write(sealFrame(key.enc, baseNonce, idx, pending, false));
        idx++;
      }
      pending = chunk;
    }
    await new Promise<void>((resolve, reject) => {
      outStream.once('finish', resolve).once('error', reject);
      outStream.end();
    });
  } catch (err) {
    outStream.destroy();
    throw err;
  } finally {
    await inFh.close();
  }
}

function sealFrame(encKey: Buffer, baseNonce: Buffer, idx: number, plain: Buffer, isFinal: boolean): Buffer {
  const c = createCipheriv('aes-256-gcm', encKey, chunkNonce(baseNonce, idx));
  c.setAAD(chunkAad(idx, isFinal));
  const ct = Buffer.concat([c.update(plain), c.final()]);
  const frameHead = Buffer.alloc(20);
  frameHead.writeUInt32BE(ct.length, 0);
  c.getAuthTag().copy(frameHead, 4);
  return Buffer.concat([frameHead, ct]);
}

/**
 * Creates a Transform stream that decrypts an OVS2 chunked stream with constant memory usage.
 * Falls back cleanly to `decryptBytes` for legacy (OV2 or raw v1) stored blobs.
 */
export function createDecryptStream(orgKey?: OrgKey): Transform {
  const key = orgKey ?? currentOrgKey();
  let mode: 'detect' | 'ovs2' | 'legacy' = 'detect';
  let buf: Buffer = Buffer.alloc(0);
  let baseNonce: Buffer | null = null;
  let idx = 0;
  let sawFinal = false;

  const processOvs2 = (self: Transform, isEof: boolean) => {
    while (buf.length >= 20) {
      const ctLen = buf.readUInt32BE(0);
      const frameLen = 20 + ctLen;
      if (buf.length < frameLen) break;
      const tag = buf.subarray(4, 20);
      const ct = buf.subarray(20, frameLen);
      buf = buf.subarray(frameLen);
      // If more bytes follow (or not yet EOF), this frame is non-final; at EOF with buffer drained it MUST be final.
      const isFinal = isEof && buf.length === 0;
      const d = createDecipheriv('aes-256-gcm', key!.enc, chunkNonce(baseNonce!, idx));
      d.setAAD(chunkAad(idx, isFinal));
      d.setAuthTag(tag);
      const plain = Buffer.concat([d.update(ct), d.final()]);
      self.push(plain);
      idx++;
      if (isFinal) {
        sawFinal = true;
        return;
      }
    }
    if (isEof && (!sawFinal || buf.length > 0)) {
      throw new Error('truncated OVS2 stream');
    }
  };

  return new Transform({
    transform(chunk: Buffer, _enc, cb) {
      try {
        buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
        if (mode === 'detect') {
          if (buf.length < 4) return cb();
          if (buf.subarray(0, 4).equals(OVS2_MAGIC)) {
            if (!key) return cb(new Error('missing organization key for OVS2 stream'));
            if (buf.length < STREAM_HEADER_LEN) return cb();
            baseNonce = Buffer.from(buf.subarray(8, 20));
            buf = buf.subarray(STREAM_HEADER_LEN);
            mode = 'ovs2';
          } else {
            mode = 'legacy';
          }
        }
        if (mode === 'ovs2') {
          // Hold back at least 1 byte during transform so we can be sure whether a frame is final on flush.
          while (buf.length >= 20) {
            const ctLen = buf.readUInt32BE(0);
            const frameLen = 20 + ctLen;
            if (buf.length <= frameLen) break;
            const tag = buf.subarray(4, 20);
            const ct = buf.subarray(20, frameLen);
            buf = buf.subarray(frameLen);
            const d = createDecipheriv('aes-256-gcm', key!.enc, chunkNonce(baseNonce!, idx));
            d.setAAD(chunkAad(idx, false));
            d.setAuthTag(tag);
            this.push(Buffer.concat([d.update(ct), d.final()]));
            idx++;
          }
        }
        cb();
      } catch (err) {
        cb(err as Error);
      }
    },
    flush(cb) {
      try {
        if (mode === 'detect') {
          if (buf.length === 0) return cb(new Error('empty ciphertext stream'));
          mode = 'legacy';
        }
        if (mode === 'ovs2') {
          processOvs2(this, true);
        } else {
          this.push(decryptBytes(buf, key));
        }
        cb();
      } catch (err) {
        cb(err as Error);
      }
    },
  });
}

/** Convenience helper to decrypt a readable stream into a file on disk. */
export async function decryptStreamToFile(source: Readable, destPath: string, orgKey?: OrgKey): Promise<void> {
  await pipeline(source, createDecryptStream(orgKey), createWriteStream(destPath));
}

/** Opens a decrypted readable stream from a file path on disk (propagates errors and closes the fd on abort). */
export function createDecryptedFileStream(srcPath: string, orgKey?: OrgKey): PassThrough {
  const src = createReadStream(srcPath);
  const dec = createDecryptStream(orgKey);
  const out = new PassThrough();
  pipelineCb(src, dec, out, (err) => {
    if (err && !out.destroyed) out.destroy(err);
  });
  out.once('close', () => {
    src.destroy();
    dec.destroy();
  });
  return out;
}

/** Deterministic keyed hash for equality lookups (IBAN matching). */
export const blindIndex = (value: string) => createHmac('sha256', k().mac).update(value).digest('hex');

export const maskIban = (iban: string) => `${iban.slice(0, 2)}•• •••• •••• •••• ••${iban.slice(-4, -2)} ${iban.slice(-2)}`;
