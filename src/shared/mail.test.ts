import { describe, expect, it } from 'vitest';
import { applyConditions, checkConditions, CONDITIONS, fill, textToHtml } from './mail.ts';

it('fills placeholders and escapes HTML', () => {
  expect(fill('Hallo {{ vorname }}, {{unbekannt}}', { vorname: 'Eva' })).toBe('Hallo Eva, {{unbekannt}}');
  expect(textToHtml('Hallo <b>Eva</b>\nZeile 2\n\nhttps://example.org')).toBe('<p>Hallo &lt;b&gt;Eva&lt;/b&gt;<br>Zeile 2</p>\n<p><a href="https://example.org">https://example.org</a></p>');
  expect(textToHtml('Siehe https://example.org/a. Oder <https://x.de>')).toBe('<p>Siehe <a href="https://example.org/a">https://example.org/a</a>. Oder &lt;<a href="https://x.de">https://x.de</a>&gt;</p>');
});

describe('conditions in mail texts', () => {
  const text = 'Hallo {{vorname}},\n\nStimmt etwas nicht?\n{{#wenn portal_bank}}\nÄnder Deine Bankverbindung im Portal: {{portal}}\n{{#sonst}}\nSchreib uns die neue Bankverbindung.\n{{/wenn}}\n\nViele Grüße';

  it('keeps the "if" part for a person who may, the "else" part otherwise', () => {
    expect(applyConditions(text, { portal_bank: true })).toBe('Hallo {{vorname}},\n\nStimmt etwas nicht?\nÄnder Deine Bankverbindung im Portal: {{portal}}\n\nViele Grüße');
    expect(applyConditions(text, { portal_bank: false })).toBe('Hallo {{vorname}},\n\nStimmt etwas nicht?\nSchreib uns die neue Bankverbindung.\n\nViele Grüße');
    expect(applyConditions(text, {})).toContain('Schreib uns die neue Bankverbindung.');
  });

  it('works without an "else" part and leaves no stack of empty lines', () => {
    const t = 'Hallo\n\n{{#wenn portal}}\nMelde Dich an.\n{{/wenn}}\n\nViele Grüße';
    expect(applyConditions(t, { portal: true })).toBe('Hallo\n\nMelde Dich an.\n\nViele Grüße');
    expect(applyConditions(t, { portal: false })).toBe('Hallo\n\nViele Grüße');
  });

  it('allows an empty "else" part and conditions inside a line', () => {
    expect(applyConditions('A{{#wenn portal}}B{{#sonst}}{{/wenn}}C', { portal: false })).toBe('AC');
    expect(applyConditions('A{{#wenn portal}}B{{#sonst}}X{{/wenn}}C', { portal: true })).toBe('ABC');
    expect(applyConditions('A {{#wenn portal}}B{{#sonst}}X{{/wenn}} {{#wenn portal_bank}}Y{{/wenn}}.', { portal: false, portal_bank: true })).toBe('A X Y.');
  });

  it('takes no part when there are no conditions', () => {
    expect(applyConditions('Hallo {{vorname}}', {})).toBe('Hallo {{vorname}}');
  });

  it('lets placeholders inside a branch be filled afterwards', () => {
    expect(fill(applyConditions('{{#wenn portal}}Hier: {{portal}}{{/wenn}}', { portal: true }), { portal: 'https://x.org/portal' })).toBe('Hier: https://x.org/portal');
  });

  it.each([
    ['{{#wenn portal}}A', 'fehlt'],
    ['A{{/wenn}}', 'ohne'],
    ['{{#sonst}}A{{/wenn}}', 'außerhalb'],
    ['{{#wenn portal}}A{{#sonst}}B{{#sonst}}C{{/wenn}}', 'höchstens einen'],
    ['{{#wenn portal}}{{#wenn portal_bank}}A{{/wenn}}{{/wenn}}', 'verschachteln'],
    ['{{#wenn gibtsnicht}}A{{/wenn}}', 'Unbekannte Bedingung'],
  ])('refuses %j', (t, why) => {
    expect(checkConditions(t)).toContain(why);
  });

  it('accepts a correct text and one without conditions', () => {
    expect(checkConditions(text)).toBeNull();
    expect(checkConditions('Nur Text {{vorname}}')).toBeNull();
  });

  it('leaves a broken text as it is, so the mistake stays visible', () => {
    expect(applyConditions('A{{#wenn portal}}B', { portal: true })).toBe('A{{#wenn portal}}B');
  });

  it('names a condition for each portal function', () => {
    expect(Object.keys(CONDITIONS)).toHaveLength(13);
  });

  describe('in formatted mail', () => {
    const html = '<p>Hallo</p><p>{{#wenn portal_bank}}</p><p>Im Portal: <a href="{{portal}}">Link</a></p><p>{{#sonst}}</p><p>Schreib uns.</p><p>{{/wenn}}</p><p>Gruß</p>';
    it('works with marker paragraphs around whole paragraphs', () => {
      expect(applyConditions(html, { portal_bank: true }, true)).toBe('<p>Hallo</p><p>Im Portal: <a href="{{portal}}">Link</a></p><p>Gruß</p>');
      expect(applyConditions(html, { portal_bank: false }, true)).toBe('<p>Hallo</p><p>Schreib uns.</p><p>Gruß</p>');
      expect(checkConditions(html, true)).toBeNull();
    });
    it('works inside one paragraph', () => {
      const t = '<p>Hilfe: {{#wenn portal}}<strong>im Portal</strong>{{#sonst}}per Mail{{/wenn}}.</p>';
      expect(applyConditions(t, { portal: true }, true)).toBe('<p>Hilfe: <strong>im Portal</strong>.</p>');
      expect(applyConditions(t, { portal: false }, true)).toBe('<p>Hilfe: per Mail.</p>');
    });
    it('works with marker lines inside one paragraph (text set with line breaks)', () => {
      const t = '<p>Stimmt etwas nicht?<br>{{#wenn portal_bank}}<br>Im Portal ändern.<br>{{#sonst}}<br>Schreib uns.<br>{{/wenn}}<br>Viele Grüße</p>';
      expect(checkConditions(t, true)).toBeNull();
      expect(applyConditions(t, { portal_bank: true }, true)).toBe('<p>Stimmt etwas nicht?<br>Im Portal ändern.<br>Viele Grüße</p>');
      expect(applyConditions(t, { portal_bank: false }, true)).toBe('<p>Stimmt etwas nicht?<br>Schreib uns.<br>Viele Grüße</p>');
      const noElse = '<p>Hallo<br>{{#wenn portal}}<br>Melde Dich an.<br>{{/wenn}}</p><p>Gruß</p>';
      expect(applyConditions(noElse, { portal: false }, true)).toBe('<p>Hallo</p><p>Gruß</p>');
    });
    it('refuses a block that cuts the markup apart', () => {
      expect(checkConditions('<p>Hallo {{#wenn portal}}</p><p>Text{{/wenn}}</p>', true)).toContain('Absätze');
      expect(checkConditions('<p>A</p><p>{{#wenn portal}}<strong>B</p><p>{{/wenn}}</p>', true)).toContain('Absätze');
    });
  });
});

it('preserves consecutive blank lines in plain mail, including Windows line endings', () => {
  expect(textToHtml('Hallo\r\n\r\n\r\nGruß')).toBe('<p>Hallo<br><br><br>Gruß</p>');
});
