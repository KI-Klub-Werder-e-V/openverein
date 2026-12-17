import { sql, type Expression } from 'kysely';

/** PostgreSQL compares the visible German label; missing or blank values sort last. */
export function germanText(expr: Expression<unknown>) {
  return sql`nullif(btrim((${expr})::text), '') collate "de-DE-x-icu"`;
}

// Member and invoice numbers can have a prefix and an unpadded sequence (e.g. M-2, M-10).
export function numberedText(expr: Expression<unknown>) {
  const digits = sql`substring(${expr} from '[0-9]+$')`;
  return germanText(sql`coalesce(regexp_replace(${expr}, '[0-9]+$', lpad(${digits}, greatest(32, length(${digits})), '0')), ${expr})`);
}

export function translated(expr: Expression<unknown>, labels: Record<string, string>) {
  return germanText(sql`coalesce(${JSON.stringify(labels)}::jsonb ->> (${expr})::text, (${expr})::text)`);
}

export function ordered(expr: Expression<unknown>, direction?: 'asc' | 'desc') {
  return direction === 'desc' ? sql`${expr} desc nulls last` : sql`${expr} asc nulls last`;
}
