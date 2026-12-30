import { z } from 'zod';
import { CONTACT_TYPE_LABEL } from './payers.ts';

export const tagKey = (name: string) => name.trim().normalize().toLocaleLowerCase('de');
export function uniqueTags(names: string[]) {
  const tags = new Map<string, string>();
  for (const name of names) {
    const key = tagKey(name);
    if (key && !tags.has(key)) tags.set(key, name.trim());
  }
  return [...tags.values()];
}

// A missing list denotes an older contact. An empty list means all tags were removed.
export function tagsOf(type: keyof typeof CONTACT_TYPE_LABEL, tags?: string[]) {
  return tags ?? (type === 'address' || type === 'member' ? [] : [CONTACT_TYPE_LABEL[type]]);
}

const contactTags = z.array(z.string().trim().min(1).max(60).regex(/^[^,\p{Cc}]+$/u)).max(50);

const text = z.string().trim().max(250).default('');
export const contactExtras = z.object({
  tags: contactTags.optional(),
  salutation: text, mobile: text, website: text, taxNumber: text,
  representatives: z.string().trim().max(4000).default(''),
  billingStreet: text, billingPostalCode: text, billingCity: text,
  billingCountry: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/).default(''),
});
const contactFields = contactExtras.extend({
  type: z.enum(['address', 'customer', 'sponsor', 'contributor', 'employee', 'supplier']).default('address'),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
  companyName: text, firstName: text, lastName: text,
  street: text, postalCode: text, city: text,
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).default('DE'),
  email: z.string().trim().max(254).pipe(z.union([z.literal(''), z.email()])).default(''),
  phone: text, vatId: text, note: z.string().trim().max(8000).default(''),
});

// PATCH validates individual fields on input. Check only cross-field rules on the merged record.
export function contactProblem(c: z.infer<typeof contactFields>) {
  if (!c.companyName && !c.lastName) return 'Bitte gib eine Firma oder einen Nachnamen an.';
  if ((c.billingStreet || c.billingPostalCode || c.billingCity || c.billingCountry)
    && !(c.billingStreet && c.billingPostalCode && c.billingCity)) return 'Bitte fülle die Rechnungsanschrift vollständig aus.';
}
export const contactInput = contactFields.superRefine((c, ctx) => {
  const message = contactProblem(c);
  if (message) ctx.addIssue({ code: 'custom', message });
});

// Older CSV imports may have longer text than the editor permits. Keep them readable.
export const contactDto = contactExtras.extend({
  tags: contactTags, id: z.uuid(), version: z.string(), type: contactInput.shape.type, status: contactInput.shape.status,
  companyName: z.string(), firstName: z.string(), lastName: z.string(),
  street: z.string(), postalCode: z.string(), city: z.string(), country: z.string(),
  email: z.string(), phone: z.string(), vatId: z.string(), note: z.string(),
});
export type ContactDetails = Partial<z.infer<typeof contactExtras>> & { status?: ContactInput['status'] };
export type Contact = z.infer<typeof contactDto>;
export type ContactInput = z.infer<typeof contactInput>;
export const contactName = (c: ContactInput) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(' ');
export const contactHistory = z.object({
  invoices: z.array(z.object({ id: z.uuid(), number: z.string(), date: z.string(), cents: z.number() })).nullable(),
  messages: z.array(z.object({ id: z.uuid(), subject: z.string(), status: z.string(), date: z.string() })).nullable(),
});
export type ContactHistory = z.infer<typeof contactHistory>;
