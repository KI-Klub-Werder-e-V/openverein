import { z } from 'zod';

export const HOUSEHOLD_RULE_KINDS = ['none', 'percent', 'cap', 'children_free'] as const;
export const HOUSEHOLD_RULE_LABEL = { none: 'Kein Rabatt', percent: 'Prozent-Rabatt', cap: 'Höchstbetrag', children_free: 'Kinder frei' } as const;

export const householdNameMaxLength = 100;

export const householdInput = z.object({
  name: z.string().trim().min(1).max(householdNameMaxLength),
  payerPersonId: z.uuid(),
  memberIds: z.array(z.uuid()).max(30).default([]),
});

export const householdRuleInput = z
  .object({
    validFrom: z.iso.date(),
    kind: z.enum(HOUSEHOLD_RULE_KINDS),
    fromNth: z.number().int().min(2).max(20).nullish(),
    percentBp: z.number().int().min(1).max(10_000).nullish(),
    // A cap of 0 would mark periods as billed without any invoice.
    capCents: z.number().int().min(1).max(10_000_000).nullish(),
  })
  .refine((r) => r.kind !== 'percent' || (r.fromNth && r.percentBp), { message: 'Prozent und ab welchem Mitglied angeben.', path: ['percentBp'] })
  .refine((r) => r.kind !== 'cap' || r.capCents !== undefined && r.capCents !== null, { message: 'Höchstbetrag angeben.', path: ['capCents'] })
  .refine((r) => r.kind !== 'children_free' || r.fromNth, { message: 'Ab welchem Kind angeben.', path: ['fromNth'] });

export const tariffChange = z.object({ feePlanId: z.uuid().nullable(), validFrom: z.iso.date() });

export const tariffPreview = z.object({
  validFrom: z.iso.date(),
  planName: z.string().nullable(),
  payerName: z.string().nullable(),
  memberCount: z.number().int(),
  ending: z.array(z.object({ memberName: z.string(), planName: z.string(), validFrom: z.iso.date() })),
});
export type TariffPreview = z.infer<typeof tariffPreview>;

export const household = z.object({
  id: z.uuid(),
  name: z.string(),
  payerPersonId: z.uuid(),
  payerName: z.string(),
  members: z.array(z.object({ memberId: z.uuid(), personId: z.uuid(), name: z.string(), membershipNumber: z.string(), status: z.string(), birthDate: z.string().nullable() })),
  rules: z.array(z.object({ id: z.uuid(), validFrom: z.string(), kind: z.enum(HOUSEHOLD_RULE_KINDS), fromNth: z.number().nullable(), percentBp: z.number().nullable(), capCents: z.number().nullable(), label: z.string() })),
  currentRule: z.string(),
  tariffs: z.array(z.object({ id: z.uuid(), name: z.string(), validFrom: z.iso.date(), validTo: z.iso.date().nullable() })).optional(),
});
export type Household = z.infer<typeof household>;

/** Ein möglicher Haushalt: Mitglieder, die per Lastschrift von demselben Konto zahlen. */
export const householdSuggestion = z.object({
  /** Kennung der Gruppe für das Ablehnen; die sortierten Mitglieds-IDs. */
  memberIds: z.array(z.uuid()).min(2),
  accountHolder: z.string(),
  suggestedName: z.string(),
  /** Nur die letzten vier Stellen — die IBAN selbst gehört nicht in eine Vorschlagsliste. */
  ibanLast4: z.string(),
  /** Lautet auf das Konto schon ein Haushalt, sind die übrigen Mitglieder dort nachzutragen; sonst null. */
  household: z.object({ id: z.uuid(), name: z.string(), memberIds: z.array(z.uuid()) }).nullable(),
  members: z.array(z.object({
    memberId: z.uuid(),
    personId: z.uuid(),
    name: z.string(),
    membershipNumber: z.string(),
    /** Die Person, auf deren Namen das Konto läuft: Vorschlag für die zahlende Person. */
    isAccountHolder: z.boolean(),
    /** Schon in dem Haushalt — steht nur zur Begründung dabei, nachzutragen sind die anderen. */
    inHousehold: z.boolean(),
  })),
});
export type HouseholdSuggestion = z.infer<typeof householdSuggestion>;
