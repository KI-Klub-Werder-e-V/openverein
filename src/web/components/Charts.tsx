// Tiny inline charts for the overview. No chart dependency; colours come from tokens.css, so they
// follow light and dark mode. Each chart is role="img" with a label, and the surrounding section also
// shows the numbers as text, so nothing depends on seeing the drawing.

/** A single line (with a soft area fill) over evenly spaced points — used for the membership trend. */
export function TrendLine({ values, ariaLabel }: { values: number[]; ariaLabel: string }) {
  const w = 300, h = 72, pad = 6;
  // Die Skala folgt den Daten, nicht der Null: Mitgliederzahlen schwanken um einen hohen Sockel, und mit der Null
  // als Boden klebt die Linie oben am Rand. Die Spanne steht als Text daneben, damit niemand die Steigung für mehr
  // hält, als sie ist. Ein Fünftel Luft, mindestens aber 1, hält auch eine waagerechte Linie aus dem Rand.
  if (values.length === 0) return null; // ohne Punkte gäbe es einen Pfad ohne Anfang
  const lo = Math.min(...values), hi = Math.max(...values);
  const air = Math.max(1, (hi - lo) / 5);
  const min = Math.max(0, lo - air), max = hi + air, span = max - min || 1;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / Math.max(1, values.length - 1);
  const y = (v: number) => h - pad - ((v - min) * (h - 2 * pad)) / span;
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)} ${h - pad} L${x(0).toFixed(1)} ${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label={ariaLabel} preserveAspectRatio="none" style={{ display: 'block' }}>
      <path d={area} fill="var(--accent-soft)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Horizontal bars with a label and a value, scaled to the largest value. Pure layout, no SVG. */
export function BarList({ items, ariaLabel, labelWidth = '8rem' }: { items: { label: string; value: number }[]; ariaLabel: string; labelWidth?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={ariaLabel} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '6px' }}>
      {items.map((i) => (
        <li key={i.label} style={{ display: 'grid', gridTemplateColumns: `${labelWidth} 1fr auto`, alignItems: 'center', gap: 'var(--s-3)', fontSize: 'var(--text-sm)' }}>
          <span style={{ color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.label}</span>
          <span aria-hidden style={{ background: 'var(--surface-sunk)', borderRadius: '999px', height: '10px', overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${Math.round((i.value / max) * 100)}%`, minWidth: i.value ? '3px' : 0, background: 'var(--accent)', borderRadius: '999px' }} />
          </span>
          <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{i.value}</span>
        </li>
      ))}
    </ul>
  );
}
