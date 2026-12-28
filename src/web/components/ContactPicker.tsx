import { useQuery } from '@tanstack/react-query';
import { contactName, type Contact } from '../../shared/contacts.ts';
import { api } from '../lib/api.ts';

export function useContacts(enabled = true) {
  return useQuery({ queryKey: ['contacts'], queryFn: () => api<Contact[]>('/contacts'), enabled });
}

export function ContactPicker({ ids, select, multiple = false }: { ids: string[]; select: (ids: string[]) => void; multiple?: boolean }) {
  const contacts = useContacts();
  const active = contacts.data?.filter(c => c.status === 'active');
  const current = active?.find(c => c.id === ids[0]);
  return <div className="field">
    <label htmlFor="contact-pick">{multiple ? 'Kontakte auswählen' : 'Kontakt auswählen'}</label>
    <select id="contact-pick" className="select" style={multiple ? { height: "auto", backgroundImage: "none" } : undefined} multiple={multiple} value={multiple ? ids : ids[0] ?? ''}
      onChange={e => select(Array.from(e.target.selectedOptions, o => o.value).filter(Boolean))}>
      {!multiple && <option value="">Kontakt wählen</option>}
      {active?.map(c => <option key={c.id} value={c.id}>{contactName(c)} · {c.email || c.city || 'ohne E-Mail'}</option>)}
    </select>
    {contacts.error && <p role="alert">{contacts.error.message}</p>}
    {multiple && <span className="hint">Mit Strg oder ⌘ kannst Du mehrere Kontakte auswählen.</span>}
    {!multiple && current && <span className="hint">{[current.billingStreet || current.street, current.billingPostalCode || current.postalCode, current.billingCity || current.city].filter(Boolean).join(' ') || 'Keine Anschrift hinterlegt'}</span>}
  </div>;
}
