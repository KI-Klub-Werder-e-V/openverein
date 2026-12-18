import { useEffect, useState } from 'react';
import { generate } from 'lean-qr';
import { toSvgDataURL } from 'lean-qr/extras/svg';
import { api, ApiError } from '../lib/api.ts';
import { SignaturePad } from './SignaturePad.tsx';

const signatureLabel = 'Unterschrift Kontoinhaber:in';

interface Props {
  slug: string;
  token: string;
  mandate: string;
  required: boolean;
  error?: string;
  signature: string | null;
  onChange: (value: string | null) => void;
}

const message = (err: unknown) => err instanceof ApiError ? err.message : 'Die Übertragung ist fehlgeschlagen.';

function SignatureCode({ slug, token, mandate, onChange }: Props) {
  const [qr, setQr] = useState('');
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let stopped = false;
    let timer: number;
    let reader = '';
    function cancel() {
      if (reader) void api('/public/signature/collect', { method: 'POST', body: { reader, cancel: true } }).catch(() => {});
    }
    function fail(err: unknown) {
      if (!stopped) setFailure(message(err));
    }
    async function poll() {
      const { signature } = await api<{ signature: string | null }>('/public/signature/collect', { method: 'POST', body: { reader } });
      if (stopped) return;
      if (signature) {
        reader = '';
        onChange(signature);
      } else timer = window.setTimeout(() => void poll().catch(fail), 2000);
    }
    async function start() {
      const session = await api<{ reader: string; writer: string }>(`/public/forms/${slug}/signature`, { method: 'POST', body: { token, mandate } });
      reader = session.reader;
      if (stopped) return cancel();
      const url = new URL(location.pathname.replace(/\/$/, '') + '/unterschrift', location.origin);
      url.hash = session.writer;
      setQr(toSvgDataURL(generate(url.href), { padX: 4, padY: 4 }));
      await poll();
    }
    timer = window.setTimeout(() => void start().catch(fail), 0);
    return () => { stopped = true; clearTimeout(timer); cancel(); };
  }, [slug, token, mandate, onChange]);

  if (failure) return <p role="alert" className="error">{failure}</p>;
  return <>
    <p>Scanne den QR-Code mit Deinem Smartphone und unterschreib dort mit dem Finger oder Stift. Lass diese Seite geöffnet. Der Code gilt zehn Minuten.</p>
    {qr && <img className="signature-qr" width={224} src={qr} alt="QR-Code zum Unterschreiben" />}
  </>;
}

export function MandateSignature(props: Props) {
  // A mouse can be the primary pointer even when the laptop has a touch screen.
  const [canDraw, setCanDraw] = useState(() => navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches);
  const [usePhone, setUsePhone] = useState(false);
  const direct = canDraw && !usePhone;
  // Offer handoff on hybrids with a primary mouse/trackpad. Always allow switching back.
  const showSwitch = canDraw && (usePhone || matchMedia('(pointer: fine)').matches);
  const [generation, setGeneration] = useState(0);
  const { signature, required, error, onChange } = props;
  return <div className="field" data-signature onPointerEnter={e => {
    // A graphics tablet may report a pen only when it enters the signature area.
    if (!canDraw && !signature && (e.pointerType === 'pen' || e.pointerType === 'touch')) setCanDraw(true);
  }}>
    {direct ? <SignaturePad label={signatureLabel} required={required} error={error} pointer="touch-pen" onChange={onChange} /> : <>
      <strong>{signatureLabel}{required ? '' : ' (freiwillig)'}</strong>
      {signature ? <>
        <span role="status">Unterschrift erhalten. Prüfe sie vor dem Abschicken.</span>
        <img className="signature-preview" src={signature} alt="Erfasste Unterschrift" />
      </> : <SignatureCode key={generation} {...props} />}
      {error && <span className="error" role="alert">{error}</span>}
      <button type="button" className="btn btn-ghost" onClick={() => { onChange(null); setGeneration(generation + 1); }}>
        {signature ? 'Unterschrift löschen und neu unterschreiben' : 'Neuen QR-Code erstellen'}
      </button>
    </>}
    {showSwitch && !signature && <button type="button" className="btn btn-ghost" onClick={() => setUsePhone(!usePhone)}>
      {direct ? 'Mit Smartphone unterschreiben' : 'Mit Finger oder Stift unterschreiben'}
    </button>}
  </div>;
}

export function PhoneSignature() {
  const [writer] = useState(() => location.hash.slice(1));
  const [mandate, setMandate] = useState('');
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    history.replaceState(history.state, '', location.pathname);
    if (!/^[\w-]{43}$/.test(writer)) {
      setError('Ungültiger QR-Code. Erstelle am PC einen neuen QR-Code.');
      return;
    }
    void api<{ mandate: string }>('/public/signature/phone', { method: 'POST', body: { writer } })
      .then(result => setMandate(result.mandate), err => setError(message(err)));
  }, [writer]);

  async function confirm() {
    setBusy(true);
    try {
      await api('/public/signature/phone', { method: 'POST', body: { writer, signature } });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.problem.status === 410) setMandate('');
      setError(message(err));
    } finally { setBusy(false); }
  }

  return <main className="apply" id="main">
    <h1>Lastschriftmandat</h1>
    {done ? <p role="status">Unterschrift bestätigt. Prüfe sie am PC und schick dort Deinen Antrag ab.</p> : <>
      {mandate && <div className="form">
        <p className="apply-mandate">{mandate}</p>
        <SignaturePad label={signatureLabel} required pointer="touch-pen" onChange={setSignature} />
        <button className="btn btn-primary" disabled={busy || !signature} onClick={confirm}>Unterschrift bestätigen</button>
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
    </>}
  </main>;
}
