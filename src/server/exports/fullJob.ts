import { join } from 'node:path';
import { dirname } from 'node:path';
import { audit } from '../audit.ts';
import { encryptFileToFile, ensureOrgKeyLoaded } from '../crypto.ts';
import { putBlobFromFile } from '../files/store.ts';
import { JobError, type JobContext } from '../jobs/job.ts';
import { isClubAdmin } from '../policy.ts';
import { buildFullExportToFile } from './full.ts';
import { erasuresSince, lockErasures } from '../gdpr/service.ts';

/** The full export as a job: streamed to disk from one snapshot, encrypted with OVS2 chunked AES-GCM, kept 7 days. */
export async function runFullExport({ db, job, actor, progress, owned }: JobContext) {
  if (!isClubAdmin(actor)) throw new JobError('Den Gesamtexport dürfen nur Admins starten. Die Rolle wurde inzwischen entzogen.');
  const exp = await buildFullExportToFile(db, job.organization_id, (share) => progress(share * 0.9, 'Daten und Dateien werden gesammelt'));
  try {
    await progress(0.9, 'Export wird verschlüsselt gespeichert');
    // Decrypted bank data never rests in plaintext in the blob store: stream-encrypted with the club's DEK (OVS2).
    const orgKey = await ensureOrgKeyLoaded(db, job.organization_id);
    const encryptedPath = join(dirname(exp.path), 'export.zip.ovs2');
    await encryptFileToFile(exp.path, encryptedPath, orgKey);
    const { sha256: sha, sizeBytes } = await putBlobFromFile(job.organization_id, encryptedPath);
    const f = await db.transaction().execute(async (tx) => {
      await owned(tx);
      // An erasure during the export would come back with it: same lock as anonymise, then compare the erasures the
      // snapshot saw with those committed now (counts, not timestamps: an erasure's time is its start, not its commit).
      await lockErasures(tx, job.organization_id);
      if (await erasuresSince(tx, job.organization_id, exp.manifest.counts.erasure_log ?? 0)) throw new JobError('Während des Exports wurde eine Person anonymisiert. Starte den Export neu, damit sie darin nicht mehr vorkommt.');
      const f = await tx.insertInto('file').values({ organization_id: job.organization_id, folder_id: null, member_id: null, purpose: 'export', sha256: sha, size_bytes: sizeBytes, mime_type: 'application/zip', name: `OpenVerein-Export-${exp.manifest.exportedAt.slice(0, 10)}.zip`, retention_class: 'temporary', retain_until: null, uploaded_by: actor.userId }).returning('id').executeTakeFirstOrThrow();
      await audit(tx, job.organization_id, actor, { action: 'export.full', entityType: 'file', entityId: f.id, diff: { counts: [null, exp.manifest.counts], sha256: [null, sha] } });
      return f;
    });
    return { fileId: f.id };
  } finally {
    await exp.cleanup();
  }
}
