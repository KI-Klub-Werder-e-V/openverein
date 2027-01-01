import sharp from 'sharp';
import { PROFILE_PHOTO_TYPES } from '../../shared/profiles.ts';
import type { Db } from '../db.ts';
import { getBlob } from './store.ts';

/** Prepare a bounded raster for PDFKit, including the first frame of an animated logo. */
export async function loadPdfLogo(db: Db, organizationId: string): Promise<Buffer | undefined> {
  const file = await db.selectFrom('organization')
    .innerJoin('file', (join) => join.onRef('file.id', '=', 'organization.logo_file_id')
      .onRef('file.organization_id', '=', 'organization.id').on('file.purpose', '=', 'logo'))
    .select('file.sha256').where('organization.id', '=', organizationId)
    .where('file.mime_type', 'in', [...PROFILE_PHOTO_TYPES]).executeTakeFirst();
  if (!file?.sha256) return;
  try {
    const bytes = await getBlob(organizationId, file.sha256);
    return await sharp(bytes, { limitInputPixels: 40_000_000 }).autoOrient()
      .resize({ width: 540, height: 180, fit: 'inside', withoutEnlargement: true })
      .png().toBuffer();
  } catch (error) {
    console.warn('Vereinslogo für PDF konnte nicht geladen werden.', { organizationId, error });
    return undefined;
  }
}
