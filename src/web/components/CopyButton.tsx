import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * A small icon button that copies a value to the clipboard. The label names what is copied ("E-Mail"); the result is
 * announced as a status message. Without a clipboard (plain HTTP, permission denied) it says so; the text itself stays selectable.
 */
export function CopyButton({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    setState(ok ? 'copied' : 'failed');
    timer.current = setTimeout(() => setState('idle'), ok ? 2000 : 5000);
  }

  return (
    <span className="copy-btn">
      <button type="button" className="icon-btn" onClick={() => void copy()} aria-label={`${label} kopieren`} title={`${label} kopieren`}>
        {state === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      </button>
      <span className={state === 'failed' ? 'meta' : 'sr-only'} role="status">
        {state === 'copied' ? `${label} kopiert.` : state === 'failed' ? 'Kopieren geht hier nicht. Markier den Text und kopier ihn selbst.' : ''}
      </span>
    </span>
  );
}
