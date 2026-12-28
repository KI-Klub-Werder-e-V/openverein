import { sql } from 'kysely';
import type { Db } from '../db.ts';
import { can, scopeOf, type Actor } from '../policy.ts';

export const notifications = [
  {
    action: 'application.received', category: 'Mitgliederverwaltung', label: 'Neuer Mitgliedsantrag',
    description: 'Ein neuer Aufnahmeantrag wartet auf Deine Prüfung.', path: '/antraege',
    allowed: (actor: Actor) => scopeOf(actor, 'members', 'write') === null,
  },
  {
    action: 'portal.resignation_requested', category: 'Mitgliederverwaltung', label: 'Kündigungswunsch aus dem Mitgliederportal',
    description: 'Ein Mitglied hat eine Kündigung eingereicht. Prüfe den Austritt in der Übersicht.', path: '/',
    allowed: (actor: Actor) => can(actor, 'members', 'write'),
    scoped: true,
  },
  {
    action: 'expense_claim.submitted', category: 'Finanzen', label: 'Neue Auslage eingereicht',
    description: 'Eine Auslage aus dem Mitgliederportal wartet auf Deine Prüfung unter Belege.', path: '/buchhaltung/belege',
    allowed: (actor: Actor) => scopeOf(actor, 'ledger', 'write') === null && !(actor.mfa?.required && !actor.mfa.enrolled),
  },
];

export async function notificationSettings(db: Db, actor: Actor) {
  const user = await db.selectFrom('app_user').select(['notifications_paused', 'notification_events'])
    .where('id', '=', actor.id).where('organization_id', '=', actor.organizationId).executeTakeFirstOrThrow();
  return {
    paused: user.notifications_paused,
    options: notifications.filter((n) => n.allowed(actor)).map(({ action, category, label }) =>
      ({ action, category, label, enabled: user.notification_events.includes(action) })),
  };
}

// A single row per account, irrespective of how many grants match. Recheck access before SMTP.
export async function enqueueNotifications(db: Db, organizationId: string, eventId: number, action: string, actorId: string | null) {
  await sql`insert into notification_queue (organization_id, user_id, event_id)
    select organization_id, id, ${eventId} from app_user
    where organization_id = ${organizationId} and status = 'active' and not notifications_paused
      and ${action} = any(notification_events) and id is distinct from ${actorId}::uuid
    on conflict do nothing`.execute(db);
}
