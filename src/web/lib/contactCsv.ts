import { contactInput, tagsOf, type ContactInput } from '../../shared/contacts.ts';
import { csvCell } from '../../shared/csv.ts';
import { parseCsvLines } from '../../shared/import.ts';
import { CONTACT_TYPE_LABEL } from '../../shared/payers.ts';

export const statuses = { active: 'Aktiv', inactive: 'Inaktiv', archived: 'Archiviert' };
export const labels = {
  companyName: 'Firma oder Organisation', salutation: 'Anrede', firstName: 'Vorname', lastName: 'Nachname',
  representatives: 'Ansprechpartner', email: 'E-Mail', phone: 'Telefon', mobile: 'Mobil', website: 'Website',
  street: 'Straße und Hausnummer', postalCode: 'PLZ', city: 'Ort', country: 'Land (ISO)',
  billingStreet: 'Rechnungsstraße', billingPostalCode: 'Rechnungs-PLZ', billingCity: 'Rechnungsort', billingCountry: 'Rechnungsland (ISO)',
  vatId: 'USt-IdNr.', taxNumber: 'Steuernummer', note: 'Interne Notizen', type: 'Kontaktart', tags: 'Tags', status: 'Status',
} satisfies Record<keyof ContactInput, string>;
const keys = Object.keys(labels) as (keyof ContactInput)[];

export function contactCsv(rows: ContactInput[]) {
  return '\uFEFF' + [Object.values(labels).join(';'), ...rows.map(c => keys.map(k =>
    csvCell(k === 'tags' ? tagsOf(c.type, c.tags).join(', ') : k === 'type' ? CONTACT_TYPE_LABEL[c.type] : k === 'status' ? statuses[c.status] : c[k])).join(';'))].join('\r\n');
}

export function readContacts(csv: string) {
  const [header, ...rows] = parseCsvLines(csv);
  if (!header || !rows.length || rows.length > 500) throw new Error('Bitte wähle eine CSV-Datei mit Kopfzeile und 1 bis 500 Kontakten.');
  const columns = header.cells.map(h => keys.find(k => labels[k] === h.trim() || k === h.trim()));
  if (columns.includes(undefined) || new Set(columns).size !== columns.length) throw new Error('Unbekannte oder doppelte Spalte. Nutze die Kopfzeile aus dem CSV-Export.');
  return rows.map(({ cells, line }) => {
    if (cells.length !== columns.length) throw new Error(`Zeile ${line} hat eine falsche Spaltenzahl.`);
    const data = Object.fromEntries(columns.map((key, i) => {
      const value = cells[i]!.trim().replace(/^'(?=[=+@-])/, '');
      if (key === 'tags') return [key, value.split(',').map(tag => tag.trim()).filter(Boolean)];
      const choices = key === 'type' ? CONTACT_TYPE_LABEL : key === 'status' ? statuses : {};
      return [key!, Object.entries(choices).find(([, label]) => label === value)?.[0] ?? (value || undefined)];
    }));
    const result = contactInput.safeParse(data);
    if (!result.success) throw new Error(`Prüfe Zeile ${line} und die Angaben zu Name, E-Mail, Tags, Land und Rechnungsanschrift.`);
    return result.data;
  });
}
