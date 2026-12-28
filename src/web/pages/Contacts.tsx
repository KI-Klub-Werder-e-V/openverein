import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import type { Me } from '../../shared/auth.ts';
import { contactInput, contactName, type Contact, type ContactHistory, type ContactInput } from '../../shared/contacts.ts';
import { CONTACT_TYPE_LABEL } from '../../shared/payers.ts';
import { formatDate } from '../../shared/dates.ts';
import { euro } from '../../shared/fees.ts';
import { Field } from '../components/Field.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { useContacts } from '../components/ContactPicker.tsx';
import { api } from '../lib/api.ts';
import { useTitle } from '../lib/useTitle.ts';
import { contactCsv, labels, readContacts, statuses } from '../lib/contactCsv.ts';
import { DELIVERY_LABEL } from './Communication.tsx';

const types = Object.entries(CONTACT_TYPE_LABEL).filter(([key]) => key !== 'member');
const options = (entries: [string, string][]) => entries.map(([key, label]) => <option key={key} value={key}>{label}</option>);

function exportContacts(rows: Contact[]) {
  const url = URL.createObjectURL(new Blob([contactCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Kontakte.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function Contacts({ me }: { me: Me }) {
  useTitle('Kontakte');
  const qc = useQueryClient();
  const contacts = useContacts();
  const write = me.contacts?.level === 'write';
  const [edit, setEdit] = useState<Contact | 'new'>();
  const [term, setTerm] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = (contacts.data ?? []).filter(c => (!status || c.status === status) && (!type || c.type === type)
    && [c.companyName, c.firstName, c.lastName, c.representatives, c.email, c.phone, c.mobile, c.city].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
  const mail = me.contacts?.mail;
  const ids = rows.filter(c => selected.includes(c.id) && c.status === 'active').map(c => c.id);

  async function importFile(file: File) {
    setError('');
    setBusy(true);
    try {
      const data = readContacts(await file.text());
      if (!window.confirm(`${data.length} Kontakte neu anlegen? Vorhandene Kontakte bleiben bestehen. Es können Duplikate entstehen.`)) return;
      await api('/contacts/import', { method: 'POST', body: data });
      await qc.invalidateQueries({ queryKey: ['contacts'] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="page">
    <PageHead title="Kontakte" intro="Externe Personen, Firmen und Organisationen ohne Mitgliedschaft." actions={<>
      <button className="btn" onClick={() => exportContacts(rows)}>CSV exportieren</button>
      {write && <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> Kontakt anlegen</button>}
    </>} />
    {write && <details>
      <summary>CSV importieren</summary>
      <p className="hint">Nutze die Kopfzeile aus dem CSV-Export. Du kannst ungenutzte Spalten weglassen. Pro Datei sind bis zu 500 neue Kontakte möglich.</p>
      <input type="file" accept=".csv" aria-label="CSV-Datei" disabled={busy} onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void importFile(file);
      }} />
    </details>}
    {(error || contacts.error) && <p role="alert" className="alert alert-error">{error || contacts.error?.message}</p>}
    <div className="toolbar">
      <input type="search" className="input" placeholder="Kontakte suchen" aria-label="Kontakte suchen" value={term} onChange={e => setTerm(e.target.value)} />
      <select className="select" aria-label="Kontaktart filtern" value={type} onChange={e => setType(e.target.value)}><option value="">Alle Kontaktarten</option>{options(types)}</select>
      <select className="select" aria-label="Status filtern" value={status} onChange={e => setStatus(e.target.value)}><option value="">Alle Status</option>{options(Object.entries(statuses))}</select>
      {ids.length > 0 && <Link className="btn" to="/kommunikation" state={{ contactIds: ids }}>E-Mail an Auswahl ({ids.length})</Link>}
    </div>
    <div className="table-wrap">
      <table className="table" aria-label="Kontakte">
        <thead><tr>{mail && <th>Auswahl</th>}<th>Name</th><th>Kontaktart</th><th>E-Mail</th><th>Telefon</th><th>Ort</th><th>Status</th></tr></thead>
        <tbody>{rows.map(c => <tr key={c.id}>
          {mail && <td>{c.status === 'active' && <input type="checkbox" aria-label={`${contactName(c)} auswählen`} checked={selected.includes(c.id)}
            onChange={e => setSelected(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />}</td>}
          <td><button className="linklike" onClick={() => setEdit(c)}>{contactName(c)}</button></td>
          <td>{CONTACT_TYPE_LABEL[c.type]}</td><td>{c.email}</td><td>{c.phone || c.mobile}</td><td>{c.city}</td>
          <td><span className="status" data-s={c.status}>{statuses[c.status]}</span></td>
        </tr>)}</tbody>
      </table>
      {!rows.length && contacts.data && <div className="empty-state">Keine Kontakte gefunden.</div>}
    </div>
    {edit && <ContactSheet contact={edit === 'new' ? undefined : edit} write={write} close={() => setEdit(undefined)} />}
  </div>;
}

function ContactSheet({ contact, write, close }: { contact?: Contact; write: boolean; close: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const history = useQuery({ queryKey: ['contacts', contact?.id, 'history'], enabled: !!contact,
    queryFn: () => api<ContactHistory>(`/contacts/${contact?.id}/history`) });
  const field = (name: keyof ContactInput) => <Field label={labels[name]} name={name} defaultValue={contact?.[name] ?? (name === 'country' ? 'DE' : '')} type={name === 'email' ? 'email' : 'text'} />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = contactInput.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!input.success) {
      const issue = input.error.issues[0]!;
      setError(issue.path.length ? `Bitte prüfe das Feld „${labels[issue.path[0] as keyof ContactInput]}“.` : issue.message);
      return;
    }
    setBusy(true);
    try {
      await api(contact ? `/contacts/${contact.id}` : '/contacts', { method: contact ? 'PATCH' : 'POST', ifMatch: contact?.version, body: input.data });
      await qc.invalidateQueries({ queryKey: ['contacts'] });
      close();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return <Sheet title={contact ? contactName(contact) : 'Kontakt anlegen'} open onClose={close}>
    {history.error && <p role="alert">{history.error.message}</p>}
    {history.data?.invoices && <details>
      <summary>Rechnungen ({history.data.invoices.length})</summary>
      {history.data.invoices.map(i => <p key={i.id}><Link to={`/rechnungen/${i.id}`}>{i.number}</Link> · {formatDate(i.date)} · {euro(i.cents)}</p>)}
    </details>}
    {history.data?.messages && <details>
      <summary>E-Mails ({history.data.messages.length})</summary>
      {history.data.messages.map(m => <p key={m.id}><Link to={`/kommunikation/${m.id}`}>{m.subject}</Link> · {formatDate(m.date.slice(0, 10))} · {DELIVERY_LABEL[m.status]}</p>)}
    </details>}
    <form className="form" onSubmit={e => void submit(e)}>
      <fieldset className="form" disabled={!write || busy}>
        <legend>Stammdaten</legend>
        <div className="form-row">
          <label className="field">Kontaktart<select className="select" name="type" defaultValue={contact?.type}>{options(types)}</select></label>
          <label className="field">Status<select className="select" name="status" defaultValue={contact?.status}>{options(Object.entries(statuses))}</select></label>
        </div>
        <p className="hint">Gib mindestens eine Firma oder einen Nachnamen an.</p>
        {field('companyName')}
        {field('salutation')}
        <div className="form-row">{field('firstName')}{field('lastName')}</div>
        <label className="field">Ansprechpartner (eine Person pro Zeile)<textarea className="textarea" name="representatives" defaultValue={contact?.representatives} /></label>
        {field('email')}
        <div className="form-row">{field('phone')}{field('mobile')}</div>
        {field('website')}
        <h3>Anschrift</h3>
        {field('street')}
        <div className="form-row">{field('postalCode')}{field('city')}</div>
        {field('country')}
        <details open={!!contact?.billingStreet}>
          <summary>Abweichende Rechnungsanschrift</summary>
          {field('billingStreet')}
          <div className="form-row">{field('billingPostalCode')}{field('billingCity')}</div>
          {field('billingCountry')}
        </details>
        <div className="form-row">{field('vatId')}{field('taxNumber')}</div>
        <label className="field">Interne Notizen<textarea className="textarea" name="note" defaultValue={contact?.note} /></label>
      </fieldset>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {write && <button className="btn btn-primary" disabled={busy}>Speichern</button>}
    </form>
  </Sheet>;
}
