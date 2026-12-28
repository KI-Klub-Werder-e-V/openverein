import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ChevronDown, Download, Mail, Plus, Search, X } from 'lucide-react';
import type { Me } from '../../shared/auth.ts';
import { contactInput, contactName, tagKey, uniqueTags, type Contact, type ContactHistory, type ContactInput } from '../../shared/contacts.ts';
import { formatDate } from '../../shared/dates.ts';
import { euro } from '../../shared/fees.ts';
import { Field } from '../components/Field.tsx';
import { useCloseMenus } from '../components/MemberFilters.tsx';
import { SortHead, SortTable, SortedRows } from '../components/SortTable.tsx';
import { PersonFields } from '../components/PersonFields.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { useContacts } from '../components/ContactPicker.tsx';
import { api } from '../lib/api.ts';
import { useTitle } from '../lib/useTitle.ts';
import { contactCsv, labels, readContacts, statuses } from '../lib/contactCsv.ts';
import { DELIVERY_LABEL } from './Communication.tsx';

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
  const [tag, setTag] = useState('');
  const availableTags = uniqueTags((contacts.data ?? []).flatMap(c => c.tags)).sort((a, b) => a.localeCompare(b, 'de'));
  const currentTag = availableTags.find(t => tagKey(t) === tag);
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(new Set<string>());
  const [importing, setImporting] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  useCloseMenus();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n' && write) { e.preventDefault(); setEdit('new'); }
      if (e.key === 'Escape') setSelected(new Set());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [write]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = (contacts.data ?? []).filter(c => (!status || c.status === status) && (!currentTag || c.tags.some(t => tagKey(t) === tag))
    && [c.companyName, c.firstName, c.lastName, c.representatives, c.email, c.phone, c.mobile, c.city, ...c.tags].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
  const mail = me.contacts?.mail;
  const active = rows.filter(c => c.status === 'active').map(c => c.id);
  const ids = active.filter(id => selected.has(id));
  const allSelected = active.length > 0 && ids.length === active.length;
  const filtered = !!(term || status || currentTag);
  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function importFile(file: File) {
    setError('');
    setBusy(true);
    try {
      const data = readContacts(await file.text());
      if (!window.confirm(`${data.length} Kontakte neu anlegen? Vorhandene Kontakte bleiben bestehen. Es können Duplikate entstehen.`)) return;
      await api('/contacts/import', { method: 'POST', body: data });
      await qc.invalidateQueries({ queryKey: ['contacts'] });
      setImporting(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="page">
    <PageHead title="Kontakte" intro={contacts.data ? `${rows.length} ${rows.length === 1 ? 'Eintrag' : 'Einträge'} in dieser Ansicht.` : ' '} actions={<>
      <details className="menu" ref={menuRef}>
        <summary className="btn io-menu"><Download size={16} aria-hidden /><span className="lbl">Importieren, exportieren</span><ChevronDown size={16} aria-hidden /></summary>
        <div className="menu-list menu-right">
          <button onClick={() => { menuRef.current!.open = false; exportContacts(rows); }}>Tabelle (CSV), alle Spalten</button>
          {write && <button onClick={() => { menuRef.current!.open = false; setError(''); setImporting(true); }}>Kontakte importieren</button>}
        </div>
      </details>
      {write && <button className="btn btn-primary" onClick={() => setEdit('new')} aria-keyshortcuts="n"><Plus size={16} aria-hidden /> Kontakt anlegen</button>}
    </>} />
    {importing && <Sheet title="Kontakte importieren" open onClose={() => setImporting(false)}>
      <div className="form">
        <p>Nutze die Kopfzeile aus dem CSV-Export. Du kannst ungenutzte Spalten weglassen. Pro Datei sind bis zu 500 neue Kontakte möglich.</p>
        <input type="file" accept=".csv" aria-label="CSV-Datei" disabled={busy} onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void importFile(file);
        }} />
        {error && <p role="alert" className="alert alert-error">{error}</p>}
      </div>
    </Sheet>}
    <div className="toolbar" role="search">
      <div className="search">
        <Search size={16} aria-hidden />
        <input ref={searchRef} className="input" type="search" aria-label="Kontakte suchen" placeholder="Name, Firma, Ort, E-Mail, Tag" value={term} onChange={e => setTerm(e.target.value)} />
        {!term && <kbd aria-hidden>/</kbd>}
      </div>
      <select className="select" style={{ maxWidth: '100%' }} aria-label="Nach Tag filtern" value={currentTag ? tag : ''} onChange={e => setTag(e.target.value)}>
        <option value="">Alle Tags</option>
        {availableTags.map(t => <option key={t} value={tagKey(t)}>{t}</option>)}
      </select>
      <select className="select" aria-label="Status filtern" value={status} onChange={e => setStatus(e.target.value)}><option value="">Alle Status</option>{options(Object.entries(statuses))}</select>
    </div>
    {mail && ids.length > 0 && <div className="bulkbar" role="toolbar" aria-label="Auswahl">
      <strong>{ids.length} ausgewählt</strong>
      {!allSelected && <button className="linklike" onClick={() => setSelected(new Set(active))}>Alle {active.length}<span className="lbl-long"> auswählen</span></button>}
      <span className="bulk-actions">
        <Link className="btn" to="/kommunikation" state={{ contactIds: ids }}><Mail size={16} aria-hidden /><span className="lbl">E-Mail schreiben</span></Link>
      </span>
      <kbd className="hide-sm" aria-hidden>Esc</kbd>
      <button className="icon-btn" aria-label="Auswahl aufheben" onClick={() => setSelected(new Set())}><X size={18} aria-hidden /></button>
    </div>}
    {contacts.error && <p role="alert" className="alert alert-error">{contacts.error.message}</p>}
    <div className="table-wrap">
      {contacts.data && !rows.length ? <div className="empty-state">
        {filtered ? <>
          <h3>Keine Kontakte gefunden.</h3>
          <p>Keine Treffer für diese Suche oder diesen Filter.</p>
          <button className="btn" onClick={() => { setTerm(''); setTag(''); setStatus(''); }}>Filter zurücksetzen</button>
        </> : <>
          <h3>Noch keine Kontakte.</h3>
          {write && <><p>Lege den ersten Kontakt an oder importiere Deine bisherige Liste.</p>
            <button className="btn btn-primary" onClick={() => setEdit('new')}>Kontakt anlegen</button></>}
        </>}
      </div> : <SortTable className="table members-table" aria-label="Kontakte">
        <thead><tr>
          {mail && <th className="cb"><input type="checkbox" aria-label="Alle sichtbaren aktiven Kontakte auswählen" disabled={!active.length} checked={allSelected} onChange={() => setSelected(new Set(allSelected ? [] : active))} /></th>}
          <SortHead column="name">Name</SortHead>
          <SortHead column="tags" className="hide-sm">Tags</SortHead>
          <SortHead column="email" className="hide-sm">E-Mail</SortHead>
          <SortHead column="phone" className="hide-sm">Telefon</SortHead>
          <SortHead column="city" className="hide-sm">Ort</SortHead>
          <SortHead column="status">Status</SortHead>
        </tr></thead>
        <tbody><SortedRows rows={rows} by={{
          name: c => contactName(c), tags: c => c.tags.join(', '), email: c => c.email,
          phone: c => c.phone || c.mobile, city: c => c.city, status: c => statuses[c.status],
        }}>{c => <tr key={c.id} data-href aria-selected={c.status === 'active' && selected.has(c.id)} onClick={e => {
          if (!(e.target as HTMLElement).closest('input, button')) setEdit(c);
        }}>
          {mail && <td className="cb">{c.status === 'active' && <input type="checkbox" aria-label={`${contactName(c)} auswählen`} checked={selected.has(c.id)} onChange={() => toggle(c.id)} />}</td>}
          <td>
            <button className="linklike name" style={{ textDecoration: 'none', textAlign: 'left' }} onClick={() => setEdit(c)}>{contactName(c)}</button>
            <span className="m-line show-sm-block">{[...c.tags, c.city].filter(Boolean).join(' · ')}</span>
          </td>
          <td className="hide-sm">{c.tags.length ? <span className="groups">{c.tags.map(t => <span className="court" key={t}>{t}</span>)}</span> : <span className="muted">–</span>}</td>
          {[c.email, c.phone || c.mobile, c.city].map((value, i) => <td className="hide-sm" key={i}>{value || <span className="muted">–</span>}</td>)}
          <td><span className="status" data-s={c.status}>{statuses[c.status]}</span></td>
        </tr>}</SortedRows></tbody>
      </SortTable>}
    </div>
    {rows.length > 0 && <div className="table-foot"><span>{rows.length} {rows.length === 1 ? 'Kontakt' : 'Kontakte'}</span></div>}
    {edit && <ContactSheet availableTags={availableTags} contact={edit === 'new' ? undefined : edit} write={write} close={() => setEdit(undefined)} />}
  </div>;
}

function ContactSheet({ availableTags, contact, write, close }: { availableTags: string[]; contact?: Contact; write: boolean; close: () => void }) {
  const qc = useQueryClient();
  const [tags, setTags] = useState(contact?.tags ?? []);
  const [pendingTag, setPendingTag] = useState('');
  const suggestions = availableTags.filter(t => !tags.some(selected => tagKey(selected) === tagKey(t)));
  function withPendingTags() {
    const names = pendingTag.split(',').map(t => availableTags.find(name => tagKey(name) === tagKey(t)) ?? t);
    return uniqueTags([...tags, ...names]);
  }
  function addTags() {
    setTags(withPendingTags());
    setPendingTag('');
    setInvalid(undefined);
  }
  const [kind, setKind] = useState<'natural' | 'organisation'>(contact?.companyName ? 'organisation' : 'natural');
  const [invalid, setInvalid] = useState<{ name: keyof ContactInput; message: string }>();
  const fieldError = (name: keyof ContactInput) => invalid?.name === name ? invalid.message : undefined;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const history = useQuery({ queryKey: ['contacts', contact?.id, 'history'], enabled: !!contact,
    queryFn: () => api<ContactHistory>(`/contacts/${contact?.id}/history`) });
  const field = (name: keyof ContactInput) => <Field label={labels[name]} name={name} defaultValue={contact?.[name] ?? (name === 'country' ? 'DE' : '')} error={fieldError(name)} />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const required = kind === 'natural' ? 'lastName' : 'companyName';
    if (kind === 'natural') data.companyName = '';
    setError('');
    setInvalid(undefined);
    function report(name: keyof ContactInput, message: string) {
      setInvalid({ name, message });
      const element = form.elements.namedItem(name);
      if (element instanceof HTMLElement) {
        const details = element.closest('details');
        if (details) details.open = true;
        element.focus();
      }
    }
    if (!String(data[required] ?? '').trim()) return report(required, 'Pflichtfeld.');
    const input = contactInput.safeParse({ ...data, type: contact?.type, tags: withPendingTags() });
    if (!input.success) {
      const issue = input.error.issues[0]!;
      const name = issue.path[0] as keyof ContactInput | undefined;
      if (name === 'tags') return report(name, 'Bis zu 50 Tags mit jeweils höchstens 60 Zeichen sind möglich.');
      if (name) return report(name, name === 'email' ? 'Bitte gib eine gültige E-Mail-Adresse an.' : `Bitte prüfe das Feld „${labels[name]}“.`);
      const missing = (['billingStreet', 'billingPostalCode', 'billingCity'] as const).find(k => !String(data[k]).trim());
      if (missing) return report(missing, issue.message);
      setError(issue.message);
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
    <form className="form" onSubmit={e => void submit(e)} noValidate>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <fieldset className="form" disabled={!write || busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <PersonFields kind={kind} onKindChange={next => { setKind(next); setInvalid(undefined); }} initial={contact} fieldError={fieldError} />
        <div className="form-row">
          <div className="field">
            <label htmlFor="contact-tags">Tags</label>
            <div className="inline-edit">
              <input id="contact-tags" className="input" name="tags" list="contact-tag-options" placeholder="Tag eingeben"
                autoComplete="off" value={pendingTag} onChange={e => setPendingTag(e.target.value)}
                onKeyDown={e => {
                  if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addTags();
                  }
                }} />
              <datalist id="contact-tag-options">{suggestions.map(t => <option key={t} value={t} />)}</datalist>
              <button type="button" className="btn" aria-label="Tag hinzufügen" disabled={!pendingTag.trim()} onClick={addTags}><Plus size={16} aria-hidden /></button>
            </div>
            {fieldError('tags') && <span className="error" role="alert">{fieldError('tags')}</span>}
          </div>
          <div className="field"><label htmlFor="contact-status">Status</label><select className="select" id="contact-status" name="status" defaultValue={contact?.status}>{options(Object.entries(statuses))}</select></div>
        </div>
        {tags.length > 0 && <div className="chips">{tags.map(t => <span key={t} className="fchip" style={{ maxWidth: '100%' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }} title={t}>{t}</span>
          {write && <button type="button" aria-label={`Tag ${t} entfernen`} onClick={() => setTags(tags.filter(name => name !== t))}><X size={14} aria-hidden /></button>}
        </span>)}</div>}
        <div className="form-row">{field('phone')}{field('mobile')}</div>
        <details>
          <summary>Weitere Angaben</summary>
          <div className="form" style={{ marginTop: 'var(--s-3)' }}>
            {field('salutation')}
            {kind === 'organisation' && <div className="form-row">{field('firstName')}{field('lastName')}</div>}
            <div className="field">
              <label htmlFor="representatives">Ansprechpartner (eine Person pro Zeile)</label>
              <textarea id="representatives" className="textarea" name="representatives" maxLength={4000} defaultValue={contact?.representatives} />
              {fieldError('representatives') && <span className="error" role="alert">{fieldError('representatives')}</span>}
            </div>
            <div className="form-row">{field('website')}{field('country')}</div>
            <div className="form-row">{field('vatId')}{field('taxNumber')}</div>
            <div className="field">
              <label htmlFor="contact-note">Interne Notizen</label>
              <textarea id="contact-note" className="textarea" name="note" maxLength={8000} defaultValue={contact?.note} />
              {fieldError('note') && <span className="error" role="alert">{fieldError('note')}</span>}
            </div>
          </div>
        </details>
        <details open={!!contact?.billingStreet}>
          <summary>Abweichende Rechnungsanschrift</summary>
          <div className="form" style={{ marginTop: 'var(--s-3)' }}>
            {field('billingStreet')}
            <div className="form-row">{field('billingPostalCode')}{field('billingCity')}</div>
            {field('billingCountry')}
          </div>
        </details>
      </fieldset>
      {write && <div className="actions-row">
        <button className="btn btn-primary" aria-busy={busy} disabled={busy}>{contact ? 'Speichern' : 'Anlegen'}</button>
        <button type="button" className="btn btn-ghost" onClick={close}>Abbrechen</button>
      </div>}
    </form>
  </Sheet>;
}
