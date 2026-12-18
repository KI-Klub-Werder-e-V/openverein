import sanitizeHtml from 'sanitize-html';
import { convert } from 'html-to-text';
import { z } from 'zod';
import { fill, textToHtml, type PlaceholderValues } from '../../shared/mail.ts';

function safeHref(value: string) {
  if (!/^(https?:\/\/|mailto:)/i.test(value) || /\s/u.test(value) || Array.from(value).some((c) => c.charCodeAt(0) < 32)) return false;
  return URL.canParse(value);
}

const options: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'hr'],
  allowedAttributes: { a: ['href'] },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowProtocolRelative: false,
  transformTags: { a: (_, attrs) => ({ tagName: 'a', attribs: attrs.href && safeHref(attrs.href) ? { href: attrs.href } : {} as Record<string, string> }) },
  nestingLimit: 40,
};

function plain(html: string) {
  return convert(html, { wordwrap: false, selectors: [
    { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
    { selector: 'h2', options: { uppercase: false } }, { selector: 'h3', options: { uppercase: false } },
  ] });
}

export const formattedBody = z.string().max(100_000).transform((html) => sanitizeHtml(html, options))
  .refine((html) => plain(html).trim().length > 0, 'Bitte einen Text schreiben.').nullish();

export function renderMail(body: string, formatted: string | null | undefined, values: PlaceholderValues) {
  if (!formatted) {
    const text = fill(body, values);
    return { text, html: textToHtml(text) };
  }
  // sanitize-html passes already escaped text to textFilter. Substitute only in text nodes.
  const escaped = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)]));
  const html = sanitizeHtml(formatted, { ...options, textFilter: (text, tag) => {
    const match = text.trim().match(/^\{\{\s*(link|portal)\s*\}\}$/);
    const url = match ? values[match[1] as 'link' | 'portal'] : undefined;
    const label = fill(text, escaped);
    return (tag === 'p' || tag === 'li') && url && safeHref(url) ? '<a href="' + escaped[match![1]!] + '">' + label + '</a>' : label;
  } });
  return { text: plain(html), html };
}

export function storedMail(body: string, bodyHtml?: string | null) {
  return { body: bodyHtml ? plain(bodyHtml) : body, body_html: bodyHtml ?? null };
}
