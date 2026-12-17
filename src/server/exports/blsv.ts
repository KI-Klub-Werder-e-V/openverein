import { formatDate } from '../../shared/dates.ts';
import type { PersonTable } from '../db.ts';
import { Problem } from '../http/problem.ts';
import { zip } from './zip.ts';

export type BlsvMember = Pick<PersonTable, 'first_name' | 'last_name' | 'gender' | 'birth_date'> & {
  membership_number: string;
  sports: string | null;
};

const genders = { male: 'm', female: 'w', diverse: 'd' };

export function blsvWorkbook(members: BlsvMember[], year: number) {
  const rows = [['Titel', 'Name', 'Vorname', 'Namenszusatz', 'Geschlecht', 'Geburtsdatum', 'Spartenkennzeichen']];
  const errors: { field: string; message: string }[] = [];
  for (const member of members) {
    const { last_name, first_name, gender, birth_date, sports } = member;
    const missing = [];
    if (!last_name?.trim()) missing.push('Name');
    if (!first_name?.trim()) missing.push('Vorname');
    if (!gender) missing.push('Geschlecht');
    if (!birth_date) missing.push('Geburtsdatum');
    if (!sports) missing.push(`Gruppe mit Spartennummer am 1.1.${year}`);
    if (missing.length) {
      errors.push({ field: member.membership_number, message: missing.join(', ') });
      continue;
    }
    rows.push(['', last_name!, first_name!, '', genders[gender!], formatDate(birth_date), sports!]);
  }
  if (errors.length) throw new Problem(422, 'blsv-incomplete', 'Ergänze vor der Meldung die fehlenden Angaben.', undefined, { errors });
  return workbook(rows);
}

// Inline text keeps dates, leading zeros and formula-like names literal in Excel.
function workbook(rows: string[][]) {
  const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relationships = (type: string, target: string) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
  const content = rows.map((row, i) => {
    const cells = row.map((value, j) => {
      const text = value.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
        .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      return `<c r="${'ABCDEFG'[j]}${i + 1}" t="inlineStr"><is><t>${text}</t></is></c>`;
    });
    return `<row r="${i + 1}">${cells.join('')}</row>`;
  }).join('');
  const files = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
    </Types>`,
    '_rels/.rels': relationships('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="BLSV" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': relationships('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><cols><col min="1" max="7" width="22" customWidth="1"/></cols><sheetData>${content}</sheetData></worksheet>`,
  };
  return zip(Object.entries(files).map(([name, xml]) => ({ name, data: Buffer.from(xml) })));
}
