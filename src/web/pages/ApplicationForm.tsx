import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import type { z } from 'zod';
import { ageOn, MANDATE_TEXT, submission, type publicForm } from '../../shared/applications.ts';
import { Field } from '../components/Field.tsx';
import { MandateSignature } from '../components/MandateSignature.tsx';
import { api, ApiError } from '../lib/api.ts';
import { euro, householdSizeLabel } from '../../shared/fees.ts';
import { todayLocal } from '../lib/hooks.ts';
import { useBranding, useBrandColors } from '../lib/branding.ts';
import { useTitle } from '../lib/useTitle.ts';

type PublicForm = z.infer<typeof publicForm>;

function ageRange(from: number, to: number) {
  if (from === 0) return `Bis ${to} ${to === 1 ? 'Jahr' : 'Jahre'}`;
  if (from === to) return `${to} ${to === 1 ? 'Jahr' : 'Jahre'}`;
  return `${from}–${to} Jahre`;
}

function HouseholdPersonFields({ index, error }: { index: number; error: (name: string) => string | undefined }) {
  const [birth, setBirth] = useState('');
  const key = `household.people.${index}.`;
  const minor = birth && ageOn(birth, todayLocal()) < 18;
  return <fieldset className="apply-block">
    <legend>Weitere Person {index + 1}</legend>
    <div className="form-row">
      <Field label="Vorname" name={key + 'firstName'} required error={error(key + 'firstName')} />
      <Field label="Nachname" name={key + 'lastName'} required error={error(key + 'lastName')} />
    </div>
    <div className="form-row">
      <Field label="Geburtsdatum" type="date" name={key + 'birthDate'} value={birth} onChange={(e) => setBirth(e.target.value)} required error={error(key + 'birthDate')} />
      <div className="field">
        <label htmlFor={`${key}gender`}>Geschlecht (freiwillig)</label>
        <select id={`${key}gender`} name={key + 'gender'} className="input" defaultValue="">
          <option value="">keine Angabe</option>
          <option value="female">weiblich</option>
          <option value="male">männlich</option>
          <option value="diverse">divers</option>
        </select>
      </div>
    </div>
    <Field label="E-Mail" type="email" name={key + 'email'} required error={error(key + 'email')} />
    {minor && <div className="form-row">
      <Field label="Name der erziehungsberechtigten Person" name={key + 'guardian.name'} required error={error(key + 'guardian.name')} />
      <Field label="E-Mail der erziehungsberechtigten Person" type="email" name={key + 'guardian.email'} required error={error(key + 'guardian.email')} />
    </div>}
  </fieldset>;
}

/** Public application form; also embedded by clubs in an iframe, so it carries no app chrome. */
export function ApplicationForm() {
  const { slug } = useParams();
  const branding = useBranding();
  useBrandColors(branding?.brandPrimary, branding?.brandSecondary);
  // Loaded once: the token and the mandate text the person signs under must not change while the form is open.
  const form = useQuery({ queryKey: ['public-form', slug], queryFn: () => api<PublicForm>(`/public/forms/${slug}`), retry: false, staleTime: Infinity, refetchOnReconnect: false });
  useTitle(form.data?.title ?? 'Mitglied werden');
  const [birthDate, setBirthDate] = useState('');
  const [debit, setDebit] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<string>();
  const [householdMode, setHouseholdMode] = useState<'new' | 'join'>('new');
  const [additionalCount, setAdditionalCount] = useState(1);
  const [error, setError] = useState<ApiError>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string>();
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureMissing, setSignatureMissing] = useState(false);

  if (form.isError) return <main className="apply"><h1>Dieses Formular gibt es nicht (mehr).</h1></main>;
  const f = form.data;
  if (!f) return null;
  const planId = selectedPlan ?? (f.feePlans.length === 1 ? f.feePlans[0]?.id : undefined);
  const plan = f.feePlans.find((p) => p.id === planId);
  const minimum = plan?.householdMinMembers;
  const maximum = plan?.householdMaxMembers ?? null;
  const maxAdditional = (maximum ?? 30) - 1;
  const askMandate = f.askMandate && !(minimum && householdMode === 'join');
  const minor = birthDate ? ageOn(birthDate, todayLocal()) < 18 : false;
  const fe = (name: string) => error?.fieldError(`data.${name}`);

  function changeBirthDate(value: string) {
    setBirthDate(value);
    if (!value || !fe('birthDate') || !error?.problem.errors) return;
    const errors = error.problem.errors.filter(issue => issue.field !== 'data.birthDate');
    setError(errors.length ? new ApiError({ ...error.problem, errors }) : undefined);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const d = Object.fromEntries(fd) as Record<string, string>;
    const signing = askMandate && debit && f!.signature !== 'off';
    const household = minimum ? householdMode === 'join'
      ? { mode: 'join', reference: d.householdReference }
      : { mode: 'new', authorized: d.householdAuthorized === 'on', people: Array.from({ length: additionalCount }, (_, index) => {
        const key = `household.people.${index}.`;
        const take = (field: string) => d[key + field];
        return { firstName: take('firstName'), lastName: take('lastName'), birthDate: take('birthDate'), gender: take('gender') || null, email: take('email'),
          guardian: take('guardian.name') ? { name: take('guardian.name'), email: take('guardian.email') } : null,
        };
      }) }
      : undefined;
    const body = {
      token: f!.token,
      website: d.website || undefined,
      consent: d.consent === 'on' ? true : undefined,
      data: {
        firstName: d.firstName, lastName: d.lastName, birthDate: d.birthDate, gender: d.gender || null, email: d.email, phone: d.phone || undefined,
        street: d.street, postalCode: d.postalCode, city: d.city,
        groupIds: fd.getAll('groupIds'),
        feePlanId: d.feePlanId || null,
        household,
        guardian: minor ? { name: d.guardianName, email: d.guardianEmail, phone: d.guardianPhone || undefined } : null,
        mandate: askMandate && debit ? { accountHolder: d.accountHolder, iban: d.iban } : null,
        note: d.note || undefined,
      },
      signature: signing && signature ? signature : undefined,
      mandateShown: signing && signature ? { club: f!.clubName, creditorId: f!.creditorId } : undefined,
    };
    setError(undefined);
    const missing = signing && f!.signature === 'required' && !signature;
    setSignatureMissing(missing);
    // Check the other fields even when a missing signature prevents submission.
    const result = submission.safeParse(body);
    const errors = result.success ? [] : result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }));
    if (minimum && householdMode === 'new' && additionalCount > maxAdditional) {
      errors.push({ field: 'data.household', message: 'Entferne die zusätzlichen Personen oder wähle einen größeren Haushaltstarif.' });
    }
    if (f!.feePlans.length && !body.data.feePlanId) errors.push({ field: 'data.feePlanId', message: 'Bitte wähle einen Beitrag.' });
    if (errors.length) {
      setError(new ApiError({ type: 'validation', status: 400, title: 'Bitte prüfe die markierten Felder.', errors }));
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.alert-error')?.focus());
      return;
    }
    if (missing) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-signature]')?.scrollIntoView({ block: 'center' }));
      return;
    }
    setBusy(true);
    try {
      await api(`/public/forms/${slug}/submit`, { method: 'POST', body });
      setSent(minor ? d.guardianEmail : d.email);
    } catch (err) {
      setError(err instanceof ApiError ? err : undefined);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], .alert-error')?.focus());
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <main className="apply" id="main">
        <h1>Danke!</h1>
        <p>Dein Antrag ist bei {f.clubName} angekommen. Eine Kopie geht an {sent}. Der Vorstand meldet sich, sobald er entschieden hat.</p>
      </main>
    );
  }

  const consentError = error?.fieldError('consent');
  return (
    <main className="apply" id="main">
      {/* Not editable by the club: the public demo must never look like a real form collecting real data. */}
      {f.isDemo && <div className="demo-banner" role="note" style={{ marginBottom: 'var(--s-4)' }}><strong>Demo</strong> Dieses Formular gehört zur öffentlichen Demo. Gib keine echten Daten ein, vor allem keine echte IBAN.</div>}
      <p className="apply-club">{f.clubName}</p>
      <h1>{f.title}</h1>
      {f.intro && <p className="apply-intro">{f.intro}</p>}
      <form onSubmit={submit} noValidate className="form">
        {error && !error.problem.errors && <div className="alert alert-error" role="alert" tabIndex={-1}>{error.problem.title} {error.problem.detail}</div>}
        {error?.problem.errors && <div className="alert alert-error" role="alert" tabIndex={-1}>Bitte prüfe die markierten Felder.</div>}
        {/* Honeypot: hidden from people and screen readers; bots fill it. */}
        <div className="apply-hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

        <fieldset className="apply-block">
          <legend>Über Dich</legend>
          <div className="form-row">
            <Field label="Vorname" name="firstName" autoComplete="given-name" required error={fe('firstName')} />
            <Field label="Nachname" name="lastName" autoComplete="family-name" required error={fe('lastName')} />
          </div>
          <div className="form-row">
            <Field label="Geburtsdatum" name="birthDate" type="date" required value={birthDate} onChange={(e) => changeBirthDate(e.target.value)} error={fe('birthDate')} />
            <div className="field">
              <label htmlFor="gender">Geschlecht (freiwillig)</label>
              <select id="gender" name="gender" className="input" defaultValue="">
                <option value="">keine Angabe</option>
                <option value="female">weiblich</option>
                <option value="male">männlich</option>
                <option value="diverse">divers</option>
              </select>
            </div>
          </div>
          <Field label="E-Mail" name="email" type="email" autoComplete="email" required error={fe('email')} />
          <Field label="Telefon (freiwillig)" name="phone" type="tel" autoComplete="tel" error={fe('phone')} />
          <Field label="Straße und Hausnummer" name="street" autoComplete="street-address" required error={fe('street')} />
          <div className="form-row">
            <Field label="Postleitzahl" name="postalCode" inputMode="numeric" autoComplete="postal-code" required error={fe('postalCode')} />
            <Field label="Ort" name="city" autoComplete="address-level2" required error={fe('city')} />
          </div>
        </fieldset>

        {minor && (
          <fieldset className="apply-block">
            <legend>Erziehungsberechtigte Person</legend>
            <p className="meta">Unter 18 brauchen wir eine erziehungsberechtigte Person. Sie bekommt die Post vom Verein.</p>
            <Field label="Name" name="guardianName" autoComplete="name" required error={fe('guardian.name') ?? fe('guardian')} />
            <Field label="E-Mail" name="guardianEmail" type="email" autoComplete="email" required error={fe('guardian.email')} />
            <Field label="Telefon (freiwillig)" name="guardianPhone" type="tel" error={fe('guardian.phone')} />
          </fieldset>
        )}

        {f.groups.length > 0 && (
          <fieldset className="apply-block">
            <legend>Was möchtest Du machen?</legend>
            {f.groups.map((g) => <label key={g.id} className="check"><input type="checkbox" name="groupIds" value={g.id} /> {g.name}</label>)}
          </fieldset>
        )}

        {f.feePlans.length > 0 && (
          <fieldset className="apply-block" aria-invalid={!!fe('feePlanId')}>
            <legend>Beitrag</legend>
            {f.feePlans.map((p) => {
              const lastBracket = p.ageBrackets.at(-1);
              const hasDetails = !!lastBracket || p.admissionFeeCents > 0;
              const detailsId = `plan-details-${p.id}`;
              const price = (amount: number) => `${euro(amount)} ${p.interval}`;
              return <div key={p.id} className="apply-plan-option">
                <label className="check apply-plan">
                  <input type="radio" name="feePlanId" value={p.id} checked={p.id === planId} onChange={() => { setSelectedPlan(p.id); setSignature(null); }} aria-describedby={hasDetails ? detailsId : undefined} />
                  <span>{p.name}{p.householdMinMembers ? ` · Haushalt, ${householdSizeLabel(p.householdMinMembers, p.householdMaxMembers)}` : ''}</span>
                  {!lastBracket && <span className="num">{price(p.amountCents)}</span>}
                </label>
                {hasDetails && <dl className="apply-plan-prices" id={detailsId}>
                  {p.ageBrackets.map((bracket, index) => (
                    <div key={bracket.upToAge}>
                      <dt>{ageRange(index === 0 ? 0 : p.ageBrackets[index - 1]!.upToAge + 1, bracket.upToAge)}</dt>
                      <dd className="num">{price(bracket.amountCents)}</dd>
                    </div>
                  ))}
                  {lastBracket && <div><dt>Ab {lastBracket.upToAge + 1} Jahren</dt><dd className="num">{price(p.amountCents)}</dd></div>}
                  {p.admissionFeeCents > 0 && <div><dt>Aufnahmegebühr</dt><dd className="num">{euro(p.admissionFeeCents)} einmalig</dd></div>}
                </dl>}
              </div>;
            })}
            {f.feePlans.some((p) => p.ageBrackets.length > 0) && <p className="hint">Für die Altersstufe zählt Dein Alter zu Beginn des Beitragszeitraums.</p>}
            {fe('feePlanId') && <p className="field-error">{fe('feePlanId')}</p>}
          </fieldset>
        )}

        {minimum && <fieldset className="apply-block">
          <legend>Haushaltsanmeldung</legend>
          <div className="field">
            <label htmlFor="household-mode">Wie möchtest Du beitreten?</label>
            <select id="household-mode" className="select" value={householdMode} onChange={(e) => { setHouseholdMode(e.target.value === 'join' ? 'join' : 'new'); setSignature(null); }}>
              <option value="new">Gemeinsam neu anmelden</option>
              <option value="join">Zu einem bestehenden Mitglied dazukommen</option>
            </select>
          </div>
          {householdMode === 'join' ? <>
            <Field label="Name oder Mitgliedsnummer des bestehenden Mitglieds" name="householdReference" required error={fe('household.reference')} />
            <p className="hint">Der Verein prüft die Zuordnung und klärt, wer den Beitrag zahlt.</p>
          </> : <>
            <p className="hint">Die zuerst genannte volljährige Person übernimmt die Zahlung. Die weiteren Personen werden mit derselben Anschrift aufgenommen. {maximum === minimum ? `Dieser Tarif gilt für genau ${minimum} Mitglieder.` : maximum ? `Dieser Tarif gilt für ${minimum} bis ${maximum} Mitglieder.` : `Dieser Tarif braucht mindestens ${minimum} Mitglieder.`}</p>
            {Array.from({ length: additionalCount }, (_, index) => <HouseholdPersonFields key={index} index={index} error={fe} />)}
            <div className="actions-row">
              {additionalCount < maxAdditional && <button className="btn" type="button" onClick={() => setAdditionalCount(additionalCount + 1)}>Weitere Person hinzufügen</button>}
              {additionalCount > 1 && <button className="btn btn-ghost" type="button" onClick={() => setAdditionalCount(additionalCount - 1)}>Letzte Person entfernen</button>}
            </div>
            {additionalCount > maxAdditional && !fe('household') && <p className="hint">Entferne die zusätzlichen Personen, wenn Du diesen Tarif nutzen möchtest.</p>}
            <label className="check"><input type="checkbox" name="householdAuthorized" required aria-invalid={!!fe('household.authorized')} aria-describedby={fe('household.authorized') ? 'household-authorization-error' : undefined} /> Ich bin berechtigt, die genannten Personen anzumelden.</label>
            {fe('household.authorized') && <p className="field-error" id="household-authorization-error">{fe('household.authorized')}</p>}
          </>}
          {fe('household') && <p className="field-error">{fe('household')}</p>}
        </fieldset>}

        {askMandate && (
          <fieldset className="apply-block">
            <legend>Bezahlen</legend>
            <label className="check"><input type="checkbox" checked={debit} onChange={(e) => { setDebit(e.target.checked); setSignature(null); }} /> Beitrag per Lastschrift einziehen</label>
            {debit && (
              <>
                <Field label="Kontoinhaber:in" name="accountHolder" autoComplete="name" required error={fe('mandate.accountHolder')} hint={minor ? 'Bei Minderjährigen die erziehungsberechtigte Person.' : undefined} />
                <Field label="IBAN" name="iban" autoComplete="off" required error={fe('mandate.iban')} />
                <p className="meta apply-mandate">{MANDATE_TEXT(f.clubName, f.creditorId)}</p>
                {f.signature !== 'off' && <MandateSignature slug={slug!} token={f.token} mandate={MANDATE_TEXT(f.clubName, f.creditorId)} signature={signature} required={f.signature === 'required'} error={signatureMissing && !signature ? 'Bitte unterschreib das Lastschriftmandat.' : error?.fieldError('signature')} onChange={setSignature} />}
              </>
            )}
          </fieldset>
        )}

        <Field label="Anmerkung (freiwillig)" name="note" error={fe('note')} />

        <div className="apply-consent">
          <label className="check"><input type="checkbox" name="consent" aria-invalid={!!consentError} aria-describedby={consentError ? 'consent-error' : undefined} /> <span>{f.consentText}{f.privacyUrl && <> (<a href={f.privacyUrl} target="_blank" rel="noreferrer">Datenschutzhinweise</a>)</>}</span></label>
          {consentError && <p className="field-error" id="consent-error">{consentError}</p>}
        </div>
        <button className="btn btn-primary btn-block" aria-busy={busy} disabled={busy}>Antrag abschicken</button>
      </form>
    </main>
  );
}
