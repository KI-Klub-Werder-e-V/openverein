import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Me, NotificationChange, NotificationResponse } from '../../../shared/auth.ts';
import { api } from '../../lib/api.ts';
import { useTitle } from '../../lib/useTitle.ts';

const path = '/auth/me/notifications';

export function NotificationSettings({ me }: { me: Me }) {
  useTitle('Benachrichtigungen');
  const qc = useQueryClient();
  const queryKey = ['notifications', me.organization.id, me.id];
  const query = useQuery({ queryKey, queryFn: () => api<NotificationResponse>(path) });
  const save = useMutation({
    mutationFn: (body: NotificationChange) => api<NotificationResponse>(path, { method: 'PUT', body }),
    onSuccess: (settings) => qc.setQueryData(queryKey, settings),
    onError: () => qc.invalidateQueries({ queryKey }),
  });
  const data = query.data;
  if (query.isError) return <p role="alert">Deine Benachrichtigungen konnten nicht geladen werden.</p>;
  if (!data) return <p role="status">Benachrichtigungen werden geladen …</p>;
  return (
    <section aria-labelledby="notifications" style={{ maxWidth: '70ch', overflowWrap: 'anywhere' }}>
      <h2 id="notifications">Persönliche E-Mail-Benachrichtigungen</h2>
      <p className="muted">Wir speichern Deine Auswahl für {me.organization.name} sofort. Sie gilt nur für diesen Verein.</p>
      {!data.options.length ? <p>Für Deine aktuellen Berechtigungen sind keine Benachrichtigungen verfügbar.</p> : (
        <>
          <p>Wir senden die ausgewählten Hinweise an <strong>{me.email}</strong>.</p>
          <label className="check">
            <input type="checkbox" checked={data.paused} disabled={save.isPending} onChange={(e) => save.mutate({ paused: e.target.checked })} />
            Alle persönlichen Benachrichtigungen pausieren
          </label>
          {data.paused && <p className="muted">Deine Auswahl bleibt erhalten. Während der Pause entgangene Hinweise werden nicht nachgesendet.</p>}
          {Array.from(Map.groupBy(data.options, (option) => option.category), ([category, options]) => (
            <section className="section" key={category}>
              <h3>{category}</h3>
              <ul className="check-list">
                {options.map((option) => (
                  <li key={option.action}>
                    <label className="check">
                      <input type="checkbox" checked={option.enabled} disabled={save.isPending}
                        onChange={(e) => save.mutate({ action: option.action, enabled: e.target.checked })} />
                      {option.label}
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="muted" role="status">{save.isPending ? 'Wird gespeichert …' : save.isSuccess ? 'Gespeichert.' : ''}</p>
          {save.isError && <p className="alert alert-error" role="alert">Die Änderung konnte nicht gespeichert werden. Prüfe Deine Auswahl und versuche es erneut.</p>}
        </>
      )}
    </section>
  );
}
