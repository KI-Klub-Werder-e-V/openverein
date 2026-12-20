import { useEffect, useId, useRef } from 'react';

const HINT = {
  any: 'Unterschreib mit Finger, Stift oder Maus über der Linie. Mit der Tastatur geht das nicht; frag dann den Verein nach dem Mandat auf Papier.',
  'touch-pen': 'Unterschreib mit dem Finger oder Stift über der Linie. Maus, Touchpad und Tastatur funktionieren hier nicht. Bei Bedarf frag den Verein nach dem Mandat auf Papier.',
} as const;

/**
 * Signature field on a canvas via pointer events. Reports a PNG data URL (transparent background, so an empty
 * field is fully transparent) or null after clearing.
 * `pointer` says which devices may draw. The default takes every pointer, which an officer signing the club's own
 * letterhead at a desk needs. A signature of an applicant passes 'touch-pen': a mouse scribble is worth little there.
 */
export function SignaturePad({ label, labelHidden, hint, pointer = 'any', required, error, onChange }: {
  label: string;
  /** The surroundings already name the field (a definition list, say): then the label is for screen readers only. */
  labelHidden?: boolean;
  /** Replaces the wording below the field; the default is written for the mandate in the online application. */
  hint?: string;
  pointer?: keyof typeof HINT;
  required?: boolean;
  error?: string;
  /** Called after every stroke with the whole drawing so far, and with null after clearing. */
  onChange: (png: string | null) => void;
}) {
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<number | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = canvas.current!;
    // Sharp lines on dense screens, capped so the PNG stays well under the 200 KB limit.
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(c.clientWidth * scale);
    c.height = Math.round(c.clientHeight * scale);
    const ctx = c.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(c).color;
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function line(to: { x: number; y: number }) {
    const ctx = canvas.current!.getContext('2d')!;
    const from = last.current ?? { x: to.x - 0.1, y: to.y };
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
  }
  function end(e: React.PointerEvent<HTMLCanvasElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    last.current = null;
    onChange(canvas.current!.toDataURL('image/png'));
  }
  function clear() {
    active.current = null;
    last.current = null;
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    onChange(null);
  }

  return (
    <div className="field">
      <span className={labelHidden ? 'sr-only' : 'label'} id={`${id}-label`}>{label}{required || labelHidden ? '' : ' (freiwillig)'}</span>
      <div className="sig-pad" data-invalid={error ? true : undefined}>
        <canvas
          ref={canvas}
          role="img"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          onPointerDown={(e) => {
            if (active.current !== null || (pointer === 'touch-pen' && e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
            active.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = null;
            line(point(e));
          }}
          onPointerMove={(e) => active.current === e.pointerId && line(point(e))}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        />
      </div>
      <div className="sig-actions">
        <span id={`${id}-hint`} className="hint">{hint ?? HINT[pointer]}</span>
        <button type="button" className="btn btn-ghost" onClick={clear}>Unterschrift löschen</button>
      </div>
      {error && <span id={`${id}-error`} className="error" role="alert">{error}</span>}
    </div>
  );
}
