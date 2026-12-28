import { z } from 'zod';

const text = z.string().trim().max(250).default('');
export const contactExtras = z.object({
  salutation: text, mobile: text, website: text, taxNumber: text,
  representatives: z.string().trim().max(4000).default(''),
  billingStreet: text, billingPostalCode: text, billingCity: text,
  billingCountry: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/).default(''),
});
export const contactInput = contactExtras.extend({
  type: z.enum(['address', 'customer', 'sponsor', 'contributor', 'employee', 'supplier']).default('address'),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
  companyName: text, firstName: text, lastName: text,
  street: text, postalCode: text, city: text,
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).default('DE'),
  email: z.string().trim().max(254).pipe(z.union([z.literal(''), z.email()])).default(''),
  phone: text, vatId: text, note: z.string().trim().max(8000).default(''),
}).refine(c => c.companyName || c.lastName, 'Bitte gib eine Firma oder einen Nachnamen an.')
  .refine(c => !(c.billingStreet || c.billingPostalCode || c.billingCity || c.billingCountry)
    || (c.billingStreet && c.billingPostalCode && c.billingCity), 'Bitte fülle die Rechnungsanschrift vollständig aus.');

// Older CSV imports may have longer text than the editor permits. Keep them readable.
export const contactDto = contactExtras.extend({
  id: z.uuid(), version: z.string(), type: contactInput.shape.type, status: contactInput.shape.status,
  companyName: z.string(), firstName: z.string(), lastName: z.string(),
  street: z.string(), postalCode: z.string(), city: z.string(), country: z.string(),
  email: z.string(), phone: z.string(), vatId: z.string(), note: z.string(),
});
export type ContactDetails = Partial<z.infer<typeof contactExtras>> & { inactive?: boolean };
export type Contact = z.infer<typeof contactDto>;
export type ContactInput = z.infer<typeof contactInput>;
export const contactName = (c: ContactInput) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(' ');
export const contactHistory = z.object({
  invoices: z.array(z.object({ id: z.uuid(), number: z.string(), date: z.string(), cents: z.number() })).nullable(),
  messages: z.array(z.object({ id: z.uuid(), subject: z.string(), status: z.string(), date: z.string() })).nullable(),
});
export type ContactHistory = z.infer<typeof contactHistory>;
