import { assertIfMatch, setETag, versionOf } from '../http/concurrency.ts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { organization, organizationPatch, resolvePortalFeatures } from '../../shared/organization.ts';
import { audit, diffOf } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import { requirePermission, requirePerson, requireStepUp, type Actor } from '../policy.ts';
import type { Database, Db } from '../db.ts';
import type { Selectable } from 'kysely';
import { z } from 'zod';
import { PROFILE_PHOTO_MAX, PROFILE_PHOTO_TYPES, SIGNATURE_TYPES } from '../../shared/profiles.ts';
import { imageTypeOf, stripPhotoMetadata } from '../profiles/service.ts';
import { dropFile, getBlob, putBlob } from '../files/store.ts';
import { tenantForRequest } from '../tenant.ts';
import { notFound, Problem } from '../http/problem.ts';
import { config } from '../config.ts';
import { addDays, formatDate } from '../../shared/dates.ts';
import { euro } from '../../shared/fees.ts';
import { fillInvoiceText } from '../../shared/invoices.ts';
import { loadPdfLogo } from '../files/pdfLogo.ts';
import { renderDunningPdf } from '../invoices/dunning-pdf.ts';
import { epcPayload, formatIban, renderInvoicePdf } from '../invoices/pdf.ts';
import { formatNumber } from '../members/numbers.ts';
import { orgToday } from '../members/query.ts';
import { mandateFormOrg, renderMandateForm } from '../sepa/mandateForm.ts';

const toDto = (o: Selectable<Database['organization']>) => ({
  id: o.id,
  version: versionOf(o.updated_at as Date),
  name: o.name,
  timeZone: o.time_zone,
  isDemo: o.is_demo,
  memberNumberPattern: o.member_number_pattern,
  noticeWeeks: o.notice_weeks,
  exitAt: o.exit_at,
  exitReasons: o.exit_reasons,
  street: o.street,
  postalCode: o.postal_code,
  city: o.city,
  email: o.email,
  iban: o.iban,
  bic: o.bic,
  bankName: o.bank_name,
  invoiceNumberPattern: o.invoice_number_pattern,
  cancellationNumberPattern: o.cancellation_number_pattern,
  paymentTermsDays: o.payment_terms_days,
  dunningLevels: o.dunning_levels,
  creditorId: o.creditor_id,
  prenotificationDays: o.prenotification_days,
  remittanceTemplate: o.remittance_template,
  birthdayGreetings: o.birthday_greetings,
  anniversaryGreetings: o.anniversary_greetings,
  portalMagicLink: o.portal_magic_link,
  invoiceCoverTemplate: o.invoice_cover_template,
  invoiceClosingTemplate: o.invoice_closing_template,
  hasProfileTypes: o.profile_types.length > 0,
  portalFeatures: resolvePortalFeatures(o.portal_features as Record<string, boolean>, [], o.profile_types.length > 0),
  mailFromName: o.mail_from_name,
  mailFromAddress: o.mail_from_address,
  mailReplyTo: o.mail_reply_to,
  mailPerMinute: o.mail_per_minute,
  mailPausedReason: o.mail_paused_reason,
  electronicMandatesAgreed: o.electronic_mandates_agreed,
  mandateSignature: o.mandate_signature,
  joinRule: o.join_rule,
  vatId: o.vat_id,
  taxNumber: o.tax_number,
  registerNumber: o.register_number,
  smallBusiness: o.small_business,
  einvoiceContactName: o.einvoice_contact_name,
  einvoiceContactPhone: o.einvoice_contact_phone,
  brandPrimary: o.brand_primary,
  brandSecondary: o.brand_secondary,
  portalName: o.portal_name,
  hasLogo: o.logo_file_id !== null,
  logoUrl: o.logo_file_id ? `/api/v1/public/logo?v=${o.logo_file_id}` : null,
  hasSignature: o.signature_file_id !== null,
  signatureSigner: o.signature_file_id ? o.signature_signer : null,
});

/** API field → column; only fields present in the body are written. */
const COLUMNS = {
  name: 'name',
  memberNumberPattern: 'member_number_pattern',
  noticeWeeks: 'notice_weeks',
  exitAt: 'exit_at',
  exitReasons: 'exit_reasons',
  street: 'street',
  postalCode: 'postal_code',
  city: 'city',
  email: 'email',
  iban: 'iban',
  bic: 'bic',
  bankName: 'bank_name',
  invoiceNumberPattern: 'invoice_number_pattern',
  cancellationNumberPattern: 'cancellation_number_pattern',
  paymentTermsDays: 'payment_terms_days',
  dunningLevels: 'dunning_levels',
  creditorId: 'creditor_id',
  prenotificationDays: 'prenotification_days',
  remittanceTemplate: 'remittance_template',
  birthdayGreetings: 'birthday_greetings',
  anniversaryGreetings: 'anniversary_greetings',
  portalMagicLink: 'portal_magic_link',
  invoiceCoverTemplate: 'invoice_cover_template',
  invoiceClosingTemplate: 'invoice_closing_template',
  mailFromName: 'mail_from_name',
  mailFromAddress: 'mail_from_address',
  mailReplyTo: 'mail_reply_to',
  mailPerMinute: 'mail_per_minute',
  electronicMandatesAgreed: 'electronic_mandates_agreed',
  mandateSignature: 'mandate_signature',
  joinRule: 'join_rule',
  vatId: 'vat_id',
  taxNumber: 'tax_number',
  registerNumber: 'register_number',
  smallBusiness: 'small_business',
  einvoiceContactName: 'einvoice_contact_name',
  einvoiceContactPhone: 'einvoice_contact_phone',
  brandPrimary: 'brand_primary',
  brandSecondary: 'brand_secondary',
  portalName: 'portal_name',
} as const;

/**
 * Where invoices, payment slips, dunning letters and the creditor identification point to. Changing them redirects
 * money, so it takes a person with a fresh second factor: the same bar as the PayPal credentials and the SEPA file.
 */
const PAYMENT_COLUMNS = ['iban', 'bic', 'bank_name', 'creditor_id'] as const;

export const organizationRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  app.get('/organization', { schema: { tags: ['organization'], summary: 'Stammdaten des Vereins (ETag für If-Match); braucht settings:read', response: { 200: organization } } }, async (req, reply) => {
    const actor = requireActor(req);
    // Bank details, tax number, creditor ID and templates: only for those who may see the settings.
    requirePermission(actor, 'settings', 'read');
    const o = toDto(await db.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).executeTakeFirstOrThrow());
    setETag(reply, o.version);
    return o;
  });

  app.patch(
    '/organization',
    { schema: { tags: ['organization'], summary: 'Stammdaten des Vereins ändern', body: organizationPatch, response: { 200: organization } } },
    async (req) => {
      const actor = requireActor(req);
      requirePermission(actor, 'settings', 'write');
      const values: Record<string, unknown> = {};
      // Colours and logo may be tried out in the demo (its sign-in pages keep OpenVerein's look); the portal name would
      // rename the window title for every visitor, so it stays locked.
      if (config.demoMode && (req.body as Record<string, unknown>).portalName !== undefined) throw new Problem(403, 'demo', 'In der Demo ist das gesperrt.', 'Den Portalnamen kannst Du in der öffentlichen Demo nicht ändern.');
      for (const [api, col] of Object.entries(COLUMNS)) {
        const v = (req.body as Record<string, unknown>)[api];
        if (v !== undefined) values[col] = col === 'dunning_levels' ? JSON.stringify(v) : v;
      }
      return db.transaction().execute(async (tx) => {
        const before = await tx.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).forUpdate().executeTakeFirstOrThrow();
        assertIfMatch(req, versionOf(before.updated_at as Date));
        if (req.body.portalFeatures) {
          if (req.body.portalFeatures.profilePage && !before.profile_types.length) {
            throw new Problem(409, 'profile-type-required', 'Lege zuerst mindestens eine Profilart an.');
          }
          const previous = before.portal_features as Record<string, boolean>;
          values.portal_features = JSON.stringify({ ...previous, ...req.body.portalFeatures });
        }
        // Only a real change asks for it: saving the value that is already there does not.
        if (PAYMENT_COLUMNS.some((c) => c in values && (values[c] ?? null) !== (before[c] ?? null))) {
          requirePerson(actor);
          requireStepUp(actor);
        }
        const after = await tx
          .updateTable('organization')
          .set({ ...values, updated_at: new Date() })
          .where('id', '=', actor.organizationId)
          .returningAll()
          .executeTakeFirstOrThrow();
        await audit(tx, actor.organizationId, actor, { action: 'organization.update', entityType: 'organization', entityId: after.id, diff: diffOf(before as Record<string, unknown>, values) });
        return toDto(after);
      });
    },
  );

  // ---------- Branding (change branding): logo and portal name, also before anyone is signed in ----------

  // Logo uploads send raw bytes (allowed for this path only, see the CSRF guard in app.ts).
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: PROFILE_PHOTO_MAX }, (_req, body, done) => done(null, body));

  /** Sets (or without `create` removes) the logo; the replaced file goes unless held. Audit in the same transaction. */
  const setLogo = (actor: Actor, create?: (tx: Db) => Promise<string>) =>
    db.transaction().execute(async (tx) => {
      const organizationId = actor.organizationId;
      const before = await tx.selectFrom('organization').selectAll().where('id', '=', organizationId).forUpdate().executeTakeFirstOrThrow();
      // Nothing to remove: no new version, no audit event.
      if (!create && !before.logo_file_id) return toDto(before);
      const id = create ? await create(tx) : null;
      const after = await tx.updateTable('organization').set({ logo_file_id: id, updated_at: new Date() }).where('id', '=', organizationId).returningAll().executeTakeFirstOrThrow();
      // A file under legal hold stays stored; the audit says so.
      const kept = before.logo_file_id ? !(await dropFile(tx, before.logo_file_id)) : false;
      await audit(tx, organizationId, actor, { action: id ? 'organization.logo_set' : 'organization.logo_deleted', entityType: 'file', entityId: id ?? before.logo_file_id!, ...(kept ? { diff: { previousKept: [null, true] } } : {}) });
      return toDto(after);
    });

  app.post('/organization/logo', { bodyLimit: PROFILE_PHOTO_MAX, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, schema: { tags: ['organization'], summary: 'Vereinslogo hochladen (JPG, PNG oder WebP, höchstens 2 MB; für Anmeldeseiten, Mitgliederportal und neue PDF-Dokumente)', response: { 200: organization } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Problem(400, 'empty', 'Die Datei ist leer.');
    // The bytes decide, not the declared type: no SVG (it can carry script), only real JPEG, PNG or WebP.
    const type = imageTypeOf(req.body);
    if (!type) throw new Problem(415, 'file-type', 'Bitte das Logo als PNG, JPG oder WebP hochladen.');
    const bytes = stripPhotoMetadata(req.body, type);
    if (!bytes) throw new Problem(415, 'file-type', 'Das Bild lässt sich nicht lesen. Bitte als PNG, JPG oder WebP neu speichern.');
    const sha = await putBlob(bytes);
    return setLogo(actor, async (tx) =>
      (await tx.insertInto('file').values({ organization_id: actor.organizationId, folder_id: null, member_id: null, purpose: 'logo', sha256: sha, size_bytes: bytes.length, mime_type: type, name: `Logo.${type.split('/')[1]}`, retention_class: 'document', retain_until: null, uploaded_by: actor.userId }).returning('id').executeTakeFirstOrThrow()).id,
    );
  });

  app.delete('/organization/logo', { schema: { tags: ['organization'], summary: 'Vereinslogo entfernen', response: { 200: organization } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    return setLogo(actor);
  });

  /**
   * The board's signature for the letters the club issues. Stored like the logo, but never public: it is
   * printed onto documents, and a signature anyone could fetch is a signature anyone could paste.
   */
  const setSignature = (actor: Actor, create?: (tx: Db) => Promise<string>) =>
    db.transaction().execute(async (tx) => {
      const organizationId = actor.organizationId;
      const before = await tx.selectFrom('organization').selectAll().where('id', '=', organizationId).forUpdate().executeTakeFirstOrThrow();
      if (!create && !before.signature_file_id) return toDto(before);
      const id = create ? await create(tx) : null;
      const after = await tx.updateTable('organization').set({ signature_file_id: id, signature_signer: null, updated_at: new Date() }).where('id', '=', organizationId).returningAll().executeTakeFirstOrThrow();
      const kept = before.signature_file_id ? !(await dropFile(tx, before.signature_file_id)) : false;
      await audit(tx, organizationId, actor, { action: id ? 'organization.signature_set' : 'organization.signature_deleted', entityType: 'file', entityId: id ?? before.signature_file_id!, ...(kept ? { diff: { previousKept: [null, true] } } : {}) });
      return toDto(after);
    });

  app.post('/organization/signature', { bodyLimit: PROFILE_PHOTO_MAX, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }, schema: { tags: ['organization'], summary: 'Unterschrift des Vorstands hinterlegen (PNG oder JPG; erscheint auf Schreiben des Vereins)', response: { 200: organization } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    // The signature goes onto donation receipts: replacing or removing it takes a person with a fresh second factor.
    requirePerson(actor);
    requireStepUp(actor);
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Problem(400, 'empty', 'Die Datei ist leer.');
    const type = imageTypeOf(req.body);
    // No WebP, unlike the logo: the signature is printed into PDFs, and pdfkit's doc.image() reads PNG and JPEG
    // only. Accepting it here would move the failure to the moment a letter is printed or sent.
    if (!type || !(SIGNATURE_TYPES as readonly string[]).includes(type)) throw new Problem(415, 'file-type', 'Bitte die Unterschrift als PNG oder JPG hochladen.');
    const bytes = stripPhotoMetadata(req.body, type);
    if (!bytes) throw new Problem(415, 'file-type', 'Das Bild lässt sich nicht lesen. Bitte als PNG oder JPG neu speichern.');
    const sha = await putBlob(bytes);
    return setSignature(actor, async (tx) =>
      (await tx.insertInto('file').values({ organization_id: actor.organizationId, folder_id: null, member_id: null, purpose: 'signature', sha256: sha, size_bytes: bytes.length, mime_type: type, name: `Unterschrift.${type.split('/')[1]}`, retention_class: 'document', retain_until: null, uploaded_by: actor.userId }).returning('id').executeTakeFirstOrThrow()).id,
    );
  });

  app.put('/organization/signature/signer', { schema: { tags: ['organization'], summary: 'Name der Person, der die hinterlegte Unterschrift gehört; er steht auf Bestätigungen neben ihr', body: z.object({ signer: z.string().trim().min(3).max(120) }), response: { 200: organization } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    return db.transaction().execute(async (tx) => {
      const before = await tx.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).forUpdate().executeTakeFirstOrThrow();
      if (!before.signature_file_id) throw new Problem(409, 'no-signature', 'Es ist noch keine Unterschrift hinterlegt. Lade zuerst die Unterschrift hoch.');
      const after = await tx.updateTable('organization').set({ signature_signer: req.body.signer, updated_at: new Date() }).where('id', '=', actor.organizationId).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'organization.signature_signer_set', entityType: 'organization', entityId: actor.organizationId, diff: { signer: [before.signature_signer, req.body.signer] } });
      return toDto(after);
    });
  });

  app.delete('/organization/signature', { schema: { tags: ['organization'], summary: 'Hinterlegte Unterschrift entfernen', response: { 200: organization } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    requirePerson(actor);
    requireStepUp(actor);
    return setSignature(actor);
  });

  app.get('/organization/signature', { schema: { tags: ['organization'], summary: 'Die hinterlegte Unterschrift als Bild (nur für Angemeldete mit settings:read)' } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'read');
    const f = await db.selectFrom('organization').innerJoin('file', 'file.id', 'organization.signature_file_id')
      .select(['file.sha256', 'file.mime_type']).where('organization.id', '=', actor.organizationId).executeTakeFirst();
    if (!f) throw notFound('Unterschrift');
    return reply.header('content-type', f.mime_type).header('cache-control', 'private, no-store')
      .header('content-security-policy', "default-src 'none'").header('x-content-type-options', 'nosniff').send(await getBlob(f.sha256));
  });

  /** The club with its logo file, only of a type we accepted (a stored type outside the list is not trusted). */
  const brandingOf = (organizationId: string) =>
    db.selectFrom('organization')
      .leftJoin('file', (j) => j.onRef('file.id', '=', 'organization.logo_file_id').onRef('file.organization_id', '=', 'organization.id').on('file.purpose', '=', 'logo').on('file.mime_type', 'in', [...PROFILE_PHOTO_TYPES]))
      .select(['organization.name', 'organization.portal_name', 'organization.brand_primary', 'organization.brand_secondary', 'organization.logo_file_id', 'file.sha256', 'file.mime_type'])
      .where('organization.id', '=', organizationId).executeTakeFirst();
  // The logo's address names its exact file: a new logo gets a new address, so the old one may be cached for good.

  const branding = z.object({ name: z.string().nullable(), portalName: z.string().nullable(), brandPrimary: z.string().nullable(), brandSecondary: z.string().nullable(), logoUrl: z.string().nullable() });
  // Read by the sign-in pages, so it answers before setup too (all null): no club yet, OpenVerein's own look.
  app.get('/public/branding', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } }, schema: { tags: ['public'], summary: 'Name, Portalname, Farben und Logo des Vereins (für die Anmeldeseiten)', security: [], response: { 200: branding } } }, async (req, reply) => {
    const org = await tenantForRequest(db, req);
    const o = org && (await brandingOf(org.id));
    reply.header('cache-control', 'no-cache');
    // The public demo keeps OpenVerein's own look: its sign-in pages are the product's front door, not a club's.
    if (!o || config.demoMode) return { name: null, portalName: null, brandPrimary: null, brandSecondary: null, logoUrl: null };
    return { name: o.name, portalName: o.portal_name, brandPrimary: o.brand_primary, brandSecondary: o.brand_secondary, logoUrl: o.sha256 ? `/api/v1/public/logo?v=${o.logo_file_id}` : null };
  });

  // The portal's manifest, so the icon on the phone's home screen carries the club's name instead of a fixed
  // "Verein". Android labels it with `short_name`. The icon stays the product's SVG: iOS shows no icon at all for
  // an SVG (WebKit bug), and a club logo would have to be rasterised on the server — both belong to their own slice.
  app.get('/public/portal.webmanifest', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } }, schema: { tags: ['public'], summary: 'Manifest des Mitgliederportals (Name und Farbe des Vereins)', security: [], response: { 200: z.looseObject({}) } } }, async (req, reply) => {
    const org = await tenantForRequest(db, req);
    const o = org && !config.demoMode ? await brandingOf(org.id) : null;
    const name = o?.portal_name ?? o?.name ?? null;
    reply.header('cache-control', 'no-cache').header('content-type', 'application/manifest+json');
    return {
      name: name ? `Mitgliederportal ${name}` : 'Mitgliederportal',
      // Shown under the icon, where Android cuts off after about twelve characters: the club's own wording wins.
      short_name: name ?? 'Verein',
      start_url: '/portal',
      scope: '/portal',
      display: 'standalone',
      background_color: o?.brand_primary ?? '#12355b',
      theme_color: o?.brand_primary ?? '#12355b',
      lang: 'de',
      icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    };
  });

  app.get('/public/logo', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } }, schema: { tags: ['public'], summary: 'Logo des Vereins', security: [], querystring: z.object({ v: z.string().max(64).optional() }) } }, async (req, reply) => {
    // Demo visitors upload logos: only signed-in visitors see them, so the demo hosts no files for the public.
    if (config.demoMode) requireActor(req);
    const org = await tenantForRequest(db, req);
    const f = org && (await brandingOf(org.id));
    // An old or partial address never serves the current logo under a long cache: only the exact version does.
    // Addresses name the file; the hash prefix of earlier addresses still counts for the same logo.
    if (!f?.sha256 || !f.mime_type || (req.query.v !== undefined && req.query.v !== f.logo_file_id && req.query.v !== f.sha256.slice(0, 16))) throw notFound('Logo');
    const scope = config.demoMode ? 'private' : 'public';
    return reply
      .headers({ 'content-type': f.mime_type, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'cache-control': req.query.v ? `${scope}, max-age=31536000, immutable` : `${scope}, max-age=300` })
      .send(await getBlob(f.sha256));
  });

  app.get('/organization/sample-invoice.pdf', { schema: { tags: ['organization'], summary: 'Muster-Rechnung (PDF) mit Briefkopf, Logo und Standardtexten — ohne Nummernverbrauch' } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'read');
    const [org, logo, today] = await Promise.all([
      db.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).executeTakeFirstOrThrow(),
      loadPdfLogo(db, actor.organizationId),
      orgToday(db, actor.organizationId),
    ]);
    const number = formatNumber(org.invoice_number_pattern, 1, today);
    const dueDate = addDays(today, org.payment_terms_days);
    const totalCents = 12000;
    const recipientLines = ['Erika Mustermann', 'Musterstraße 12', '12345 Musterstadt'];
    const values = {
      vorname: 'Erika',
      name: 'Erika Mustermann',
      mitgliedsnummer: '0042',
      rechnungsnummer: number,
      betrag: (totalCents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }),
      faellig: formatDate(dueDate),
      verein: org.name,
    };
    const coverText = org.invoice_cover_template ? fillInvoiceText(org.invoice_cover_template, values) : null;
    const closingText = org.invoice_closing_template ? fillInvoiceText(org.invoice_closing_template, values) : null;
    const paymentText = org.iban
      ? `Bitte überweise ${euro(totalCents)} bis zum ${formatDate(dueDate)} auf unser Konto ${formatIban(org.iban)}${org.bic ? ` (BIC ${org.bic})` : ''}. Verwendungszweck: ${number}.`
      : `Bitte zahle ${euro(totalCents)} bis zum ${formatDate(dueDate)}. Verwendungszweck: ${number}.`;
    const epc = org.iban ? epcPayload({ name: org.name, iban: org.iban, bic: org.bic, amountCents: totalCents, remittance: number }) : null;
    const pdf = await renderInvoicePdf({
      logo,
      title: 'Beitragsrechnung',
      number,
      issueDate: today,
      dueDate,
      membershipNumber: '0042',
      recipientLines,
      coverText,
      closingText,
      lines: [{ text: 'Jahresbeitrag Erwachsene', quantity: 1, unitCents: totalCents, totalCents, taxRate: 0 }],
      totalCents,
      negative: false,
      paymentText,
      epc,
      org: { name: org.name, street: org.street, postalCode: org.postal_code, city: org.city, email: org.email, iban: org.iban, bic: org.bic, bankName: org.bank_name, smallBusiness: org.small_business },
      memberFee: true,
      demo: false,
      watermark: 'MUSTER',
    });
    return reply.header('content-type', 'application/pdf').header('content-disposition', 'inline; filename="Muster-Rechnung.pdf"').header('cache-control', 'private, no-store').send(pdf);
  });

  app.get('/organization/sample-dunning.pdf', { schema: { tags: ['organization'], summary: 'Muster-Mahnung (PDF) für eine Mahnstufe — ohne echte Mahnung', querystring: z.object({ level: z.coerce.number().int().min(1).max(10).optional() }) } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'read');
    const [org, logo, today] = await Promise.all([
      db.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).executeTakeFirstOrThrow(),
      loadPdfLogo(db, actor.organizationId),
      orgToday(db, actor.organizationId),
    ]);
    const level = (req.query.level ? org.dunning_levels.find((l) => l.level === req.query.level) : undefined)
      ?? org.dunning_levels[0]
      ?? { level: 1, label: 'Zahlungserinnerung', days: 14, feeCents: 0 };
    const number = formatNumber(org.invoice_number_pattern, 1, today);
    const dueDate = addDays(today, -(level.days + 1));
    const issueDate = addDays(dueDate, -Math.max(org.payment_terms_days, 14));
    const pdf = await renderDunningPdf({
      logo,
      org: { name: org.name, street: org.street, postalCode: org.postal_code, city: org.city, iban: org.iban, bic: org.bic },
      today,
      number,
      issueDate,
      dueDate,
      totalCents: 12000,
      openCents: 12000,
      recipientName: 'Erika Mustermann',
      recipientLines: ['Erika Mustermann', 'Musterstraße 12', '12345 Musterstadt'],
      label: level.label,
      feeCents: level.feeCents,
      feeNumber: level.feeCents > 0 ? formatNumber(org.invoice_number_pattern, 2, today) : null,
      demo: false,
      watermark: 'MUSTER',
    });
    return reply.header('content-type', 'application/pdf').header('content-disposition', 'inline; filename="Muster-Mahnung.pdf"').header('cache-control', 'private, no-store').send(pdf);
  });

  app.get('/organization/sample-mandate.pdf', { schema: { tags: ['organization'], summary: 'Muster-SEPA-Lastschriftmandat (PDF) mit Briefkopf, Logo und Gläubiger-ID' } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'read');
    const org = await mandateFormOrg(db, actor.organizationId);
    const pdf = await renderMandateForm(
      { ...org, watermark: 'MUSTER' },
      {
        memberId: '',
        personId: '',
        membershipNumber: '0042',
        name: 'Erika Mustermann',
        firstName: 'Erika',
        email: null,
        preferredChannel: 'letter',
        postalCode: '12345',
        recipientLines: ['Erika Mustermann', 'Musterstraße 12', '12345 Musterstadt'],
        holder: { name: 'Erika Mustermann', street: 'Musterstraße 12', place: '12345 Musterstadt' },
      },
    );
    return reply.header('content-type', 'application/pdf').header('content-disposition', 'inline; filename="Muster-SEPA-Mandat.pdf"').header('cache-control', 'private, no-store').send(pdf);
  });
};
