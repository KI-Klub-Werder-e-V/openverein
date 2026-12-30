import sanitizeHtml from 'sanitize-html';
import { convert } from 'html-to-text';
import { z } from 'zod';
import { applyConditions, checkConditions, fill, textToHtml, type Conditions, type PlaceholderValues } from '../../shared/mail.ts';

function safeHref(value: string) {
  if (!/^(https?:\/\/|mailto:)/i.test(value) || /\s/u.test(value) || Array.from(value).some((c) => c.charCodeAt(0) < 32)) return false;
  return URL.canParse(value);
}

const linkField = (value: string) => value.match(/^\{\{\s*(link|portal)\s*\}\}$/)?.[1] as 'link' | 'portal' | undefined;

const anchor = (href?: string) => ({ tagName: 'a', attribs: href ? { href } : {} as Record<string, string> });

const options: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'hr'],
  allowedAttributes: { a: ['href'] },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowProtocolRelative: false,
  transformTags: { a: (_, { href }) => anchor(href && (safeHref(href) || linkField(href)) ? href : undefined) },
  nestingLimit: 40,
};

function plain(html: string) {
  return convert(html, { wordwrap: false, selectors: [
    { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
    { selector: 'h2', options: { uppercase: false } }, { selector: 'h3', options: { uppercase: false } },
  ] });
}

export const formattedBody = z.string().max(100_000).transform((html) => sanitizeHtml(html, options))
  .refine((html) => plain(html).trim().length > 0, 'Bitte einen Text schreiben.')
  .superRefine((html, ctx) => {
    const why = checkConditions(html, true);
    if (why) ctx.addIssue({ code: 'custom', message: why });
  }).nullish();

/** Zod check for the plain text of a mail: conditions must be well formed (and belong in the text, not the subject). */
export const conditionsInText = (text: string, ctx: z.RefinementCtx) => {
  const why = checkConditions(text);
  if (why) ctx.addIssue({ code: 'custom', message: why });
};
export const noConditionsInSubject = (subject: string) => !/\{\{\s*(?:#wenn|#sonst|\/wenn)/.test(subject);
export const SUBJECT_NO_CONDITIONS = 'Bedingungen gehören in den Text, nicht in den Betreff.';

/** Conditions are met per recipient (see `conditionsForEmail`); without any, every condition counts as not met. */
export function renderMail(body: string, formatted: string | null | undefined, values: PlaceholderValues, conditions: Conditions = {}) {
  if (!formatted) {
    const text = fill(applyConditions(body, conditions), values);
    return { text, html: textToHtml(text) };
  }
  // Work on canonical markup so text split across removed editor spans is joined before substitution.
  // Keep editable paragraphs intact until condition markers have been evaluated.
  const source = applyConditions(sanitizeHtml(formatted, options), conditions, true).replaceAll('</p><p>', '<br>');
  const escaped = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)]));
  let insideAnchor = false;
  const html = sanitizeHtml(source, {
    ...options,
    onOpenTag: (tag) => { if (tag === 'a') insideAnchor = true; },
    onCloseTag: (tag) => { if (tag === 'a') insideAnchor = false; },
    transformTags: { a: (_, { href }) => {
      const field = href && linkField(href);
      const target = field ? values[field] : href;
      return anchor(target && safeHref(target) ? target : undefined);
    } },
    // textFilter receives escaped text and emits HTML. Resolve each placeholder once.
    textFilter: (text) => text.replace(/\{\{\s*([a-z_]+(?:\.[a-z0-9_]+)?)\s*\}\}/g, (token, key: string) => {
      const label = fill(token, escaped);
      const url = key === 'link' || key === 'portal' ? values[key] : undefined;
      return !insideAnchor && url && safeHref(url) ? `<a href="${label}">${label}</a>` : label;
    }),
  });
  return { text: plain(html), html };
}

export function storedMail(body: string, bodyHtml?: string | null) {
  return { body: bodyHtml ? plain(bodyHtml) : body, body_html: bodyHtml ?? null };
}
