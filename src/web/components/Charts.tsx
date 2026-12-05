// Tiny inline charts for the overview. No chart dependency; colours come from tokens.css, so they
// follow light and dark mode. Each chart is role="img" with a label, and the surrounding section also
// shows the numbers as text, so nothing depends on seeing the drawing.

const SEGMENT_COLORS = ['var(--accent)', 'var(--ok)', 'var(--warn)', 'var(--line-strong)'];

/** A single line (with a soft area fill) over evenly spaced points — used for the membership trend. */
export function TrendLine({ values, ariaLabel }: { values: number[]; ariaLabel: string }) {
  const w = 300, h = 72, pad = 6;
  const max = Math.max(1, ...values), min = Math.min(0, ...values), span = max - min || 1;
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

/** A donut with a legend; segments keep their colour between the ring and the legend. */
export function Donut({ segments, ariaLabel }: { segments: { label: string; value: number }[]; ariaLabel: string }) {
  const shown = segments.filter((s) => s.value > 0);
  const total = shown.reduce((a, s) => a + s.value, 0) || 1;
  const r = 28, circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-5)', flexWrap: 'wrap' }}>
      <svg viewBox="0 0 72 72" width="72" height="72" role="img" aria-label={ariaLabel}>
        <g transform="rotate(-90 36 36)">
          <circle cx="36" cy="36" r={r} fill="none" stroke="var(--surface-sunk)" strokeWidth="10" />
          {shown.map((s, i) => {
            const len = (s.value / total) * circ;
            const seg = <circle key={s.label} cx="36" cy="36" r={r} fill="none" stroke={SEGMENT_COLORS[i % SEGMENT_COLORS.length]} strokeWidth="10" strokeDasharray={`${len.toFixed(2)} ${(circ - len).toFixed(2)}`} strokeDashoffset={(-offset).toFixed(2)} />;
            offset += len;
            return seg;
          })}
        </g>
      </svg>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '2px', fontSize: 'var(--text-sm)', minWidth: '7rem' }}>
        {shown.map((s, i) => (
          <li key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)' }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: SEGMENT_COLORS[i % SEGMENT_COLORS.length], flex: 'none' }} />
            <span style={{ color: 'var(--ink-2)' }}>{s.label}</span>
            <span style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
