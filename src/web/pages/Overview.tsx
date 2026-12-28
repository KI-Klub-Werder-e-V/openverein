import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { Fragment, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { OVERVIEW_SECTIONS, type Me, type OverviewCounts, type OverviewSection } from '../../shared/auth.ts';
import { euro } from '../../shared/fees.ts';
import { ChangeInbox } from '../components/ChangeInbox.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { api } from '../lib/api.ts';
import { useTitle } from '../lib/useTitle.ts';
import { waitingRows } from '../lib/waiting.ts';
import type { Task } from '../../shared/tasks.ts';
import { TaskRow } from './Tasks.tsx';
import type { DashboardFinance, DashboardMembership, DashboardTodos } from '../../shared/dashboard.ts';
import { BarList, TrendLine } from '../components/Charts.tsx';

interface OverviewData {
  members: { active: number; future: number; applicants: number; resigned: number; joinedThisYear: number; leftThisYear: number } | null;
  groups: number | null;
  onlineApplications: number | null;
  setup: { clubDetails: boolean; users: number };
}

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
}

export function Overview({ me }: { me: Me }) {
  useTitle('Übersicht');
  const { data } = useQuery({ queryKey: ['overview'], queryFn: () => api<OverviewData>('/overview') });
  const { data: counts } = useQuery({ queryKey: ['overview-counts', me.organization.id, me.id], queryFn: () => api<OverviewCounts>('/overview/counts') });
  const rows = waitingRows(counts);
  const m = data?.members;
  const year = new Date().getFullYear();
  const [arranging, setArranging] = useState(false);
  const hidden = me.overviewLayout.hidden;

  const sections: Record<Exclude<OverviewSection, 'figures'>, React.ReactNode> = {
    steps: (
      <section aria-labelledby="now">
        <div className="section-line"><h2 id="now">Jetzt dran</h2></div>
        {!counts ? null : rows.length === 0 ? (
          <p className="waiting-empty">Gerade wartet nichts. Neue Anträge, überfällige Rechnungen und offene Bankumsätze erscheinen hier, sobald sie anfallen.</p>
        ) : (
          <ol className="waiting" aria-labelledby="now">
            {rows.map((r) => (
              <li key={r.key}>
                <span className="what">{r.what}</span>
                <span className="why">{r.why}</span>
                <Link className="btn" to={r.to} aria-label={`${r.action}: ${r.what}`}><span>{r.action}</span><ChevronRight size={18} aria-hidden /></Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    ),
    todos: (me.permissions.members ?? 'none') !== 'none' && <TodosSection />,
    insights: (me.permissions.members ?? 'none') !== 'none' && <MembershipInsights />,
    finance: (me.permissions.fees ?? 'none') !== 'none' && <FinanceSection />,
    changes: me.permissions.members !== 'none' && <ChangeInbox canWrite={me.permissions.members === 'write'} />,
    tasks: <MyTasks meId={me.id} />,
  };
  // Ein Abschnitt ohne Recht wird zu `false`. Daraus wächst die Liste, die der Schalter anbieten darf: so können
  // Anzeige und Schalter nicht auseinanderlaufen. „Stand heute" steht in der Seitenspalte und ist immer dabei.
  const canSee = new Set<OverviewSection>(['figures', ...(Object.keys(sections) as Exclude<OverviewSection, 'figures'>[]).filter((k) => sections[k] !== false)]);
  const order = arrange(me.overviewLayout).filter((k): k is Exclude<OverviewSection, 'figures'> => k !== 'figures' && !hidden.includes(k) && canSee.has(k));
  const ledger = [
    ...(m ? [
      { label: 'Aktive Mitglieder', value: String(m.active), sub: `${m.joinedThisYear} Eintritte, ${m.leftThisYear} Austritte in ${year}`, to: '/mitglieder?ansicht=active' },
      { label: 'Gekündigt, noch Mitglied', value: String(m.resigned), to: '/mitglieder?ansicht=resigned' },
    ] : []),
    ...(counts?.invoicesOverdue ? [{ label: 'Überfällig', value: euro(counts.invoicesOverdue.openCents), sub: counts.invoicesOverdue.count === 1 ? '1 Rechnung' : `${counts.invoicesOverdue.count} Rechnungen`, to: '/rechnungen?ansicht=overdue' }] : []),
  ];
  const intro = `${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. ${!counts ? '' : rows.length === 0 ? 'Gerade wartet nichts auf Dich.' : rows.length === 1 ? 'Eine Sache wartet auf Dich.' : `${rows.length} Dinge warten auf Dich.`}`;

  return (
    <div className="page">
      <PageHead title={`${greeting()}, ${me.name.split(' ')[0]}.`} intro={intro} actions={<button className="btn btn-ghost" aria-expanded={arranging} onClick={() => setArranging(!arranging)}>Übersicht anpassen</button>} />
      {arranging && <ArrangeOverview layout={me.overviewLayout} canSee={canSee} onDone={() => setArranging(false)} />}
      <div className="cockpit">
        <div className="cockpit-main">
          {order.map((k) => <Fragment key={k}>{sections[k]}</Fragment>)}
        </div>
        {!hidden.includes('figures') && ledger.length > 0 && (
          <aside className="aside" aria-labelledby="today">
            <h2 id="today">Stand heute</h2>
            <dl className="ledger">
              {ledger.map((f) => (
                <Fragment key={f.label}>
                  <dt>{f.label}{f.sub && <small>{f.sub}</small>}</dt>
                  <dd><Link to={f.to}>{f.value}</Link></dd>
                </Fragment>
              ))}
            </dl>
          </aside>
        )}
      </div>
    </div>
  );
}

/** The saved order, with sections missing from it (new ones) slotted in at their default position. */
function arrange(layout: { order: string[] }): OverviewSection[] {
  const all = Object.keys(OVERVIEW_SECTIONS) as OverviewSection[];
  const result = layout.order.filter((k): k is OverviewSection => all.includes(k as OverviewSection));
  // Insert each not-yet-placed section after its nearest predecessor in the canonical order (not at the end),
  // so a newly added section shows where it is meant to, even for users with a saved arrangement.
  for (const key of all) {
    if (result.includes(key)) continue;
    let insertAt = result.length;
    for (let i = all.indexOf(key) - 1; i >= 0; i--) {
      const at = result.indexOf(all[i]!);
      if (at >= 0) { insertAt = at + 1; break; }
    }
    result.splice(insertAt, 0, key);
  }
  return result;
}

/** Show, hide and move the overview's sections; saved per access right away. */
function ArrangeOverview({ layout, canSee, onDone }: { layout: { order: string[]; hidden: string[] }; canSee: Set<OverviewSection>; onDone: () => void }) {
  const qc = useQueryClient();
  // Angeboten wird nur, was dieser Zugang sehen kann; gespeichert wird die volle Reihenfolge, damit ein Abschnitt
  // seinen Platz behält, falls das Recht später dazukommt.
  const all = arrange(layout);
  const order = all.filter((k) => canSee.has(k));
  // One save at a time, each from the layout the last one returned: quick clicks cannot undo each other.
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  async function save(next: { order: string[]; hidden: string[] }) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      qc.setQueryData(['me'], await api<Me>('/auth/me/overview', { method: 'PUT', body: next }));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  const move = (i: number, d: -1 | 1) => {
    // Über die Schlüssel tauschen, nicht über die angezeigten Plätze: zwischen zwei sichtbaren Abschnitten kann
    // einer liegen, den dieser Zugang nicht sieht.
    const next = [...all];
    const [a, b] = [next.indexOf(order[i]!), next.indexOf(order[i + d]!)];
    [next[a], next[b]] = [next[b]!, next[a]!];
    void save({ order: next, hidden: layout.hidden });
  };
  return (
    <section className="section" aria-labelledby="arrange" style={{ marginBottom: 'var(--s-7)' }}>
      <h2 id="arrange">Übersicht anpassen</h2>
      <ol className="arrange-list">
        {order.map((k, i) => (
          <li key={k}>
            <label className="check"><input type="checkbox" disabled={saving} checked={!layout.hidden.includes(k)} onChange={(e) => void save({ order, hidden: e.target.checked ? layout.hidden.filter((h) => h !== k) : [...layout.hidden, k] })} /> {OVERVIEW_SECTIONS[k]}</label>
            <span className="actions-inline">
              <button className="btn btn-ghost" aria-label={`${OVERVIEW_SECTIONS[k]} nach oben`} disabled={saving || i === 0 || k === 'figures'} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden /></button>
              <button className="btn btn-ghost" aria-label={`${OVERVIEW_SECTIONS[k]} nach unten`} disabled={saving || i === order.length - 1 || k === 'figures'} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden /></button>
            </span>
          </li>
        ))}
      </ol>
      <div className="actions-row"><button className="btn" onClick={onDone}>Fertig</button></div>
    </section>
  );
}

/** Open tasks assigned to me, soonest first; hidden when there are none. */
function MyTasks({ meId }: { meId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['tasks', 'mine'], queryFn: () => api<Task[]>('/tasks?filter=mine') });
  if (!data?.length) return null;
  return (
    <section className="section" aria-labelledby="my-tasks">
      <h2 id="my-tasks">Deine Aufgaben</h2>
      <ul className="task-list" aria-label="Deine Aufgaben">
        {data.slice(0, 5).map((t) => <TaskRow key={t.id} t={t} meId={meId} onChange={() => qc.invalidateQueries({ queryKey: ['tasks'] })} />)}
      </ul>
      <p className="meta" style={{ marginTop: 'var(--s-2)' }}><Link to="/aufgaben">{data.length > 5 ? `Alle ${data.length} Aufgaben` : 'Zu den Aufgaben'}</Link></p>
    </section>
  );
}

/** "What's up" tiles — each a count that links into the matching filtered member list. */
function TodosSection() {
  const { data } = useQuery({ queryKey: ['dashboard', 'todos'], queryFn: () => api<DashboardTodos>('/reports/dashboard/todos') });
  if (!data?.length) return null;
  return (
    <section className="section" aria-labelledby="ov-todos">
      <h2 id="ov-todos">Zu pflegen</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--s-4)', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
        {data.map((t) => (
          <li key={t.key}>
            <Link to={t.href} style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: 'var(--s-4)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', textDecoration: 'none', color: 'inherit', background: 'var(--surface)' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 'var(--text-2xl)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{t.count}</span>
              <span style={{ color: 'var(--ink-2)', fontSize: 'var(--text-sm)' }}>{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const GENDER_LABEL = { female: 'weiblich', male: 'männlich', diverse: 'divers', unknown: 'ohne Angabe' } as const;

/** Membership development (curve) and structure (age, gender, divisions) of today's active members. */
function MembershipInsights() {
  const { data } = useQuery({ queryKey: ['dashboard', 'membership'], queryFn: () => api<DashboardMembership>('/reports/dashboard/membership') });
  if (!data || data.trend.length === 0) return null;
  const first = data.trend[0]!.active, last = data.trend[data.trend.length - 1]!.active;
  const delta = last - first;
  const net = `${delta >= 0 ? '+' : ''}${delta}`;
  return (
    <section className="section" aria-labelledby="ov-insights">
      <h2 id="ov-insights">Bestand und Entwicklung</h2>
      {/* Alle Zahlen hier zählen dieselbe Menge. „Aktive Mitglieder" rechts oben zählt nur den Status und
          liegt deshalb niedriger, solange jemand gekündigt hat und noch Mitglied ist. */}
      <p className="meta" style={{ marginTop: 0 }}>{last} Mitglieder: beigetreten und nicht ausgetreten, Gekündigte eingeschlossen.</p>
      <div style={{ display: 'grid', gap: 'var(--s-6)', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div>
          <h3 className="meta">Entwicklung · letzte {data.months} Monate · von {first} auf {last} ({net})</h3>
          <TrendLine values={data.trend.map((p) => p.active)} ariaLabel={`Mitglieder über ${data.months} Monate, von ${first} auf ${last}, netto ${net}`} />
        </div>
        {data.age && (
          <div>
            <h3 className="meta">Altersgruppen{data.age.averageYears != null ? ` · ⌀ ${data.age.averageYears} Jahre` : ''}</h3>
            <BarList ariaLabel="Mitglieder nach Altersgruppe" items={data.age.groups.map((g) => ({ label: g.label, value: g.count }))} />
          </div>
        )}
        {data.genders && (
          <div>
            <h3 className="meta">Geschlecht</h3>
            <BarList ariaLabel="Mitglieder nach Geschlecht" items={(['female', 'male', 'diverse', 'unknown'] as const).map((k) => ({ label: GENDER_LABEL[k], value: data.genders![k] })).filter((i) => i.value > 0)} />
          </div>
        )}
        {data.divisions.length > 0 && (
          <div>
            <h3 className="meta">Abteilungen</h3>
            <BarList ariaLabel="Aktive Mitglieder je Abteilung" items={data.divisions.map((d) => ({ label: d.name, value: d.count }))} />
          </div>
        )}
      </div>
    </section>
  );
}

const METHOD_LABEL: Record<string, string> = { none: 'keine', direct_debit: 'Lastschrift', transfer: 'Überweisung', cash: 'Bar' };

/** Fee target, liability split, receivables, donations, a quick result and the payment-method mix. */
function FinanceSection() {
  const { data } = useQuery({ queryKey: ['dashboard', 'finance'], queryFn: () => api<DashboardFinance>('/reports/dashboard/finance') });
  if (!data) return null;
  return (
    <section className="section" aria-labelledby="ov-finance">
      <h2 id="ov-finance">Beiträge und Kasse</h2>
      <dl className="figures">
        <div><dt>Beitrags-Soll / Jahr</dt><dd>{euro(data.feeTargetCentsPerYear)}</dd></div>
        <div><dt>beitragspflichtig</dt><dd>{data.liability.liable}</dd></div>
        <div><dt>beitragsfrei</dt><dd>{data.liability.free}</dd></div>
        {data.receivables && <div><dt>Außenstände</dt><dd><Link to="/mitglieder?offen=1">{euro(data.receivables.openCents)}</Link></dd></div>}
        {data.donations && <div><dt>Spenden {data.donations.year}</dt><dd>{euro(data.donations.totalCents)}</dd></div>}
        {data.euer && <div><dt>Ergebnis {data.euer.period}</dt><dd>{euro(data.euer.resultCents)}</dd></div>}
      </dl>
      {data.paymentMix.length > 0 && (
        <div style={{ marginTop: 'var(--s-5)' }}>
          <h3 className="meta">Zahlungsart</h3>
          <BarList ariaLabel="Mitglieder nach Zahlungsart" items={data.paymentMix.map((m) => ({ label: METHOD_LABEL[m.method] ?? m.method, value: m.count }))} />
        </div>
      )}
    </section>
  );
}
