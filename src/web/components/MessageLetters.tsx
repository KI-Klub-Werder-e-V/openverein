import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, ApiError, downloadPdf } from '../lib/api.ts';
import { Sheet } from './Sheet.tsx';

interface Draft { subject: string; body: string; bodyHtml?: string | null }
interface Selection {
  recipients: { memberId: string; name: string; number: string }[];
  excluded: { memberId: string; name: string; reason: string }[];
}

const pdfPath = '/messages/letters.pdf';

function usePdfUrl(blob?: Blob) {
  const [file, setFile] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setFile({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return file && file.blob === blob ? file.url : undefined;
}

export interface LetterJob extends Draft { id: string; memberIds: string[] }

export function AutomaticLetters({ job, onClose }: { job: LetterJob; onClose: () => void }) {
  const { id, ...request } = job;
  const pdf = useQuery({
    queryKey: ['automatic-letters', id],
    queryFn: () => api<Blob>(pdfPath, { method: 'POST', responseType: 'blob', body: { ...request, onlyWithoutEmail: true } }),
    gcTime: 0, staleTime: Infinity, retry: false, refetchOnWindowFocus: false,
  });
  const url = usePdfUrl(pdf.data);
  const count = job.memberIds.length;
  return (
    <div className={pdf.error ? "alert alert-error" : "alert alert-ok"}>
      <strong>Briefpost für „{job.subject}“</strong>
      {pdf.isFetching ? <p role="status">PDF wird erstellt …</p> : pdf.error ? (
        <div role="alert">
          <p>Der E-Mail-Versand wurde bereits gestartet. Das PDF konnte nicht erstellt werden. {pdf.error.message}</p>
          <button className="btn" onClick={() => void pdf.refetch()}>Nur PDF erneut erstellen</button>
        </div>
      ) : url && (
        <div className="actions-row">
          <a className="btn btn-primary" href={url} download="Briefpost.pdf">{count === 1 ? '1 Brief' : `${count} Briefe`} als PDF herunterladen</a>
          <a className="btn" href={url} target="_blank" rel="noreferrer">PDF ansehen</a>
        </div>
      )}
      <p>Du findest die Briefe später unter „Gesendete E-Mails“ in dieser Nachricht.</p>
      <button className="linklike" onClick={onClose}>Ausblenden</button>
    </div>
  );
}

export function MessageLetters({ draft, filter, onClose }: {
  draft: Draft;
  filter: { mode: string; memberIds?: string[]; groupId?: string };
  onClose: () => void;
}) {
  const [picked, setPicked] = useState('');
  const selection = useQuery({
    queryKey: ['letter-recipients', filter],
    queryFn: () => api<Selection>('/messages/letter-recipients', { method: 'POST', body: { filter } }),
    gcTime: 0, retry: false, refetchOnWindowFocus: false,
  });
  const recipients = selection.data?.recipients ?? [];
  const excluded = selection.data?.excluded ?? [];
  const memberId = picked || recipients[0]?.memberId;
  const preview = useQuery({
    queryKey: ['letter-preview', draft, memberId],
    queryFn: () => api<Blob>(pdfPath, { method: 'POST', responseType: 'blob', body: { ...draft, memberIds: [memberId] } }),
    enabled: !!memberId, gcTime: 0, retry: false, refetchOnWindowFocus: false,
  });
  const url = usePdfUrl(preview.data);
  const batch = useMutation({ mutationFn: () => downloadPdf(pdfPath, { ...draft, memberIds: recipients.map((r) => r.memberId) }) });
  const error = selection.error ?? preview.error ?? batch.error;
  const message = error instanceof ApiError ? error.problem.errors?.map((e) => e.message).join(' ') ?? error.message : error?.message;

  return (
    <Sheet title="Briefvorschau" open onClose={onClose} footer={url && <>
      <a className="btn" href={url} download="Brief.pdf">Einzelbrief herunterladen</a>
      {recipients.length > 1 && <button className="btn btn-primary" disabled={batch.isPending} onClick={() => batch.mutate()}>
        {batch.isPending ? 'PDF wird erstellt …' : `Alle ${recipients.length} Briefe herunterladen`}
      </button>}
    </>}>
      {selection.isPending && <p role="status">Anschriften werden geprüft …</p>}
      {selection.data && <>
        <p>Die Briefauswahl gilt auch für Mitglieder ohne E-Mail. Der Download versendet keine E-Mail.</p>
        {excluded.length > 0 && <details>
          <summary>{excluded.length} ausgelassen</summary>
          <ul>{excluded.map((r) => <li key={r.memberId}>{r.name} – {r.reason}</li>)}</ul>
        </details>}
        {recipients.length === 0 ? <p>Für diese Auswahl gibt es keine druckbaren Briefe.</p> : <>
          <div className="field">
            <label htmlFor="letter-member">Vorschau für</label>
            <select id="letter-member" className="select" value={memberId} onChange={(e) => setPicked(e.target.value)}>
              {recipients.map((r) => <option key={r.memberId} value={r.memberId}>{r.name} · Nr. {r.number}</option>)}
            </select>
          </div>
          {recipients.length > 1 && <p className="meta">Drucke den Stapel einseitig. Jeder Brief beginnt auf einer neuen Seite.</p>}
          {preview.isLoading && <p role="status">Vorschau wird erstellt …</p>}
          {url && <iframe title="PDF-Briefvorschau" src={url + '#toolbar=0&view=FitH'} style={{ width: '100%', height: '55vh', border: 0 }} />}
        </>}
      </>}
      {error && <p role="alert" className="alert alert-error">{message}</p>}
    </Sheet>
  );
}
