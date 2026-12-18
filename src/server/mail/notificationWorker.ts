import { sql } from 'kysely';
import { textToHtml } from '../../shared/mail.ts';
import { backgroundActor } from '../auth/background.ts';
import type { Db } from '../db.ts';
import { applyScope, orgToday } from '../members/query.ts';
import { baseUrlOf } from '../tenant.ts';
import { notifications } from './notifications.ts';
import { mailer, senderOf } from './transport.ts';

interface Claim { event_id: number; user_id: string; attempts: number }

/** Called under the same club lock and minute budget as member deliveries. */
export async function claimNotifications(tx: Db, org: string, budget: number) {
  return (await sql<Claim>`update notification_queue set claimed_at = now(), attempts = attempts + 1,
      due_at = now() + interval '10 minutes'
    where (event_id, user_id) in (
      select event_id, user_id from notification_queue where organization_id = ${org}
        and not finished and attempts < 3 and due_at <= now() and created_at > now() - interval '1 day'
      order by due_at limit ${budget} for update skip locked
    ) returning event_id, user_id, attempts`.execute(tx)).rows;
}

async function deliver(db: Db, orgId: string, claim: Claim) {
  const actor = await backgroundActor(db, orgId, claim.user_id, true);
  if (!actor) return;
  const event = await db.selectFrom('audit_event').select(['action', 'entity_id'])
    .where('id', '=', claim.event_id).where('organization_id', '=', orgId).executeTakeFirst();
  const option = notifications.find((n) => n.action === event?.action);
  if (!option || !option.allowed(actor)) return;
  if (option.scoped) {
    if (!event?.entity_id) return;
    const member = await db.selectFrom('member').select('id').where('organization_id', '=', orgId)
      .where('id', '=', event.entity_id).where(applyScope(actor, await orgToday(db, orgId), 'write')).executeTakeFirst();
    if (!member) return;
  }
  const org = await db.selectFrom('organization').selectAll().where('id', '=', orgId).executeTakeFirstOrThrow();
  if (org.mail_paused_reason !== null) throw new Error('Mailversand pausiert');
  const user = await db.selectFrom('app_user').select(['email', 'notification_events'])
    .where('id', '=', actor.id).where('organization_id', '=', orgId).where('status', '=', 'active')
    .where('notifications_paused', '=', false)
    .where(sql<boolean>`exists (select 1 from notification_queue where event_id = ${claim.event_id}
      and user_id = ${actor.id} and attempts = ${claim.attempts} and not finished)`).executeTakeFirst();
  if (!user?.notification_events.includes(option.action)) return;
  const sender = senderOf(org);
  const base = baseUrlOf(org);
  const text = `${org.name}\n\n${option.description}\n${base}${option.path}\n\nDeine Benachrichtigungen verwalten\n${base}/einstellungen/benachrichtigungen`;
  await mailer().sendMail({ from: { name: sender.name, address: sender.address }, replyTo: sender.replyTo ?? undefined,
    to: user.email, subject: `${org.name} – ${option.label}`, text, html: textToHtml(text) });
}

export async function sendNotifications(db: Db, orgId: string, claims: Claim[]) {
  for (const claim of claims) {
    let failed = false;
    try {
      await deliver(db, orgId, claim);
    } catch {
      failed = true;
      if (claim.attempts >= 3) console.error('notification delivery failed', claim.event_id);
    }
    await sql`update notification_queue set finished = ${!failed || claim.attempts >= 3},
      due_at = now() + interval '2 minutes'
      where event_id = ${claim.event_id} and user_id = ${claim.user_id} and attempts = ${claim.attempts}`.execute(db);
  }
}
