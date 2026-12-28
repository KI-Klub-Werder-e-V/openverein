import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../http/problem.ts';
import { MAX_SIGNATURE_BYTES, parseSignature } from './signature.ts';

interface Session {
  host: string;
  ip: string;
  mandate: string;
  expires: number;
  reader: string;
  writer: string;
  png: string | null;
}

/** Live handovers one address may hold. Below the 30 starts per 10 minutes the route allows, so one address cannot fill the 256 places alone. */
const PER_ADDRESS = 16;
const secret = () => randomBytes(32).toString('base64url');
const expired = () => new Problem(410, 'signature-expired', 'Dieser QR-Code ist ungültig, abgelaufen oder bereits benutzt. Erstelle am PC einen neuen QR-Code.');

// One API process. No applicant data on disk or in backups. Both indices refer to the same entry.
export function signatureHandoffs(app: FastifyInstance) {
  const readers = new Map<string, Session>();
  const writers = new Map<string, Session>();
  function remove(s: Session) {
    readers.delete(s.reader);
    writers.delete(s.writer);
  }
  const timer = setInterval(() => {
    for (const s of readers.values()) if (s.expires <= Date.now()) remove(s);
  }, 10_000);
  timer.unref();
  app.addHook('onClose', async () => { clearInterval(timer); readers.clear(); writers.clear(); });

  function lookup(index: Map<string, Session>, token: string, host: string) {
    const s = index.get(token);
    if (!s || s.host !== host) throw expired();
    if (s.expires <= Date.now()) {
      remove(s);
      throw expired();
    }
    return s;
  }

  return {
    create(host: string, mandate: string, ip: string) {
      if (readers.size >= 256) throw new Problem(429, 'busy', 'Bitte versuch es später noch einmal.');
      let own = 0;
      for (const s of readers.values()) if (s.ip === ip) own++;
      if (own >= PER_ADDRESS) throw new Problem(429, 'busy', 'Von dieser Adresse laufen schon zu viele Übergaben. Bitte versuch es später noch einmal.');
      const s = { host, ip, mandate, expires: Date.now() + 600_000, reader: secret(), writer: secret(), png: null };
      readers.set(s.reader, s);
      writers.set(s.writer, s);
      return { reader: s.reader, writer: s.writer };
    },
    phone(host: string, token: string, signature?: string) {
      const s = lookup(writers, token, host);
      if (signature) {
        const parsed = parseSignature(signature);
        if ('error' in parsed) throw new Problem(400, 'signature', parsed.error);
        if (parsed.png.length > MAX_SIGNATURE_BYTES) throw new Problem(400, 'signature', 'Die Unterschrift ist zu groß.');
        s.png = 'data:image/png;base64,' + parsed.png.toString('base64');
        writers.delete(token);
      }
      return { mandate: s.mandate };
    },
    collect(host: string, token: string, cancel: boolean) {
      const s = lookup(readers, token, host);
      if (cancel || s.png) remove(s);
      return { signature: cancel ? null : s.png };
    },
  };
}
