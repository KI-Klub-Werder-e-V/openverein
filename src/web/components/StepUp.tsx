import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, setStepUpHandler } from '../lib/api.ts';
import { useMe } from '../lib/session.tsx';

/**
 * Asks for a fresh TOTP code when the server wants a step-up, then lets the original request go through. A session
 * whose second factor came from the club's identity provider (#140) confirms there instead: a fresh sign-in, then
 * back here to repeat the action.
 */
export function StepUpPrompt() {
  const [pending, setPending] = useState<((ok: boolean) => void) | null>(null);
  const [viaOidc, setViaOidc] = useState(false);
  const [error, setError] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const me = useMe();
  const hasTotp = me.data?.mfa.totp ?? true;

  useEffect(() => {
    setStepUpHandler((problem) => new Promise<boolean>((resolve) => {
      setViaOidc((problem as { via?: string }).via === 'oidc');
      setPending(() => resolve);
    }));
    // Back from a failed confirmation at the identity provider.
    if (location.hash === '#bestaetigung=fehlgeschlagen') {
      history.replaceState(null, '', location.pathname + location.search);
      setError('Die Bestätigung beim Vereins-Konto hat nicht geklappt. Versuch es noch einmal.');
      setViaOidc(true);
      setPending(() => () => {});
    }
    return () => setStepUpHandler(null);
  }, []);
  useEffect(() => {
    if (pending) dialog.current?.showModal();
    else dialog.current?.close();
  }, [pending]);

  const finish = (ok: boolean) => {
    pending?.(ok);
    setPending(null);
    setError(undefined);
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') ?? '').trim().toLowerCase();
    try {
      await api('/auth/step-up', { method: 'POST', body: { code } });
      finish(true);
    } catch (err) {
      setError(err instanceof ApiError ? (err.problem.errors?.[0]?.message ?? err.problem.title) : 'Das hat nicht geklappt.');
    }
  }

  return (
    <dialog ref={dialog} className="stepup" aria-labelledby="stepup-title" onCancel={(e) => { e.preventDefault(); finish(false); }}>
      <form onSubmit={submit} noValidate className="form">
        <h2 id="stepup-title">Kurz bestätigen</h2>
        {viaOidc && (
          <>
            <p className="muted">Diese Aktion braucht eine frische Anmeldung beim Vereins-Konto. Danach kommst Du hierher zurück und führst die Aktion noch einmal aus.</p>
            {!hasTotp && error && <p className="error" role="alert">{error}</p>}
            <div className="actions-row" style={{ marginTop: 0 }}>
              <a className="btn btn-primary" href={`/api/v1/auth/oidc/start?stepup=1&zurueck=${encodeURIComponent(location.pathname + location.search)}`}>Beim Vereins-Konto anmelden</a>
              {!hasTotp && <button type="button" className="btn btn-ghost" onClick={() => finish(false)}>Abbrechen</button>}
            </div>
          </>
        )}
        {(!viaOidc || hasTotp) && (
          <>
            <p className="muted">{viaOidc ? 'Oder mit einem frischen Code aus Deiner Authenticator-App:' : 'Diese Aktion braucht einen frischen Code aus Deiner Authenticator-App.'}</p>
            <div className="field">
              <label htmlFor="stepup-code">Code</label>
              <input id="stepup-code" name="code" className="input" inputMode="numeric" autoComplete="one-time-code" autoFocus aria-invalid={!!error} aria-describedby={error ? 'stepup-error' : undefined} />
              {error && <span className="error" id="stepup-error">{error}</span>}
            </div>
            <div className="actions-row" style={{ marginTop: 0 }}>
              <button className="btn btn-primary">Bestätigen</button>
              <button type="button" className="btn btn-ghost" onClick={() => finish(false)}>Abbrechen</button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}
