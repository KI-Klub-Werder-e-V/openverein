import { describe, expect, it } from 'vitest';
import { activityOf, missingActivity } from '../src/shared/policeChecks.ts';

describe('Tätigkeit im Bestätigungsschreiben', () => {
  it('leitet sie nur aus Gruppen ab, die ein Führungszeugnis verlangen', () => {
    expect(activityOf(['Jugend', 'U12'])).toBe('Mitarbeit in der Gruppe Jugend, U12');
    expect(activityOf([])).toBe('');
  });

  it('verlangt einen Wortlaut für Personen ohne Pflicht-Gruppe', () => {
    const people = [
      { name: 'Anna', requiredBy: ['Jugend'] },
      { name: 'Ben', requiredBy: [] },
    ];
    expect(missingActivity(people, '')).toEqual(['Ben']);
    expect(missingActivity(people, '   ')).toEqual(['Ben']);
  });

  it('lässt eine eingetippte Tätigkeit für alle gelten', () => {
    expect(missingActivity([{ name: 'Ben', requiredBy: [] }], 'Kassenprüfung')).toEqual([]);
  });
});
