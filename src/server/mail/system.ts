import { conditionsForEmail } from './conditions.ts';
import { renderMail } from './render.ts';
import { fill, SYSTEM_TEMPLATES, type PlaceholderValues, type SystemTemplateKey } from '../../shared/mail.ts';
import type { Db } from '../db.ts';
import { baseUrlOf } from '../tenant.ts';
import { mailer, senderOf } from './transport.ts';

/**
 * Sends one transactional mail right away (sign-in code, invitation, decisions) with the club's text for `key`.
 * Returns false when the relay refuses; callers decide whether that matters (the admin can hand out a code instead).
 */
export async function sendSystemMail(db: Db, organizationId: string, key: SystemTemplateKey, to: string, values: PlaceholderValues, attachments: { filename: string; content: Buffer; contentType: string }[] = []) {
  const org = await db.selectFrom('organization').selectAll().where('id', '=', organizationId).executeTakeFirstOrThrow();
  const own = await db.selectFrom('mail_template').select(['subject', 'body', 'body_html']).where('organization_id', '=', organizationId).where('key', '=', key).executeTakeFirst();
  const t = own ?? SYSTEM_TEMPLATES[key];
  const v = { verein: org.name, portal: `${baseUrlOf(org)}/portal/anmelden`, ...values };
  const sender = senderOf(org);
  const { text, html } = renderMail(t.body, own?.body_html, v, await conditionsForEmail(db, organizationId, to));
  try {
    await mailer().sendMail({ from: { name: sender.name, address: sender.address }, replyTo: sender.replyTo ?? undefined, to, subject: fill(t.subject, v), text, html, attachments });
    return true;
  } catch {
    return false;
  }
}
