import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';
import { contributionDunning } from '../../shared/mail.ts';
import { api, ApiError } from '../lib/api.ts';

import type { MailTemplate } from '../pages/settings/MailSettings.tsx';
import type { MailContent } from './MailEditor.tsx';
const MailEditor = lazy(() => import('./MailEditor.tsx'));

interface Result { messages: { id: string }[]; sent: number; alreadySent: number; expired: { number: string; name: string }[]; toPrint: { invoiceId: string; number: string; name: string; reason: string }[] }

/** Sends invoices (or a dunning reminder) by e-mail with the PDF; lists those who need a printed letter. */
export function SendInvoiceMail({ invoiceIds, feeRunId, template = 'invoice', label, contribution, editable = true }: { invoiceIds?: string[]; feeRunId?: string; template?: 'invoice' | 'dunning'; label: string; contribution?: boolean; editable?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState<(MailContent & { subject: string }) | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(false);
  async function editDraft() {
    setLoadingDraft(true);
    try {
      const templates = await api<MailTemplate[]>('/mail-templates');
      const initial = templates.find((t) => t.key === template);
      if (initial) setDraft(contribution && !initial.custom ? { ...initial, ...contributionDunning } : initial);
    } catch { setError('Die Vorlage konnte nicht geladen werden.'); }
    finally { setLoadingDraft(false); }
  }
  const [printing, setPrinting] = useState(false);

  // One PDF for all letters: the stored invoice PDFs, merged on the server.
  async function printLetters(ids: string[]) {
    setPrinting(true);
    setError(undefined);
    try {
      const res = await fetch(template === 'dunning' ? '/api/v1/invoices/dunning-letters.pdf' : '/api/v1/invoices/letters.pdf', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invoiceIds: ids }), credentials: 'same-origin' });
      if (!res.ok) throw new ApiError(await res.json());
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'Briefe.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(err instanceof ApiError ? [err.problem.title, err.problem.detail].filter(Boolean).join(' ') : 'Das hat nicht geklappt.');
    } finally {
      setPrinting(false);
    }
  }

  async function send(resend = false) {
    setBusy(true);
    setError(undefined);
    try {
      setResult(await api<Result>('/invoices/send-mail', { method: 'POST', body: { invoiceIds, feeRunId, template, resend, ...(draft && { subject: draft.subject, body: draft.body, bodyHtml: draft.bodyHtml }) } }));
    } catch (err) {
      setError(err instanceof ApiError ? [err.problem.title, err.problem.detail].filter(Boolean).join(' ') : 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const sent = result.sent;
    return (
      <div role="status">
        <span>{sent > 0 ? <>{sent === 1 ? 'Eine E-Mail ist' : `${sent} E-Mails sind`} unterwegs (<Link to={`/kommunikation/${result.messages[0]!.id}`}>Zustellung</Link>).</> : 'Keine E-Mail verschickt.'}</span>
        {error && <div role="alert" className="meta" style={{ color: 'var(--danger)' }}>{error}</div>}
        {result.expired.length > 0 && <p role="alert">SEPA-Vorlauf zu kurz für {result.expired.map(p => `${p.number} (${p.name})`).join(', ')}. Kündige einen neuen Termin an und bestätige den Versand unter Lastschriften.</p>}
        {result.alreadySent > 0 && <div className="meta">{result.alreadySent} schon früher per E-Mail verschickt{template === 'dunning' ? ' (diese Mahnstufe)' : ''}, diesmal ausgelassen.</div>}
        {invoiceIds?.length === 1 && result.alreadySent > 0 && <button className="btn" disabled={busy} onClick={() => void send(true)}>Erneut senden</button>}
        {result.toPrint.length > 0 && (
          <div className="meta" style={{ marginTop: 'var(--s-1)' }}>
            Als Brief drucken: {result.toPrint.map((p, i) => <span key={p.invoiceId}>{i > 0 && ', '}<a href={`/api/v1/invoices/${p.invoiceId}/pdf`} target="_blank" rel="noreferrer">{p.number}</a> {p.name} ({p.reason})</span>)}
            <div style={{ marginTop: 'var(--s-2)' }}>
              <button className="btn" aria-busy={printing} disabled={printing} onClick={() => void printLetters(result.toPrint.map((p) => p.invoiceId))}>
                {result.toPrint.length === 1 ? 'Brief als PDF' : `Alle ${result.toPrint.length} Briefe als ein PDF`}
              </button>
              <span className="meta"> nach Postleitzahl sortiert, für Duplexdruck</span>
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <>
      {confirming ? (
        <div className="actions-inline">
          {draft ? <div className="field">
            <label>Betreff<input className="input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
            <Suspense fallback={<p>Editor wird geladen …</p>}><MailEditor id={'mail-' + template} initial={draft} onChange={(content) => setDraft({ ...draft, ...content })} /></Suspense>
          </div> : editable && <button type="button" className="btn btn-ghost" disabled={loadingDraft} onClick={() => void editDraft()}>E-Mail anpassen</button>}
          <span>{feeRunId ? 'Alle Dokumente dieses Laufs per E-Mail senden?' : 'Jetzt senden?'}</span>
          <button className="btn btn-primary" aria-busy={busy} disabled={busy || loadingDraft || (!!draft && (!draft.body.trim() || !draft.subject.trim()))} onClick={() => void send()}>Ja, senden</button>
          <button className="btn btn-ghost" onClick={() => { setConfirming(false); setDraft(null); }}>Abbrechen</button>
        </div>
      ) : (
        <button className="btn" onClick={() => setConfirming(true)}>{label}</button>
      )}
      {error && <span role="alert" className="meta" style={{ color: 'var(--danger)' }}>{error}</span>}
    </>
  );
}
