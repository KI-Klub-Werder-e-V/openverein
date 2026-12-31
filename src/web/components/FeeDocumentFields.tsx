import { useState } from 'react';
import { documentLabels, feeDocuments, PAYMENT_METHOD_LABEL, type FeeDocuments } from '../../shared/fees.ts';
import { ApiError } from '../lib/api.ts';

export function FeeDocumentFields({ value, disabled, change }: {
  value: FeeDocuments;
  disabled: boolean;
  change: (next: FeeDocuments) => void | Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  async function update(method: keyof FeeDocuments, type: string) {
    setSaving(true);
    setError(undefined);
    try {
      await change(feeDocuments.parse({ ...value, [method]: type }));
    } catch (e) {
      setError(e instanceof ApiError ? e.problem.detail ?? e.problem.title : 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="form-row">
        {(['direct_debit', 'transfer', 'cash', 'none'] as const).map(method => (
          <label key={method} className="field">{PAYMENT_METHOD_LABEL[method]}
            <select className="select" disabled={saving || disabled} value={value[method]} onChange={e => void update(method, e.target.value)}>
              {feeDocuments.shape[method].options.map(type => <option key={type} value={type}>{documentLabels[type]}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className="meta">Bei 0 € entstehen weder Forderung noch Dokument. Für Leistungen außerhalb des ideellen Bereichs wähle Rechnung.</p>
      {error && <p role="alert" className="field-error">{error}</p>}
    </>
  );
}
