const cell = (v: unknown, quote: boolean) => {
  if (v === null || v === undefined) return quote ? '""' : '';
  let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  // Formula guard for text only: spreadsheet programs show it as text, negative amounts stay numbers.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return quote || /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** One CSV cell (separator `;`), quoted only when needed. */
export const csvCell = (v: unknown) => cell(v, false);

/** One CSV cell, always in quotes (for files whose text columns are always enclosed). */
export const csvQuoted = (v: unknown) => cell(v, true);
